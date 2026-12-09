-- pgTAP: Admin View-As — impersonation layer (20261209200001_admin_view_as_impersonation.sql;
-- docs/decisions/ADR-0039-admin-view-as-impersonation.md).
--
--   A. Binding the subject's Auth session to the audited view (admin only, subject's own fresh session, once)
--   B. view_as_context: names the view for the impersonated session only
--   C. Surface: anon cannot execute the new functions
--   D. Ending from the viewed session: audited under the ADMIN, idempotent; the ended token is then refused (42501)
--   E. A live view session is READ ONLY at the database (25006), whatever the web app does
--
-- Fixtures (seed): 55555555 is the Administrator, 70000009 the craftsman, 70000001 an ordinary user.
create extension if not exists pgtap;

begin;
select plan(17);

\set adminA '55555555-5555-4555-8555-555555555555'
\set craft  '70000009-0000-4000-8000-000000000009'
\set plain  '70000001-0000-4000-8000-000000000001'
\set s_craft1 'c0000000-0000-4000-8000-000000000001'
\set s_craft2 'c0000000-0000-4000-8000-000000000002'
\set s_plain  'c0000000-0000-4000-8000-000000000003'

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

-- Auth sessions that a real login would have created (fresh: the attach window is 2 minutes).
insert into auth.sessions (id, user_id, created_at, updated_at) values
  (:'s_craft1', :'craft', now(), now()),
  (:'s_craft2', :'craft', now(), now()),
  (:'s_plain',  :'plain', now(), now());

-- ===========================================================================
-- A. Binding
-- ===========================================================================
select pg_temp.act_as(:'adminA', 'a0000000-0000-4000-8000-000000000001');
select lives_ok(format($$select public.admin_view_as_begin(%L)$$, :'craft'), 'the Administrator opens a view of the craftsman');
select throws_ok(format($$select public.admin_view_as_attach_session(%L, 'craftsman', %L)$$, :'craft', :'s_plain'), '42501', 'not permitted',
  'a session that belongs to someone else cannot be bound to the view');
select is(public.admin_view_as_attach_session(:'craft', 'craftsman', :'s_craft1'), true, 'the subject''s own fresh session binds to the live view');
select is(public.admin_view_as_attach_session(:'craft', 'craftsman', :'s_craft1'), false, 'it binds once: a second bind changes nothing');
select pg_temp.act_as(:'craft');
select throws_ok(format($$select public.admin_view_as_attach_session(%L, 'craftsman', %L)$$, :'craft', :'s_craft2'), '42501', 'not permitted',
  'the viewed person (not an admin) cannot bind anything');

-- ===========================================================================
-- B. view_as_context
-- ===========================================================================
select pg_temp.act_as(:'craft', :'s_craft1');
select is((public.view_as_context() ->> 'active')::boolean, true, 'the impersonated session learns it is a view');
select is(public.view_as_context() ->> 'kind', 'craftsman', 'and which kind');
select pg_temp.act_as(:'craft', :'s_craft2');
select is((public.view_as_context() ->> 'active')::boolean, false, 'any other session of the same person is not a view');

-- ===========================================================================
-- C. Surface
-- ===========================================================================
set local role anon; select set_config('request.jwt.claims', '', true);
select throws_ok(format($$select public.admin_view_as_attach_session(%L, 'craftsman', %L)$$, :'craft', :'s_craft1'), '42501', null,
  'anon cannot execute admin_view_as_attach_session');
select throws_ok($$select public.view_as_end_self()$$, '42501', null, 'anon cannot execute view_as_end_self');

-- ===========================================================================
-- D. End from the viewed session; the ended token is refused
-- ===========================================================================
select pg_temp.act_as(:'craft', :'s_craft1');
select is(public.view_as_end_self(), true, 'the viewed session ends its own view');
select is(public.view_as_end_self(), false, 'ending again is a no-op');
select pg_temp.as_dba();
select is((select count(*)::int from public.audit_log
            where action = 'admin.view_as.ended' and subject_id = :'craft' and actor_user_id = :'adminA'::uuid
              and metadata ->> 'reason' = 'exit_from_view'), 1, 'the exit is audited with the ADMIN as actor');
select set_config('request.jwt.claims', json_build_object('sub', :'craft', 'role', 'authenticated', 'session_id', :'s_craft1')::text, true);
select set_config('request.path', '/rpc/my_workspaces', true);
select set_config('request.method', 'POST', true);
select throws_ok($$select app.api_pre_request()$$, '42501', 'session revoked', 'the token of an ended view is refused by the pre-request hook (its Auth session is deleted when the view ends, 20261209210001)');

-- ===========================================================================
-- E. A live view is READ ONLY (last: the transaction stays read-only afterwards)
-- ===========================================================================
select pg_temp.act_as(:'adminA', 'a0000000-0000-4000-8000-000000000001');
select public.admin_view_as_begin(:'craft');
select is(public.admin_view_as_attach_session(:'craft', 'craftsman', :'s_craft2'), true, 'a new view binds its own session');
select pg_temp.as_dba();
select set_config('request.jwt.claims', json_build_object('sub', :'craft', 'role', 'authenticated', 'session_id', :'s_craft2')::text, true);
select set_config('request.path', '/rpc/my_workspaces', true);
select set_config('request.method', 'POST', true);
-- Called directly (not through lives_ok): a subtransaction would be free to discard the transaction-level read-only setting.
select app.api_pre_request();
select is(current_setting('transaction_read_only'), 'on', 'the pre-request hook lets a live view through and makes the transaction read-only');
select pg_temp.act_as(:'craft', :'s_craft2');
select throws_ok(format($$update public.profiles set display_name = display_name where user_id = %L$$, :'craft'), '25006', null,
  'any write of a live view session fails at the database (read-only transaction)');

select * from finish();
rollback;
