-- pgTAP: subscription plans (docs/database/subscription-plans.md; 20261219100001_subscription_plans.sql).
--
--   A. SHAPE       seven closed tables; the migration publishes nothing; only the public read is open to anon.
--   B. ACCESS      a non-admin reads and writes nothing; an Administrator reads but cannot write; Super Admin writes.
--   C. DRAFT       the document shape is enforced; a stale draft is refused.
--   D. PUBLISH     publish, restore and unpublish; the published copy does not follow the draft; history is append-only.
--
-- Fixtures (seed): 55555555 (Administrator), 11111111 (made Super Admin HERE), 70000001 (not an admin).
create extension if not exists pgtap;

begin;
select plan(40);

update auth.users set email_confirmed_at = now()
  where id in ('11111111-1111-4111-8111-111111111111', '55555555-5555-4555-8555-555555555555', '70000001-0000-4000-8000-000000000001');
insert into public.admin_role_assignments (user_id, role_id, scope_type, assigned_by)
select '11111111-1111-4111-8111-111111111111', r.id, 'platform', '55555555-5555-4555-8555-555555555555'
from public.admin_roles r where r.key = 'super_admin';

create function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  set local role authenticated;
end;
$$;
create function pg_temp.back() returns void language plpgsql as $$
begin
  reset role;
end;
$$;

select set_config('t.doc', $doc$
{"schema":1,
 "page":{"title":{"ar":"ع","en":""},"subtitle":{"ar":"ف","en":"s"},"tableTitle":{"ar":"ج","en":"t"},"faqTitle":{"ar":"س","en":"f"},
         "faq":[{"q":{"ar":"س١","en":""},"a":{"ar":"ج١","en":""}}],
         "cta":{"title":{"ar":"ا","en":""},"body":{"ar":"ب","en":""},"primary":{"ar":"ت","en":""},"secondary":{"ar":"ث","en":""}}},
 "plans":[{"key":"free","name":"Aladdin Free","status":"available","icon":"box","bullets":[{"ar":"ن","en":""}]},
          {"key":"plus","name":"Aladdin Plus","status":"coming_soon","icon":"layers","bullets":[]}],
 "groups":[{"key":"products","title":{"ar":"المنتجات","en":"Products"},"icon":"box","features":[
   {"key":"product_count","title":{"ar":"عدد","en":""},"type":"limit","values":{"free":{"included":true,"limit":10},"plus":{"included":true,"limit":null}}},
   {"key":"product_images","title":{"ar":"صور","en":""},"type":"check","values":{"free":{"included":false,"limit":null}}}]}]}
$doc$, true);

-- A. SHAPE
select is((select count(*)::int from public.plan_page_versions), 0, 'the migration publishes nothing');
select is(public.plans_published(), null, 'nothing is public before the first publish');
select is((select array_agg(p.key order by p.position) from public.subscription_plans p), array['free', 'plus', 'pro', 'ultra'], 'four plans are seeded as a draft');
select ok(not exists (
    select 1
      from unnest(array['anon', 'authenticated']) r(role)
     cross join unnest(array['public.subscription_plans', 'public.plan_feature_groups', 'public.plan_features', 'public.plan_feature_values',
                             'public.plan_page_drafts', 'public.plan_page_versions', 'public.plan_page_events']) t(name)
     where has_table_privilege(r.role, t.name, 'SELECT, INSERT, UPDATE, DELETE')), 'no client role touches the tables directly');
select is((select count(*)::int from pg_class where relrowsecurity and oid in (
    'public.subscription_plans'::regclass, 'public.plan_feature_groups'::regclass, 'public.plan_features'::regclass,
    'public.plan_feature_values'::regclass, 'public.plan_page_drafts'::regclass, 'public.plan_page_versions'::regclass,
    'public.plan_page_events'::regclass)), 7, 'RLS is on');
select ok(has_function_privilege('anon', 'public.plans_published()', 'EXECUTE'), 'the public read is open to anon');
select ok(not has_function_privilege('anon', 'public.admin_plans()', 'EXECUTE')
      and not has_function_privilege('anon', 'public.admin_plans_save_draft(jsonb,integer)', 'EXECUTE')
      and not has_function_privilege('anon', 'public.admin_plans_publish(integer,text)', 'EXECUTE')
      and not has_function_privilege('anon', 'public.admin_plans_restore(integer,integer,text)', 'EXECUTE')
      and not has_function_privilege('anon', 'public.admin_plans_unpublish(text)', 'EXECUTE'), 'anon can execute no admin function');
select ok(not has_function_privilege('authenticated', 'app.plans_apply(jsonb)', 'EXECUTE'), 'internal helpers are closed');
select is((select array_agg(r.key order by r.key) from public.admin_role_permissions rp join public.admin_roles r on r.id = rp.role_id
            where rp.permission_key = 'plans.view'), array['administrator', 'super_admin'], 'plans.view: Administrator and Super Admin');
select is((select array_agg(r.key order by r.key) from public.admin_role_permissions rp join public.admin_roles r on r.id = rp.role_id
            where rp.permission_key = 'plans.manage'), array['super_admin'], 'plans.manage: Super Admin only');

-- B. ACCESS
select pg_temp.act_as('70000001-0000-4000-8000-000000000001');
select throws_ok($$ select public.admin_plans() $$, '42501', null, 'a non-admin cannot read the draft');
select throws_ok($$ select public.admin_plans_save_draft(current_setting('t.doc')::jsonb, 0) $$, '42501', null, 'a non-admin cannot save');
select pg_temp.back();

select pg_temp.act_as('55555555-5555-4555-8555-555555555555');
select is(jsonb_array_length(public.admin_plans() -> 'draft' -> 'plans'), 4, 'an Administrator reads the draft');
select throws_ok($$ select public.admin_plans_save_draft(current_setting('t.doc')::jsonb, 0) $$, '42501', null, 'an Administrator cannot save');
select pg_temp.back();

-- C. DRAFT
select pg_temp.act_as('11111111-1111-4111-8111-111111111111');
select lives_ok($$ select public.admin_plans_publish(0, 'the seeded draft') $$, 'the seeded draft is publishable');
select throws_ok($$ select public.admin_plans_save_draft('{"schema":1}'::jsonb, 0) $$, '22023', 'invalid plans content', 'an incomplete document is refused');
select throws_ok($$ select public.admin_plans_save_draft(jsonb_set(current_setting('t.doc')::jsonb, '{plans,1,key}', '"free"'), 0) $$, '22023', 'invalid plans content', 'a duplicate plan key is refused');
select throws_ok($$ select public.admin_plans_save_draft(jsonb_set(current_setting('t.doc')::jsonb, '{plans,0,status}', '"x"'), 0) $$, '22023', 'invalid plans content', 'an unknown status is refused');
select throws_ok($$ select public.admin_plans_save_draft(jsonb_set(current_setting('t.doc')::jsonb, '{groups,0,features,0,values,free,limit}', '-1'), 0) $$, '22023', 'invalid plans content', 'a negative limit is refused');
select throws_ok($$ select public.admin_plans_save_draft(jsonb_set(current_setting('t.doc')::jsonb, '{groups,0,features,0,values,gold}', '{"included":true,"limit":null}'), 0) $$, '22023', 'invalid plans content', 'a value for an unknown plan is refused');
select is(public.admin_plans_save_draft(current_setting('t.doc')::jsonb, 0), 1, 'a draft is saved');
select throws_ok($$ select public.admin_plans_save_draft(current_setting('t.doc')::jsonb, 0) $$, '22023', 'stale draft', 'a second save over the same version is refused');
select is(public.admin_plans() -> 'draft', current_setting('t.doc')::jsonb, 'the draft reads back as saved');
select pg_temp.back();

select set_config('t.feature_id', (select f.id::text from public.plan_features f where f.key = 'product_count'), true);

-- D. PUBLISH
select pg_temp.act_as('11111111-1111-4111-8111-111111111111');
select throws_ok($$ select public.admin_plans_publish(1, ' ') $$, '22023', 'a reason of 3-500 characters is required', 'a reason is required');
select throws_ok($$ select public.admin_plans_publish(0, 'old screen') $$, '22023', 'stale draft', 'publishing an old draft is refused');
select is(public.admin_plans_publish(1, 'second publish'), 2, 'publish creates the next version');
select is(public.plans_published() -> 'content', current_setting('t.doc')::jsonb, 'the published document is public');
select is(public.admin_plans_save_draft(jsonb_set(current_setting('t.doc')::jsonb, '{plans}', jsonb_build_array(current_setting('t.doc')::jsonb -> 'plans' -> 0)) #- '{groups,0,features,0,values,plus}', 1), 2, 'a plan is deleted from the draft');
select is(jsonb_array_length(public.plans_published() -> 'content' -> 'plans'), 2, 'the published page keeps the deleted plan');
select pg_temp.back();

select is((select f.id::text from public.plan_features f where f.key = 'product_count'), current_setting('t.feature_id'), 'a kept feature keeps its id');

select pg_temp.act_as('11111111-1111-4111-8111-111111111111');
select is(public.admin_plans_restore(2, 2, 'bring it back'), 3, 'restore copies a version into the draft');
select is(public.admin_plans() -> 'draft', current_setting('t.doc')::jsonb, 'the deleted plan is back in the draft');
select throws_ok($$ select public.admin_plans_restore(9, 3, 'missing') $$, '22023', 'unknown version', 'an unknown version is refused');
select is(public.admin_plans_unpublish('take it down'), true, 'unpublish');
select is(public.admin_plans_unpublish('again'), false, 'unpublishing twice does nothing');
select is((select jsonb_agg(e ->> 'action') from jsonb_array_elements(public.admin_plans() -> 'events') e),
          '["unpublish","restore","publish","publish"]'::jsonb, 'every publish, restore and unpublish is recorded');
select pg_temp.back();

select throws_ok($$ update public.plan_page_versions set number = 9 $$, '23514', null, 'versions are append-only');

-- E. A hidden plan is published but never readable by the public
select pg_temp.act_as('11111111-1111-4111-8111-111111111111');
select lives_ok($$ select public.admin_plans_publish(public.admin_plans_save_draft(jsonb_set(current_setting('t.doc')::jsonb, '{plans,1,status}', '"hidden"'),
                     (public.admin_plans() ->> 'draft_version')::int), 'hide plus') $$, 'a plan is hidden and published');
select is(jsonb_path_query_array(public.plans_published(), '$.content.plans[*].key'), '["free"]'::jsonb, 'the public read leaves the hidden plan out');
select is(public.plans_published() #> '{content,groups,0,features,0,values}', '{"free":{"included":true,"limit":10}}'::jsonb, 'and its feature values');
select pg_temp.back();

select * from finish();
rollback;
