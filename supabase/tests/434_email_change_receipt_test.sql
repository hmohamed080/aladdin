-- pgTAP: the 'email.change' password receipt (20261205150008).
--
-- The app confirms the current password with public.account_password_confirm(…, 'email.change', new address) before it
-- asks Auth to start a change. The migration adds that operation only: it puts NOTHING in the path of Auth's own writes
-- to auth.users, so a refused database write can never undo Auth's per-account send interval. The confirmation from
-- both mailboxes is Auth's "secure email change". Every fixture is created inside this transaction.
create extension if not exists pgtap;

begin;
select plan(10);
\set u1    '94340000-0000-4000-8000-000000000001'
\set u2    '94340000-0000-4000-8000-000000000002'

create function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end;
$$;
create function pg_temp.as_dba() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end;
$$;
create function pg_temp.confirm(p_user uuid, p_op text, p_target text, p_pw text default 'Correct-Horse-1') returns jsonb language plpgsql as $$
declare r jsonb;
begin
  perform pg_temp.act_as(p_user);
  r := public.account_password_confirm(p_pw, p_op, p_target);
  perform pg_temp.as_dba();
  return r;
exception when others then
  perform pg_temp.as_dba();
  return jsonb_build_object('sqlstate', sqlstate);
end;
$$;
grant execute on function pg_temp.act_as(uuid), pg_temp.as_dba() to authenticated;

-- What GoTrue writes when a change is requested.
create function pg_temp.request_change(p_user uuid, p_email text) returns text language sql as $$
  select format('update auth.users set email_change = %L, email_change_sent_at = now() where id = %L', p_email, p_user) $$;

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, email_change, created_at, updated_at)
values
  (:'u1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'eg1@probe.test',
   extensions.crypt('Correct-Horse-1', extensions.gen_salt('bf')), now(), '{"full_name":"Guard One"}', '', now(), now()),
  (:'u2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'eg2@probe.test',
   extensions.crypt('Correct-Horse-1', extensions.gen_salt('bf')), now(), '{"full_name":"Guard Two"}', '', now(), now());

-- A. Nothing guards Auth's own write
select ok(not exists (select 1 from pg_catalog.pg_trigger t where t.tgrelid = 'auth.users'::regclass
                       and t.tgname = 'email_change_password_guard'),
  'no email-change trigger is installed on auth.users');
select ok(to_regprocedure('app.email_change_password_guard()') is null, 'and its function does not exist');
select lives_ok(pg_temp.request_change(:'u2', 'direct@probe.test'),
  'Auth''s write of a pending address is never refused by the database');
select isnt((select email_change_sent_at from auth.users where id = :'u2'), null,
  'so the send time Auth uses for its per-account interval is kept');

-- B. The password confirmation the app performs first
select ok((pg_temp.confirm(:'u1', 'email.change', 'new.one@probe.test') ->> 'ok')::boolean,
  'account_password_confirm issues an email.change receipt for a lower-case address');
select is((select count(*)::int from app.reauth_receipts where user_id = :'u1' and operation = 'email.change'
             and target = 'new.one@probe.test' and expires_at > clock_timestamp()), 1,
  'bound to this account and that address, and still valid');
select is(pg_temp.confirm(:'u1', 'email.change', 'new.one@probe.test', 'Wrong-Horse-1') ->> 'reason', 'wrong_password',
  'a wrong password issues nothing');
select is(pg_temp.confirm(:'u1', 'email.change', 'New.One@probe.test') ->> 'sqlstate', '22023', 'the target must be lower-case');
select is(pg_temp.confirm(:'u1', 'email.change', 'not-an-address') ->> 'sqlstate', '22023', 'the target must be an address');
select is(pg_temp.confirm(:'u1', 'email.change', 'p201099100001@craftsman-login.aladdin.invalid') ->> 'sqlstate', '22023',
  'a login alias is never a target');

select * from finish();
rollback;
