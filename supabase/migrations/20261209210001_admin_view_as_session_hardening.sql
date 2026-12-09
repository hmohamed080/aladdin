-- Admin View-As — SESSION HARDENING (docs/decisions/ADR-0039-admin-view-as-impersonation.md, "Residual risks").
--
-- Closes the gaps the security reviews of the impersonation layer (20261209150001) left open:
--   1. When a view ends (Exit, sign-out, exit-from-view, new view, expiry sweep) the Auth session that was issued for the
--      subject is DELETED together with its refresh tokens. The subject's refresh token can never mint another access token,
--      and the access token itself is refused by every Data API / Storage policy that checks app.jwt_session_is_live().
--   2. Expired and lapsed views are swept: app.view_as_sweep_expired() closes them (audited), closes views whose initiating
--      administrator lost the permission, and revokes the Auth sessions of every ended view. Scheduled with pg_cron when that
--      extension is installed; otherwise call it from any trusted job (documented in ADR-0039).
--   3. While a view is LIVE the subject's Auth account cannot be changed through /auth/v1 (password, e-mail, phone, user
--      metadata, MFA factors, identity links): GoTrue writes those straight to auth.users / auth.mfa_factors / auth.identities,
--      so triggers on those rows refuse the change. And Storage writes (insert/update/delete on storage.objects) of a view
--      session are refused by a restrictive policy; reads stay allowed while live and are refused once the view is closed.
-- Forward-only (ADR-0002). Rollback = drop the triggers/policy created here; the functions are inert without them.

-- ---------------------------------------------------------------------------
-- 1. Revoke the Auth sessions of ended / expired views. Only ever the session BOUND to the view (never the admin's own login
--    session: auth_session_id) and only if it still belongs to the viewed subject.
-- ---------------------------------------------------------------------------
create or replace function app.view_as_revoke_ended_sessions(p_admin uuid default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
  v_n   integer;
begin
  select coalesce(array_agg(v.subject_auth_session_id), '{}') into v_ids
    from public.admin_view_sessions v
   where v.subject_auth_session_id is not null
     and (v.ended_at is not null or v.expires_at <= now())
     and (p_admin is null or v.admin_user_id = p_admin)
     and exists (select 1 from auth.sessions s where s.id = v.subject_auth_session_id and s.user_id = v.subject_user_id);
  if cardinality(v_ids) = 0 then return 0; end if;
  perform set_config('app.view_as_revoking', 'on', true);  -- lets the sessions delete trigger below tell this path apart
  delete from auth.refresh_tokens where session_id = any (v_ids);
  delete from auth.sessions where id = any (v_ids);
  get diagnostics v_n = row_count;
  perform set_config('app.view_as_revoking', 'off', true);
  return v_n;
end;
$$;
revoke all on function app.view_as_revoke_ended_sessions(uuid) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Sweep: close lapsed views and views whose administrator is no longer authorised, then revoke every ended view's session.
--    Returns the number of Auth sessions revoked. Idempotent.
-- ---------------------------------------------------------------------------
create or replace function app.view_as_sweep_expired()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_s public.admin_view_sessions;
begin
  for v_s in
    update public.admin_view_sessions v
       set ended_at = case when v.expires_at <= now() then v.expires_at else now() end
     where v.ended_at is null
       and (v.expires_at <= now() or not app.view_as_admin_authorised(v.admin_user_id))
    returning v.*
  loop
    insert into public.audit_log (actor_user_id, actor_role, action, subject_type, subject_id, organization_id, metadata)
    values (v_s.admin_user_id, app.admin_legacy_tier(app.admin_rank_of(v_s.admin_user_id)), 'admin.view_as.ended', 'user',
            v_s.subject_user_id, null,
            jsonb_build_object('kind', v_s.account_kind, 'session_id', v_s.id,
                               'reason', case when v_s.ended_at >= v_s.expires_at then 'expired' else 'admin_unauthorised' end));
  end loop;
  return app.view_as_revoke_ended_sessions(null);
end;
$$;
revoke all on function app.view_as_sweep_expired() from public, anon, authenticated, service_role;
comment on function app.view_as_sweep_expired() is
  'Admin View-As hardening (ADR-0039): close expired/lapsed views and views of an administrator who lost users.view_as, then delete the Auth sessions (and refresh tokens) of every ended view. Run by pg_cron when installed, else by any trusted job (select app.view_as_sweep_expired();).';

-- Schedule every minute when pg_cron is installed (a no-op on a database without it).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    execute $c$select cron.schedule('view-as-sweep-expired', '* * * * *', 'select app.view_as_sweep_expired()')$c$;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. The end paths now also revoke the Auth session(s). Same bodies as before plus the revoke call.
-- ---------------------------------------------------------------------------
create or replace function public.admin_view_as_begin(p_subject uuid, p_kind text default 'craftsman')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_auth  uuid := nullif((select auth.jwt()) ->> 'session_id', '')::uuid;
  v_s     public.admin_view_sessions;
  v_old   public.admin_view_sessions;
begin
  if v_auth is null or not app.view_as_subject_ok(p_subject, p_kind) then
    raise exception 'not permitted' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_actor::text || ':' || p_subject::text || ':' || p_kind, 0));

  -- A lapsed (never explicitly ended) session is closed so the live-row uniqueness holds.
  update public.admin_view_sessions
     set ended_at = least(now(), expires_at)
   where admin_user_id = v_actor and subject_user_id = p_subject and account_kind = p_kind
     and ended_at is null and expires_at <= now();

  -- A view opened in ANOTHER login session is never reused: it is closed (audited) and a new authorized start follows.
  for v_old in
    update public.admin_view_sessions
       set ended_at = now()
     where admin_user_id = v_actor and subject_user_id = p_subject and account_kind = p_kind
       and ended_at is null and auth_session_id is distinct from v_auth
    returning *
  loop
    perform app.record_audit_event('admin.view_as.ended', 'user', p_subject, null, jsonb_build_object(
      'kind', p_kind, 'session_id', v_old.id, 'reason', 'session_changed'));
  end loop;

  -- Hardening: the closed views' subject sessions (and refresh tokens) die now, not at the next sweep.
  perform app.view_as_revoke_ended_sessions(null);  -- opportunistic sweep: every lapsed view's session, not only this admin's

  select * into v_s from public.admin_view_sessions
   where admin_user_id = v_actor and subject_user_id = p_subject and account_kind = p_kind and ended_at is null;

  if not found then
    insert into public.admin_view_sessions (admin_user_id, subject_user_id, account_kind, auth_session_id, expires_at)
    values (v_actor, p_subject, p_kind, v_auth, now() + interval '30 minutes')
    returning * into v_s;
    perform app.record_audit_event('admin.view_as.started', 'user', p_subject, null, jsonb_build_object(
      'kind', p_kind, 'session_id', v_s.id, 'expires_at', v_s.expires_at));
  end if;

  return jsonb_build_object(
    'session_id', v_s.id, 'kind', v_s.account_kind, 'subject_user_id', v_s.subject_user_id,
    'started_at', v_s.started_at, 'expires_at', v_s.expires_at,
    'subject_name', coalesce((select p.display_name from public.profiles p where p.user_id = p_subject), ''));
end;
$$;

create or replace function public.admin_view_as_end(p_subject uuid, p_kind text default 'craftsman')
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_s     public.admin_view_sessions;
begin
  if v_actor is null then raise exception 'not permitted' using errcode = '42501'; end if;
  update public.admin_view_sessions
     set ended_at = least(now(), expires_at)
   where admin_user_id = v_actor and subject_user_id = p_subject and account_kind = p_kind and ended_at is null
  returning * into v_s;
  if not found then
    perform app.view_as_revoke_ended_sessions(v_actor);
    return false;
  end if;
  perform app.record_audit_event('admin.view_as.ended', 'user', p_subject, null, jsonb_build_object(
    'kind', p_kind, 'session_id', v_s.id, 'reason', 'exit'));
  perform app.view_as_revoke_ended_sessions(v_actor);
  return true;
end;
$$;

create or replace function public.admin_view_as_end_all()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_s     public.admin_view_sessions;
  v_n     integer := 0;
begin
  if v_actor is null then return 0; end if;
  for v_s in
    update public.admin_view_sessions
       set ended_at = least(now(), expires_at)
     where admin_user_id = v_actor and ended_at is null
    returning *
  loop
    v_n := v_n + 1;
    perform app.record_audit_event('admin.view_as.ended', 'user', v_s.subject_user_id, null, jsonb_build_object(
      'kind', v_s.account_kind, 'session_id', v_s.id, 'reason', 'sign_out'));
  end loop;
  perform app.view_as_revoke_ended_sessions(v_actor);
  return v_n;
end;
$$;

create or replace function public.view_as_end_self()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session uuid;
  v_s       public.admin_view_sessions;
begin
  begin
    v_session := nullif((select auth.jwt()) ->> 'session_id', '')::uuid;
  exception when others then
    return false;
  end;
  if v_session is null then return false; end if;
  update public.admin_view_sessions
     set ended_at = least(now(), expires_at)
   where subject_auth_session_id = v_session and ended_at is null
  returning * into v_s;
  if not found then return false; end if;
  insert into public.audit_log (actor_user_id, actor_role, action, subject_type, subject_id, organization_id, metadata)
  values (v_s.admin_user_id, app.admin_legacy_tier(app.admin_rank_of(v_s.admin_user_id)), 'admin.view_as.ended', 'user',
          v_s.subject_user_id, null, jsonb_build_object('kind', v_s.account_kind, 'session_id', v_s.id, 'reason', 'exit_from_view'));
  perform app.view_as_revoke_ended_sessions(v_s.admin_user_id);
  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Auth account changes are refused while the subject has a LIVE view. GoTrue (/auth/v1/user, /factors, identity linking)
--    writes straight to these tables as supabase_auth_admin with no JWT claims, so the rule is "the account is being viewed":
--    the owner can change their password / e-mail / phone / metadata / MFA / identities again as soon as the view ends
--    (at most 30 minutes). Token and sign-in bookkeeping columns are untouched, so the server's own session issue works.
-- ---------------------------------------------------------------------------
create or replace function app.view_as_subject_is_live(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  -- Fail closed: a view counts until its subject session is really gone, so an expired view that no sweep has reached yet
  -- (token still accepted by GoTrue) cannot be used to change the account either.
  select exists (
    select 1 from public.admin_view_sessions v
     where v.subject_user_id = p_user
       and ((v.ended_at is null and v.expires_at > now())
            or (v.subject_auth_session_id is not null
                and exists (select 1 from auth.sessions s where s.id = v.subject_auth_session_id and s.user_id = v.subject_user_id))));
$$;
revoke all on function app.view_as_subject_is_live(uuid) from public, anon, authenticated, service_role;

create or replace function app.view_as_block_auth_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
begin
  if tg_table_name = 'users' then
    v_user := new.id;
  elsif tg_op = 'DELETE' then
    v_user := old.user_id;
  else
    v_user := new.user_id;
  end if;
  if app.view_as_subject_is_live(v_user) then
    raise exception 'account is being viewed' using errcode = '42501', hint = 'view_as_live';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function app.view_as_block_auth_change() from public, anon, authenticated, service_role;

drop trigger if exists view_as_block_user_change on auth.users;
create trigger view_as_block_user_change
  before update of encrypted_password, email, phone, email_change, phone_change, raw_user_meta_data on auth.users
  for each row
  when (old.encrypted_password is distinct from new.encrypted_password
     or old.email is distinct from new.email
     or old.phone is distinct from new.phone
     or old.email_change is distinct from new.email_change
     or old.phone_change is distinct from new.phone_change
     or old.raw_user_meta_data is distinct from new.raw_user_meta_data)
  execute function app.view_as_block_auth_change();

drop trigger if exists view_as_block_mfa_change on auth.mfa_factors;
drop trigger if exists view_as_block_mfa_update on auth.mfa_factors;
create trigger view_as_block_mfa_change
  before insert or delete on auth.mfa_factors
  for each row execute function app.view_as_block_auth_change();
-- Updates: every column counts except pure bookkeeping (updated_at, last_challenged_at).
create trigger view_as_block_mfa_update
  before update on auth.mfa_factors
  for each row
  when ((to_jsonb(old) - 'updated_at' - 'last_challenged_at') is distinct from (to_jsonb(new) - 'updated_at' - 'last_challenged_at'))
  execute function app.view_as_block_auth_change();

drop trigger if exists view_as_block_identity_change on auth.identities;
create trigger view_as_block_identity_change
  before insert or delete on auth.identities
  for each row execute function app.view_as_block_auth_change();

-- ---------------------------------------------------------------------------
-- 5. Storage: a view session never writes; a closed view session never reads. (A deleted Auth session is already refused by
--    storage_objects_session_live; this also covers the window before the session row is swept.) Evaluated as the caller, so
--    the helper is executable by `authenticated`; it only answers about the caller's own token.
-- ---------------------------------------------------------------------------
create or replace function app.view_as_state_for_policy()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select app.view_as_session_state();
$$;
revoke all on function app.view_as_state_for_policy() from public, anon, service_role;
grant execute on function app.view_as_state_for_policy() to authenticated;

drop policy if exists storage_objects_view_as_read on storage.objects;
create policy storage_objects_view_as_read on storage.objects
  as restrictive for select to authenticated
  using ((select app.view_as_state_for_policy()) <> 'closed');

drop policy if exists storage_objects_view_as_write on storage.objects;
create policy storage_objects_view_as_write on storage.objects
  as restrictive for insert to authenticated
  with check ((select app.view_as_state_for_policy()) = 'none');
drop policy if exists storage_objects_view_as_update on storage.objects;
create policy storage_objects_view_as_update on storage.objects
  as restrictive for update to authenticated
  using ((select app.view_as_state_for_policy()) = 'none')
  with check ((select app.view_as_state_for_policy()) = 'none');
drop policy if exists storage_objects_view_as_delete on storage.objects;
create policy storage_objects_view_as_delete on storage.objects
  as restrictive for delete to authenticated
  using ((select app.view_as_state_for_policy()) = 'none');

-- ---------------------------------------------------------------------------
-- 6. A view session must not sign the owner out elsewhere (/auth/v1/logout?scope=others|global deletes auth.sessions rows).
--    While a view is live (or not yet swept) only the bound view session itself, or the revoke function, may delete sessions
--    of that user. Trade-off: the owner's own logout is deferred until the view ends (<= 30 minutes).
-- ---------------------------------------------------------------------------
create or replace function app.view_as_view_is_open(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  -- Time-bounded: only a view that has not expired, so a missing sweep can never extend this lock past 30 minutes.
  select exists (
    select 1 from public.admin_view_sessions v
     where v.subject_user_id = p_user and v.ended_at is null and v.expires_at > now());
$$;
revoke all on function app.view_as_view_is_open(uuid) from public, anon, authenticated, service_role;

create or replace function app.view_as_block_session_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Never block the revoke function, a cascade (user deletion: nested trigger), or expiry cleanup.
  if coalesce(current_setting('app.view_as_revoking', true), '') = 'on'
     or pg_trigger_depth() > 1
     or (old.not_after is not null and old.not_after < now()) then
    return old;
  end if;
  if app.view_as_view_is_open(old.user_id)
     and not exists (select 1 from public.admin_view_sessions v where v.subject_auth_session_id = old.id) then
    raise exception 'account is being viewed' using errcode = '42501', hint = 'view_as_live';
  end if;
  return old;
end;
$$;
revoke all on function app.view_as_block_session_delete() from public, anon, authenticated, service_role;

drop trigger if exists view_as_block_session_delete on auth.sessions;
create trigger view_as_block_session_delete
  before delete on auth.sessions
  for each row execute function app.view_as_block_session_delete();
