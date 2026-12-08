-- pgTAP: delivery areas per product type (20261209110001, ADR-0040).
--
--   A. SHAPE   - the table has no client write grant; the RPCs are for signed-in callers; the helpers are internal.
--   B. AUTHZ   - a sales-only member (no catalogue authority) and an outsider cannot change the exceptions.
--   C. SAVE    - unknown type, a place the showroom does not cover, duplicates; empty clears.
--   D. RULE    - a narrowed type is delivered only there; the whole-governorate row covers its areas; other types and
--                showrooms are untouched; the product page, the catalog and the cart agree.
-- (The checkout quote patch is the same rule on the buyer's saved address; it is exercised through the guarded patch
--  and the browser, not here.)
create extension if not exists pgtap;
begin;
select no_plan();

update auth.users set email_confirmed_at = now() where email_confirmed_at is null;
\set hana '70000001-0000-4000-8000-000000000001'
\set sara '70000002-0000-4000-8000-000000000002'
\set pro '70000009-0000-4000-8000-000000000009'
\set org '9c000000-cccc-4ccc-8ccc-000000000001'
\set c_hana '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}'
\set c_sara '{"sub":"70000002-0000-4000-8000-000000000002","role":"authenticated"}'
\set c_pro '{"sub":"70000009-0000-4000-8000-000000000009","role":"authenticated"}'

select set_config('app.marketplace_seller_write', 'on', true);
insert into public.marketplace_seller_accounts (organization_id, status, approved_at)
values (:'org', 'approved', now()) on conflict (organization_id) do update set status = 'approved', approved_at = now();
select set_config('app.marketplace_seller_write', 'off', true);

set local role authenticated;
set local request.jwt.claims = :'c_hana';
select set_config('t.p', (public.marketplace_seller_product_save(jsonb_build_object(
  'organization_id', :'org', 'product_type_key', 'wallpaper', 'name_ar', 'ورق حائط نوع', 'name_en', 'Type areas wallpaper',
  'slug', 'type-areas-wallpaper', 'attributes', jsonb_build_object('material_wallpaper', 'vinyl'),
  'variants', jsonb_build_array(jsonb_build_object('sku', 'TYPE-A-1', 'selling_unit', 'roll', 'price_egp', 450,
    'attributes', jsonb_build_object('color', 'beige', 'roll_width', 53, 'roll_length', 1000))))) ->> 'id'), true);
select set_config('t.loc', public.marketplace_seller_default_location(:'org')::uuid::text, true);
select public.marketplace_seller_stock_adjust((select id from public.marketplace_product_variants where sku = 'TYPE-A-1'),
  current_setting('t.loc')::uuid, 50, 'type-areas-stock-0001');
select public.marketplace_seller_delivery_areas_save(:'org', jsonb_build_array(
  jsonb_build_object('governorate_key', 'cairo'), jsonb_build_object('governorate_key', 'giza')));
select public.marketplace_seller_delivery_prices_save(:'org', jsonb_build_array(
  jsonb_build_object('governorate_key', 'cairo', 'fee_egp', 80), jsonb_build_object('governorate_key', 'giza', 'fee_egp', 120)));
reset role;
set local session_replication_role = replica;
update public.marketplace_products set status = 'published', published_at = now() where id = current_setting('t.p')::uuid;
set local session_replication_role = origin;
select set_config('t.tiles', (select id::text from public.marketplace_product_types where key = 'sheeboard'), true);
select set_config('t.wall', (select id::text from public.marketplace_product_types where key = 'wallpaper'), true);

-- ===========================================================================
-- A. Shape
-- ===========================================================================
select ok(not has_table_privilege('authenticated', 'public.marketplace_delivery_type_areas', 'INSERT')
  and not has_table_privilege('authenticated', 'public.marketplace_delivery_type_areas', 'DELETE')
  and not has_table_privilege('anon', 'public.marketplace_delivery_type_areas', 'SELECT')
  and has_table_privilege('authenticated', 'public.marketplace_delivery_type_areas', 'SELECT'),
  'A1. the exceptions are readable by members only through RLS and writable by nobody directly');
select ok(has_function_privilege('authenticated', 'public.marketplace_seller_delivery_type_areas_save(uuid,text,jsonb)', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.marketplace_seller_delivery_type_areas_get(uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.marketplace_seller_delivery_type_areas_save(uuid,text,jsonb)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.marketplace_seller_delivery_type_areas_get(uuid)', 'EXECUTE'),
  'A2. the RPCs are for signed-in callers only');
select ok(not has_function_privilege('authenticated', 'app.marketplace_type_delivers(uuid,uuid,text,text)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'app.marketplace_delivery_terms_for_type(uuid,uuid,text,text)', 'EXECUTE'),
  'A3. the coverage helpers are internal');

-- ===========================================================================
-- B. Authorization
-- ===========================================================================
set local role authenticated;
set local request.jwt.claims = :'c_sara';
select throws_ok(format($q$select public.marketplace_seller_delivery_type_areas_save(%L, 'wallpaper', '[{"governorate_key":"cairo"}]'::jsonb)$q$, :'org'),
  null, null, 'B1. a member without catalogue authority cannot change the exceptions');
set local request.jwt.claims = :'c_pro';
select throws_ok(format($q$select public.marketplace_seller_delivery_type_areas_save(%L, 'wallpaper', '[{"governorate_key":"cairo"}]'::jsonb)$q$, :'org'),
  null, null, 'B2. an outsider cannot');
select throws_ok(format($q$select public.marketplace_seller_delivery_type_areas_get(%L)$q$, :'org'), null, null, 'B3. nor read them');

-- ===========================================================================
-- C. Save
-- ===========================================================================
set local request.jwt.claims = :'c_hana';
select throws_ok(format($q$select public.marketplace_seller_delivery_type_areas_save(%L, 'no_such_type', '[{"governorate_key":"cairo"}]'::jsonb)$q$, :'org'),
  '22023', 'mp:product_type_invalid', 'C1. an unknown product type is refused');
select throws_ok(format($q$select public.marketplace_seller_delivery_type_areas_save(%L, 'wallpaper', '[{"governorate_key":"alexandria"}]'::jsonb)$q$, :'org'),
  '22023', 'mp:delivery_area_unknown:alexandria/', 'C2. a place the showroom does not cover is refused');
select throws_ok(format($q$select public.marketplace_seller_delivery_type_areas_save(%L, 'wallpaper', '[{"governorate_key":"cairo"},{"governorate_key":"cairo"}]'::jsonb)$q$, :'org'),
  '23505', 'mp:delivery_duplicate:cairo/', 'C3. the same place twice is refused');
select throws_ok(format($q$select public.marketplace_seller_delivery_type_areas_save(%L, 'wallpaper', '{"a":1}'::jsonb)$q$, :'org'),
  '22023', 'mp:delivery_invalid', 'C4. the list must be an array');

-- ===========================================================================
-- D. The rule
-- ===========================================================================
select is(public.marketplace_public_delivery('type-areas-wallpaper', 'giza') ->> 'status', 'available',
  'D1. with no exception the type follows the showroom places');
select lives_ok(format($q$select public.marketplace_seller_delivery_type_areas_save(%L, 'wallpaper', '[{"governorate_key":"cairo"}]'::jsonb)$q$, :'org'),
  'D2. the showroom narrows wallpaper to Cairo');
select is((select jsonb_array_length(public.marketplace_seller_delivery_type_areas_get(:'org') -> 'types')), 1, 'D3. it reads back as one exception');
reset role;
select is(public.marketplace_public_delivery('type-areas-wallpaper', 'giza') ->> 'status', 'not_available',
  'D4. the product page says wallpaper is not delivered to Giza');
select is(public.marketplace_public_delivery('type-areas-wallpaper', 'cairo') ->> 'status', 'available',
  'D5. ...but is delivered to Cairo');
select is(public.marketplace_public_delivery('type-areas-wallpaper') ->> 'status', 'needs_area',
  'D6. with no place chosen the product page asks for one, as before');
select ok(not (public.marketplace_public_delivery('type-areas-wallpaper', 'giza') ? 'fee_egp'), 'D7. a blocked place shows no fee');
select ok(app.marketplace_type_delivers(:'org', current_setting('t.tiles')::uuid, 'giza', null),
  'D8. a type with no exception is untouched (sheeboard still goes to Giza)');
select ok(not app.marketplace_type_delivers(:'org', current_setting('t.wall')::uuid, 'giza', null)
  and app.marketplace_type_delivers(:'org', current_setting('t.wall')::uuid, 'cairo', 'new-cairo'),
  'D9. a whole-governorate row covers every area inside it');
select ok(public.marketplace_public_cart(jsonb_build_array(jsonb_build_object('slug', 'type-areas-wallpaper', 'sku', 'TYPE-A-1')), 'giza', null)
    -> 'sellers' -> 0 -> 'delivery' ->> 'status' = 'not_available'
  and public.marketplace_public_cart(jsonb_build_array(jsonb_build_object('slug', 'type-areas-wallpaper', 'sku', 'TYPE-A-1')), 'cairo', null)
    -> 'sellers' -> 0 -> 'delivery' ->> 'status' = 'available',
  'D10. the cart reports the showroom as not delivering to Giza, and delivering to Cairo');

-- area level
set local role authenticated;
set local request.jwt.claims = :'c_hana';
select lives_ok(format($q$select public.marketplace_seller_delivery_type_areas_save(%L, 'wallpaper', '[{"governorate_key":"cairo","area_key":"new-cairo"}]'::jsonb)$q$, :'org'),
  'D11. a type can be narrowed to one area inside a covered governorate');
reset role;
select ok(app.marketplace_type_delivers(:'org', current_setting('t.wall')::uuid, 'cairo', 'new-cairo')
  and not app.marketplace_type_delivers(:'org', current_setting('t.wall')::uuid, 'cairo', 'maadi')
  and not app.marketplace_type_delivers(:'org', current_setting('t.wall')::uuid, 'giza', null),
  'D12. the area row covers that area only');

-- clearing
set local role authenticated;
set local request.jwt.claims = :'c_hana';
select lives_ok(format($q$select public.marketplace_seller_delivery_type_areas_save(%L, 'wallpaper', null)$q$, :'org'),
  'D13. clearing the exception');
reset role;
select is(public.marketplace_public_delivery('type-areas-wallpaper', 'giza') ->> 'status', 'available',
  'D14. ...puts the type back on all the showroom places');
select is((select count(*)::int from public.marketplace_delivery_type_areas), 0, 'D15. and leaves no rows behind');

-- ===========================================================================
-- E. Direct reads (the two RLS policies)
-- ===========================================================================
\set staff '55555555-5555-4555-8555-555555555555'
\set c_staff '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated"}'
\set s_staff 'ea000000-0000-4000-8000-000000000005'
insert into auth.sessions(id, user_id, created_at, aal) values (:'s_staff', :'staff', now(), 'aal1');
insert into public.marketplace_delivery_type_areas (seller_organization_id, product_type_id, governorate_key)
values (:'org', current_setting('t.wall')::uuid, 'cairo');
insert into public.marketplace_delivery_type_areas (seller_organization_id, product_type_id, governorate_key)
select o.id, current_setting('t.wall')::uuid, 'giza' from public.organizations o where o.id <> :'org' limit 1;

set local role authenticated;
set local request.jwt.claims = :'c_hana';
select is((select count(*)::int from public.marketplace_delivery_type_areas), 1, 'E1. the owner reads only the rows of their own showroom');
set local request.jwt.claims = :'c_sara';
select is((select count(*)::int from public.marketplace_delivery_type_areas where seller_organization_id = :'org'), 1, 'E2. a member of the showroom reads its rows');
set local request.jwt.claims = :'c_pro';
select is((select count(*)::int from public.marketplace_delivery_type_areas where seller_organization_id = :'org'), 0, 'E3. an unrelated member sees none of them');
set local request.jwt.claims = :'c_staff';
select ok((select count(*)::int from public.marketplace_delivery_type_areas where seller_organization_id = :'org') = 1, 'E4. staff read them');
select throws_ok(format($q$insert into public.marketplace_delivery_type_areas (seller_organization_id, product_type_id, governorate_key) values (%L, %L, 'cairo')$q$, :'org', current_setting('t.wall')),
  '42501', null, 'E5. nobody writes the table directly');
reset role;
set local role anon;
select throws_ok($q$select count(*) from public.marketplace_delivery_type_areas$q$, '42501', null, 'E6. anonymous callers have no access');
reset role;

select * from finish();
rollback;
