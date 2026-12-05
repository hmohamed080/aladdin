-- pgTAP: Admin Users takes the organization's governorate when the person has none
-- (20261205090001_admin_users_directory_org_location.sql). Fixtures are created inside this transaction; it rolls back.
create extension if not exists pgtap;

begin;
select plan(5);

\set padmin '55555555-5555-4555-8555-555555555555'
\set ua '14300000-0000-4000-8000-0000000000a1'
\set ub '14300000-0000-4000-8000-0000000000a2'
\set org '14300000-0000-4000-8000-0000000000c1'

create function pg_temp.call_as(p_user uuid, p_sql text) returns jsonb language plpgsql as $$
declare r jsonb;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  execute 'select (' || p_sql || ')::jsonb' into r;
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  return r;
end;
$$;

-- ua: no own governorate, member of an Aswan organization.  ub: own governorate (giza), member of the same one.
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data, created_at, updated_at) values
  (:'ua', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'loc-a@probe.test', now(), '{"full_name":"Sampi Loc A"}', now(), now()),
  (:'ub', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'loc-b@probe.test', now(), '{"full_name":"Sampi Loc B"}', now(), now());
insert into public.individual_onboarding (user_id, prof_governorate) values (:'ub', 'giza')
  on conflict (user_id) do update set prof_governorate = excluded.prof_governorate;
insert into public.organizations (id, name, org_type, status, created_by) values
  (:'org', 'Sampi Location Org', 'supplier', 'active', :'ua');
insert into public.memberships (user_id, organization_id, status) values
  (:'ua', :'org', 'active'), (:'ub', :'org', 'active')
  on conflict (user_id, organization_id) do update set status = 'active';
insert into public.branches (organization_id, name, governorate_key, city_custom_name) values
  (:'org', 'Main', 'aswan', 'Probe Town');

create temp table found as
  select g.gov, r.row
  from (values ('aswan'), ('giza')) g(gov),
  lateral jsonb_array_elements(pg_temp.call_as(:'padmin',
    format($$public.admin_users_directory(p_search => 'Sampi Loc', p_governorate => %L, p_page_size => 50)$$, g.gov)) -> 'rows') r(row);

select is((select count(*)::int from found where gov = 'aswan'), 1, 'only the person without an own governorate matches the organization one');
select is((select row ->> 'id' from found where gov = 'aswan'), :'ua', 'that person is ua');
select is((select row ->> 'city_custom_name' from found where gov = 'aswan'), 'Probe Town', 'the typed branch city is returned');
select is((select row ->> 'id' from found where gov = 'giza'), :'ub', 'an own governorate wins over the organization one');
select is((select row ->> 'city_custom_name' from found where gov = 'giza'), null::text, 'no organization city for an own location');

select * from finish();
rollback;
