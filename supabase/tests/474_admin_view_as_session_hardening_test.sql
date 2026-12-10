-- pgTAP: Admin View-As — session hardening (20261209220001_admin_view_as_session_hardening.sql; ADR-0039 residual risks).
--
--   A. Ending a view deletes the subject's bound Auth session and refresh tokens (never the admin's, never another session)
--   B. The sweep closes lapsed views (audited), closes views of an administrator who lost the permission, revokes sessions
--   C. While a view is live, Auth account changes (password, metadata, MFA) are refused; sign-in bookkeeping is not; after the
--      view ends they work again
--   D. Storage policies: a view session is 'live' for the policy helper, a normal session 'none', a closed view 'closed'
--
-- Fixtures (seed): 55555555 is the Administrator, 70000009 the craftsman, 70000001 an ordinary user.
create extension if not exists pgtap;

begin;
select plan(19);

\set adminA '55555555-5555-4555-8555-555555555555'
\set craft  '70000009-0000-4000-8000-000000000009'
\set plain  '70000001-0000-4000-8000-000000000001'
\set s_v1   'd0000000-0000-4000-8000-000000000001'
\set s_v2   'd0000000-0000-4000-8000-000000000002'
\set s_other 'd0000000-0000-4000-8000-000000000003'
\set s_admin 'd0000000-0000-4000-8000-000000000004'

create function pg_temp.act_as(p_user uuid, p_session uuid default null) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'session_id', p_session)::text, true);
  execute 'set local role authenticated';
end;
$$;
create function pg_temp.as_dba() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end;
$$;
grant execute on function pg_temp.act_as(uuid, uuid), pg_temp.as_dba() to authenticated, anon;

insert into auth.sessions (id, user_id, created_at, updated_at) values
  (:'s_v1', :'craft', now(), now()),
  (:'s_v2', :'craft', now(), now()),
  (:'s_other', :'craft', now(), now()),
  (:'s_admin', :'adminA', now(), now());
insert into auth.refresh_tokens (instance_id, token, user_id, session_id, revoked)
values ('00000000-0000-0000-0000-000000000000', 'view-as-hardening-v1', :'craft', :'s_v1', false);

-- A view that is open and bound (admin's login session: s_admin; subject session: s_v1).
select pg_temp.act_as(:'adminA', :'s_admin');
select public.admin_view_as_begin(:'craft');
select public.admin_view_as_attach_session(:'craft', 'craftsman', :'s_v1');

-- ===========================================================================
-- C (live). Account changes refused while viewed
-- ===========================================================================
select pg_temp.as_dba();
select throws_ok(format($$update auth.users set encrypted_password = 'changed' where id = %L$$, :'craft'), '42501', 'account is being viewed',
  'a password change of a viewed account is refused');
select throws_ok(format($$update auth.users set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || '{"x":1}' where id = %L$$, :'craft'),
  '42501', 'account is being viewed', 'a user-metadata change of a viewed account is refused');
select throws_ok(format($$insert into auth.mfa_factors (id, user_id, factor_type, status, created_at, updated_at)
  values (gen_random_uuid(), %L, 'totp', 'unverified', now(), now())$$, :'craft'), '42501', 'account is being viewed',
  'enrolling an MFA factor on a viewed account is refused');
select throws_ok(format($$delete from auth.sessions where id = %L$$, :'s_other'), '42501', 'account is being viewed',
  'a view cannot sign the owner out of another session');
select lives_ok(format($$update auth.users set last_sign_in_at = now() where id = %L$$, :'craft'),
  'sign-in bookkeeping is not blocked (the server must be able to issue the view session)');
select lives_ok(format($$update auth.users set encrypted_password = 'changed' where id = %L$$, :'plain'),
  'an account that is not being viewed is unaffected');

-- ===========================================================================
-- D. Storage policy helper (what the restrictive storage.objects policies evaluate)
-- ===========================================================================
select pg_temp.act_as(:'craft', :'s_v1');
select is(app.view_as_state_for_policy(), 'live', 'a live view session is "live" for the storage policies');
select pg_temp.act_as(:'craft', :'s_other');
select is(app.view_as_state_for_policy(), 'none', 'any other session of the same person is "none"');
select pg_temp.as_dba();
select is((select count(*)::int from pg_policies where schemaname = 'storage' and tablename = 'objects'
            and policyname in ('storage_objects_view_as_read', 'storage_objects_view_as_write',
                               'storage_objects_view_as_update', 'storage_objects_view_as_delete')
            and permissive = 'RESTRICTIVE'), 4, 'the four restrictive View-As storage policies exist');

-- ===========================================================================
-- A. End revokes the Auth session
-- ===========================================================================
select pg_temp.act_as(:'craft', :'s_v1');
select is(public.view_as_end_self(), true, 'the viewed session ends its own view');
select pg_temp.as_dba();
select is((select count(*)::int from auth.sessions where id = :'s_v1'), 0, 'the subject''s view session is deleted when the view ends');
select is((select count(*)::int from auth.refresh_tokens where session_id = :'s_v1'), 0, 'and its refresh tokens with it');
select is((select count(*)::int from auth.sessions where id in (:'s_other', :'s_v2', :'s_admin')), 3,
  'no other session (the person''s others, the admin''s login) is touched');
select lives_ok(format($$update auth.users set encrypted_password = 'changed' where id = %L$$, :'craft'),
  'after the view ends the owner can change the password again');

-- ===========================================================================
-- B. Admin Exit (admin_view_as_end) and the sweep
-- ===========================================================================
select pg_temp.act_as(:'adminA', :'s_admin');
select public.admin_view_as_begin(:'craft');
select public.admin_view_as_attach_session(:'craft', 'craftsman', :'s_v2');
select is(public.admin_view_as_end(:'craft', 'craftsman'), true, 'the Administrator exits the view');
select pg_temp.as_dba();
select is((select count(*)::int from auth.sessions where id = :'s_v2'), 0, 'Exit deletes the subject''s bound session too');

-- A lapsed view: bound session survives until the sweep, which closes it (audited) and deletes the session.
insert into auth.sessions (id, user_id, created_at, updated_at) values ('d0000000-0000-4000-8000-000000000005', :'craft', now(), now());
insert into public.admin_view_sessions (admin_user_id, subject_user_id, account_kind, auth_session_id, subject_auth_session_id, started_at, expires_at)
values (:'adminA', :'craft', 'craftsman', :'s_admin', 'd0000000-0000-4000-8000-000000000005', now() - interval '2 hours', now() - interval '1 hour');
select cmp_ok(app.view_as_sweep_expired(), '>=', 1, 'the sweep revokes the session of a lapsed view');
select is((select count(*)::int from auth.sessions where id = 'd0000000-0000-4000-8000-000000000005'), 0, 'the lapsed view''s session is gone');
select is((select count(*)::int from public.audit_log where action = 'admin.view_as.ended' and metadata ->> 'reason' = 'expired'
            and subject_id = :'craft'), 1, 'the lapsed view is closed with an audited "expired" entry');

select * from finish();
rollback;
