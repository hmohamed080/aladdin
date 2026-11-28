-- pgTAP: the email-change guard on auth.users (20261128160008).
--
-- GoTrue records a requested email change with a plain UPDATE of auth.users.email_change, so the statements below
-- that write that column as the test owner hit exactly the trigger a user-scoped `PUT /auth/v1/user` hits. A change
-- may START only by spending a current-password receipt (public.account_password_confirm, operation 'email.change')
-- bound to this account and to the requested address. Every fixture is created inside this transaction.
create extension if not exists pgtap;

begin;
select plan(20);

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

-- What GoTrue writes when a change is requested, and when it is confirmed.
create function pg_temp.request_change(p_user uuid, p_email text) returns text language sql as $$
  select format('update auth.users set email_change = %L, email_change_sent_at = now() where id = %L', p_email, p_user) $$;
create function pg_temp.mint(p_user uuid, p_op text, p_target text, p_ttl interval default interval '60 seconds') returns uuid language sql as $$
  insert into app.reauth_receipts (user_id, operation, target, created_at, expires_at)
  values (p_user, p_op, p_target, clock_timestamp(), clock_timestamp() + p_ttl)
  returning id $$;

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, email_change, created_at, updated_at)
values
  (:'u1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'eg1@probe.test',
   extensions.crypt('Correct-Horse-1', extensions.gen_salt('bf')), now(), '{"full_name":"Guard One"}', '', now(), now()),
  (:'u2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'eg2@probe.test',
   extensions.crypt('Correct-Horse-1', extensions.gen_salt('bf')), now(), '{"full_name":"Guard Two"}', '', now(), now());

-- A. Installed and in force
select ok(exists (select 1 from pg_catalog.pg_trigger t where t.tgrelid = 'auth.users'::regclass
                   and t.tgname = 'email_change_password_guard' and not t.tgisinternal and t.tgenabled in ('O', 'A')),
  'the guard trigger is installed and enabled on auth.users');
select ok(not has_function_privilege('authenticated', 'app.email_change_password_guard()', 'execute')
      and not has_function_privilege('anon', 'app.email_change_password_guard()', 'execute'),
  'no client role can call the guard function');

-- B. Without a password receipt a change cannot start
select throws_ok(pg_temp.request_change(:'u1', 'thief@probe.test'), '42501', 'email change is not authorized',
  'a change request without a password receipt is refused');
select is((select coalesce(email_change, '') from auth.users where id = :'u1'), '', 'and nothing is left pending');

-- C. The receipt must be for this account, this operation, this address, and unexpired
select pg_temp.mint(:'u1', 'email.change', 'chosen@probe.test');
select throws_ok(pg_temp.request_change(:'u1', 'thief@probe.test'), '42501', 'email change is not authorized',
  'a receipt for one address does not authorize another');
select pg_temp.mint(:'u1', 'contact_email.set', 'other-op@probe.test');
select throws_ok(pg_temp.request_change(:'u1', 'other-op@probe.test'), '42501', 'email change is not authorized',
  'a receipt of another operation does not authorize it');
select pg_temp.mint(:'u1', 'email.change', 'stale@probe.test', interval '-1 second');
select throws_ok(pg_temp.request_change(:'u1', 'stale@probe.test'), '42501', 'email change is not authorized',
  'an expired receipt does not authorize it');
select pg_temp.mint(:'u2', 'email.change', 'foreign@probe.test');
select throws_ok(pg_temp.request_change(:'u1', 'foreign@probe.test'), '42501', 'email change is not authorized',
  'another account''s receipt does not authorize it');

-- D. The real path: the password confirmation issues the receipt the guard spends
select ok((pg_temp.confirm(:'u1', 'email.change', 'new.one@probe.test') ->> 'ok')::boolean,
  'account_password_confirm issues an email.change receipt for a lower-case address');
select is(pg_temp.confirm(:'u1', 'email.change', 'new.one@probe.test', 'Wrong-Horse-1') ->> 'reason', 'wrong_password',
  'a wrong password issues nothing');
select is(pg_temp.confirm(:'u1', 'email.change', 'New.One@probe.test') ->> 'sqlstate', '22023', 'the target must be lower-case');
select is(pg_temp.confirm(:'u1', 'email.change', 'p201099100001@craftsman-login.aladdin.invalid') ->> 'sqlstate', '22023',
  'a login alias is never a target');
select lives_ok(pg_temp.request_change(:'u1', 'New.One@probe.test'),
  'with the receipt the change starts (the stored address is compared case-insensitively)');
select is((select count(*)::int from app.reauth_receipts where user_id = :'u1' and operation = 'email.change'
             and target = 'new.one@probe.test' and used_at is null), 0, 'the receipt is spent');
select is((select email from auth.users where id = :'u1'), 'eg1@probe.test', 'the old email stays the account email while the change is pending');

-- E. Re-sending to the same pending address, confirming, and asking again
select lives_ok(pg_temp.request_change(:'u1', 'New.One@probe.test'), 'GoTrue may rewrite the same pending address (resend)');
select lives_ok(format('update auth.users set email = %L, email_change = %L where id = %L', 'new.one@probe.test', '', :'u1'),
  'confirming (email set, pending cleared) needs no receipt');
select throws_ok(pg_temp.request_change(:'u1', 'new.one.again@probe.test'), '42501', 'email change is not authorized',
  'the next change needs its own receipt');

-- F. Out of scope: writes that start no change
select lives_ok(format('update auth.users set email = %L where id = %L', 'eg2.admin@probe.test', :'u2'),
  'an Admin API style write of email is not intercepted');
select lives_ok(format('update auth.users set email_change = %L, updated_at = now() where id = %L', '', :'u2'),
  'writing an empty pending address is not intercepted');

select * from finish();
rollback;
