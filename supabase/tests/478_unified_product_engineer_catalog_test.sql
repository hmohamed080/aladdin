-- pgTAP: an engineer (no organization) browses and saves unified products (20261209240001, ADR-0042).
create extension if not exists pgtap;
begin;
select no_plan();
update auth.users set email_confirmed_at = now() where id in ('70000010-0000-4000-8000-000000000010','70000001-0000-4000-8000-000000000001');
update public.users set status = 'active', primary_account_type = null where id = '70000010-0000-4000-8000-000000000010';
insert into public.onboarding_progress(user_id, selected_track) values('70000010-0000-4000-8000-000000000010', 'professional')
on conflict(user_id) do update set selected_track = excluded.selected_track;
insert into public.individual_onboarding(user_id, prof_concrete_type) values('70000010-0000-4000-8000-000000000010', 'engineer')
on conflict(user_id) do update set prof_concrete_type = excluded.prof_concrete_type;
\set orgC '9c000000-cccc-4ccc-8ccc-000000000001'
\set hana '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}'
\set eng '{"sub":"70000010-0000-4000-8000-000000000010","role":"authenticated"}'

select set_config('app.marketplace_seller_write', 'on', true);
insert into public.marketplace_seller_accounts (organization_id, status, approved_at)
values (:'orgC', 'approved', now())
on conflict (organization_id) do update set status = 'approved', approved_at = now();
select set_config('app.marketplace_seller_write', 'off', true);

set local role authenticated;
set local request.jwt.claims = :'hana';
select set_config('t.p', (public.marketplace_seller_product_save(jsonb_build_object(
  'organization_id', :'orgC', 'product_type_key', 'wallpaper', 'name_ar', 'ورق حائط للمهندس', 'name_en', 'Engineer wallpaper',
  'slug', 'engineer-unified-wallpaper', 'attributes', jsonb_build_object('material_wallpaper', 'vinyl'),
  'variants', jsonb_build_array(jsonb_build_object('sku', 'ENG-1', 'selling_unit', 'roll',
    'attributes', jsonb_build_object('color', 'beige', 'roll_width', 53, 'roll_length', 1000))))) ->> 'id'), true);
reset role;
insert into public.marketplace_product_audiences (product_id, audience)
select current_setting('t.p')::uuid, code from public.product_audience_types;

set local role authenticated;
set local request.jwt.claims = :'eng';
select is((public.b2b_catalog_page(null) ->> 'total')::int, 0, 'A1. a pending product is not in the engineer catalog');
reset role;
update public.marketplace_products set review_status = 'approved' where id = current_setting('t.p')::uuid;
set local role authenticated;
set local request.jwt.claims = :'eng';
select is((public.b2b_catalog_page(null) ->> 'total')::int, 1, 'A2. once approved the engineer sees it');
select is(public.b2b_catalog_product_get(null, current_setting('t.p')::uuid) ->> 'name_en', 'Engineer wallpaper', 'A3. and its detail');
select lives_ok(format($f$select public.engineer_collection_change('save', null, null, 'product', %L)$f$, current_setting('t.p')), 'B1. the engineer saves it to the personal collection');
select ok(public.engineer_collections_read()::text like '%' || current_setting('t.p') || '%', 'B2. the collection lists it');
reset role;
update public.marketplace_products set b2b_visible = false where id = current_setting('t.p')::uuid;
set local role authenticated;
set local request.jwt.claims = :'eng';
select is((public.b2b_catalog_page(null) ->> 'total')::int, 0, 'C1. hidden by the seller: gone from the engineer catalog');
select throws_ok(format($f$select public.engineer_collection_change('save', null, null, 'product', %L)$f$, current_setting('t.p')), '42501', null, 'C2. and it can no longer be saved');
reset role;

select * from finish();
rollback;
