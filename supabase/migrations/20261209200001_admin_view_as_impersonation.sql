-- Admin "View as account" — IMPERSONATION layer (docs/decisions/ADR-0039-admin-view-as-impersonation.md).
--
-- The Admin now opens the account's OWN workspace pages, read-only, through a real Auth session issued for the subject by
-- the server (Auth Admin API). The database is the last wall that keeps that session read-only and short-lived:
--   * the subject's Auth session id is bound to the audited admin_view_sessions row (admin_view_as_attach_session);
--   * app.api_pre_request (PostgREST db_pre_request) puts EVERY Data API transaction of such a session in READ ONLY mode, and
--     refuses the session outright once the audited view has ended or expired (a lapsed view must never become a normal login);
--   * view_as_context() lets the impersonated session (and only it) learn that it is a view and when it ends.
-- No table is added; one nullable column + one partial unique index on admin_view_sessions. Forward-only (ADR-0002).
-- Rollback = switch ADMIN_VIEW_AS_ENABLED off; objects stay inert (no session is ever bound while it is off).

alter table public.admin_view_sessions add column if not exists subject_auth_session_id uuid;
create unique index if not exists uq_admin_view_sessions_subject_auth
  on public.admin_view_sessions (subject_auth_session_id) where subject_auth_session_id is not null;

-- ---------------------------------------------------------------------------
-- 1. What the CURRENT JWT's Auth session is: 'none' (a normal session), 'live' (an audited view) or 'closed' (a view that
--    has ended or expired). Internal: called only from the pre-request hook and view_as_context (both SECURITY DEFINER).
-- ---------------------------------------------------------------------------
create or replace function app.view_as_session_state()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_session uuid;
  v_s       public.admin_view_sessions;
begin
  begin
    v_session := nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'session_id', '')::uuid;
  exception when others then
    return 'none';
  end;
  if v_session is null then return 'none'; end if;
  select * into v_s from public.admin_view_sessions s where s.subject_auth_session_id = v_session;
  if not found then return 'none'; end if;
  if v_s.ended_at is null and v_s.expires_at > now() then return 'live'; end if;
  return 'closed';
end;
$$;
revoke all on function app.view_as_session_state() from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Pre-request hook: same body as 20261122090002 plus the view-session rule.
--    * `view_as_context` is exempt together with `my_account_status`: both only report state, and the web app must be able to
--      ask "is this view still live?" even after it ended.
--    * 'closed'  -> 42501 (hint view_as_ended): the token of an ended/expired view can never act again.
--    * 'live'    -> the transaction is READ ONLY: any write (table, function, trigger) fails with 25006.
-- ---------------------------------------------------------------------------
create or replace function app.api_pre_request()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_claims jsonb;
  v_sub    uuid;
  v_method text;
  v_view   text;
begin
  v_claims := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
  if v_claims is null or v_claims ->> 'role' is distinct from 'authenticated' then
    return;
  end if;
  begin
    v_sub := (v_claims ->> 'sub')::uuid;
  exception when others then
    return;
  end;
  if v_sub is null or coalesce(current_setting('request.path', true), '') in ('/rpc/my_account_status', '/rpc/view_as_context') then
    return;
  end if;
  if not app.jwt_session_is_live() then
    raise exception 'session revoked' using errcode = '42501', hint = 'session_revoked';
  end if;

  -- Admin View-As (ADR-0039): the session was issued for an audited, read-only view.
  v_view := app.view_as_session_state();
  if v_view = 'closed' then
    raise exception 'view session ended' using errcode = '42501', hint = 'view_as_ended';
  elsif v_view = 'live' and coalesce(current_setting('request.path', true), '') <> '/rpc/view_as_end_self' then
    -- Everything is read-only EXCEPT the one call that lets the viewed session end its own view (it touches only that view's
    -- audited row; a read-only transaction would make a view impossible to close from the page).
    perform set_config('transaction_read_only', 'on', true);
  end if;

  if exists (select 1 from public.users u where u.id = v_sub and u.status in ('suspended', 'deactivated')) then
    raise exception 'account suspended' using errcode = '42501', hint = 'account_suspended';
  end if;

  -- ADR-0031: an unfinished registration may not change state outside the sign-up steps. An unknown method counts as a write.
  v_method := nullif(current_setting('request.method', true), '');
  if upper(coalesce(v_method, '')) not in ('GET', 'HEAD', 'OPTIONS') then
    -- Cheap path first: an active membership or users.status = 'active' (staff, existing members) is never incomplete.
    if not exists (select 1 from public.memberships m where m.user_id = v_sub and m.status = 'active')
       and not exists (select 1 from public.users u where u.id = v_sub and u.status = 'active')
       and app.admin_user_registration_state(v_sub) in ('unverified', 'consent_pending', 'account_type_pending')
       and not app.registration_gate_allows(v_method, coalesce(current_setting('request.path', true), '')) then
      raise exception 'registration incomplete' using errcode = '42501', hint = 'registration_incomplete';
    end if;
  end if;
end;
$$;
comment on function app.api_pre_request() is
  'PostgREST db_pre_request hook (Admin Core 1B-B, PD-010; ADR-0031; ADR-0039): refuses every Data API request made by a revoked session or a suspended/deactivated account (except my_account_status, view_as_context), refuses the session of an ended/expired Admin View-As, makes every transaction of a live Admin View-As session READ ONLY, and refuses state-changing requests from an account whose registration is unfinished (except the sign-up steps, reads, read-only and public functions). No effect for anon/service_role.';

-- ---------------------------------------------------------------------------
-- 3. Bind the subject's Auth session to the audited admin session (called by the admin's own request right after the server
--    issued the session). Only the admin who holds the live view, only a session that belongs to the subject and was created
--    seconds ago, only once.
-- ---------------------------------------------------------------------------
create or replace function public.admin_view_as_attach_session(p_subject uuid, p_kind text, p_subject_auth_session uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
begin
  perform app.require_view_as(p_subject, p_kind);
  if p_subject_auth_session is null or not exists (
       select 1 from auth.sessions s
        where s.id = p_subject_auth_session and s.user_id = p_subject and s.created_at > now() - interval '2 minutes') then
    raise exception 'not permitted' using errcode = '42501';
  end if;
  update public.admin_view_sessions
     set subject_auth_session_id = p_subject_auth_session
   where admin_user_id = v_actor and subject_user_id = p_subject and account_kind = p_kind
     and ended_at is null and expires_at > now() and subject_auth_session_id is null;
  return found;
end;
$$;
revoke all on function public.admin_view_as_attach_session(uuid, text, uuid) from public, anon, service_role;
grant execute on function public.admin_view_as_attach_session(uuid, text, uuid) to authenticated;
comment on function public.admin_view_as_attach_session(uuid, text, uuid) is
  'Admin View-As (ADR-0039): bind the Auth session the server issued for the subject to the caller''s live audited view session. Requires the live view; the session must belong to the subject and be younger than 2 minutes; binds once.';

-- ---------------------------------------------------------------------------
-- 4. The impersonated session asks "am I a view, and until when?" (middleware read-only gate + banner). Never returns
--    anything for a normal session. Names only; no credentials.
-- ---------------------------------------------------------------------------
create or replace function public.view_as_context()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_session uuid;
  v_s       public.admin_view_sessions;
begin
  if app.view_as_session_state() is distinct from 'live' then
    return jsonb_build_object('active', false);
  end if;
  v_session := nullif((select auth.jwt()) ->> 'session_id', '')::uuid;
  select * into v_s from public.admin_view_sessions s where s.subject_auth_session_id = v_session;
  return jsonb_build_object(
    'active', true,
    'kind', v_s.account_kind,
    'session_id', v_s.id,
    'started_at', v_s.started_at,
    'expires_at', v_s.expires_at,
    'subject_name', coalesce((select p.display_name from public.profiles p where p.user_id = v_s.subject_user_id), ''),
    'admin_name', coalesce((select p.display_name from public.profiles p where p.user_id = v_s.admin_user_id), ''));
end;
$$;
revoke all on function public.view_as_context() from public, anon, service_role;
grant execute on function public.view_as_context() to authenticated;
comment on function public.view_as_context() is
  'Admin View-As (ADR-0039): for a session issued for an audited view, its live/expiry state and the two display names; {active:false} for any other session.';

-- ---------------------------------------------------------------------------
-- 5. End the view FROM the viewed session (the "End view" button in the viewed tab; the Admin stays signed in elsewhere).
--    Touches only the audited row bound to THIS Auth session. The audit row names the ADMIN as the actor, never the subject.
-- ---------------------------------------------------------------------------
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
  return true;
end;
$$;
revoke all on function public.view_as_end_self() from public, anon, service_role;
grant execute on function public.view_as_end_self() to authenticated;
comment on function public.view_as_end_self() is
  'Admin View-As (ADR-0039): the viewed session ends its own audited view (audited under the Admin as actor). No effect for any other session.';

-- ---------------------------------------------------------------------------
-- 6. The craftsman kind follows the SAME classification the Admin directory shows (app.user_account_type: the account a person
--    registered as), not only users.primary_account_type, which is empty for many registered craftsmen. Classification only:
--    who may open a view stays decided by users.view_as, rank protection and the audited session.
-- ---------------------------------------------------------------------------
create or replace function app.view_as_kind_matches(p_kind text, p_subject uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case p_kind
    when 'craftsman' then exists (
      select 1 from public.users u
      where u.id = p_subject
        and (u.primary_account_type = 'installer_technician' or app.user_account_type(u.id) = 'installer_technician'))
    else false
  end;
$$;
revoke all on function app.view_as_kind_matches(text, uuid) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 7. Engineer and Showroom kinds (same classification as the Admin directory). Classification only: who may open a view stays
--    decided by users.view_as, rank protection and the audited session.
-- ---------------------------------------------------------------------------
create or replace function app.view_as_kind_matches(p_kind text, p_subject uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case p_kind
    when 'craftsman' then exists (
      select 1 from public.users u
      where u.id = p_subject
        and (u.primary_account_type = 'installer_technician' or app.user_account_type(u.id) = 'installer_technician'))
    when 'engineer' then coalesce(app.user_account_type(p_subject) = 'engineer', false)
    when 'showroom' then coalesce(app.user_account_type(p_subject) = 'showroom_dealer', false)
    else false
  end;
$$;
revoke all on function app.view_as_kind_matches(text, uuid) from public, anon, authenticated, service_role;

-- The audited session row may now carry any registered kind (the foundation allowed 'craftsman' only).
alter table public.admin_view_sessions drop constraint if exists ck_admin_view_sessions_kind;
alter table public.admin_view_sessions
  add constraint ck_admin_view_sessions_kind check (account_kind in ('craftsman', 'engineer', 'showroom'));

-- ---------------------------------------------------------------------------
-- 8. A live view also requires that the INITIATING administrator is still authorised. The viewed session authenticates as the
--    subject, so nothing else rechecks the admin: if users.view_as is revoked or the admin is suspended/deactivated while a view
--    is open, the view is 'closed' on its very next request (and the beacon/sweep then only tidies up).
-- ---------------------------------------------------------------------------
create or replace function app.view_as_admin_authorised(p_admin uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.admin_role_assignments a
      join public.admin_roles r on r.id = a.role_id
      join public.admin_role_permissions rp on rp.role_id = r.id and rp.permission_key = 'users.view_as'
      join public.admin_permissions p on p.key = rp.permission_key
      join public.users u on u.id = a.user_id
     where a.user_id = p_admin
       and a.is_active and r.status = 'active' and p.is_active
       and a.scope_type = 'platform'
       and u.status not in ('suspended', 'deactivated'));
$$;
revoke all on function app.view_as_admin_authorised(uuid) from public, anon, authenticated, service_role;

create or replace function app.view_as_session_state()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_session uuid;
  v_s       public.admin_view_sessions;
begin
  begin
    v_session := nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'session_id', '')::uuid;
  exception when others then
    return 'none';
  end;
  if v_session is null then return 'none'; end if;
  select * into v_s from public.admin_view_sessions s where s.subject_auth_session_id = v_session;
  if not found then return 'none'; end if;
  if v_s.ended_at is null and v_s.expires_at > now() and app.view_as_admin_authorised(v_s.admin_user_id) then return 'live'; end if;
  return 'closed';
end;
$$;
revoke all on function app.view_as_session_state() from public, anon, authenticated, service_role;
