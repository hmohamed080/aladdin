-- pgTAP: unified product foundation (20261209150001 stock channels, 20261209160001 review + B2B visibility, ADR-0042).
--
--   A. SHAPE     - the new functions are for signed-in callers only; the helper is internal.
--   B. CHANNELS  - a warehouse says b2b / b2c / both; the Marketplace counts only b2c / both; the list makes a
--                  location for each active branch; an outsider cannot manage them; a location with stock stays on.
--   C. REVIEW    - a new product is pending and invisible to B2B; the existing product review records the outcome; an approval makes it
--                  visible, the seller can hide and show it, archived and rejected products are never visible.
create extension if not exists pgtap;
begin;
select no_plan();

update auth.users set email_confirmed_at = now() where email_confirmed_at is null;
\set hana '70000001-0000-4000-8000-000000000001'
\set sara '70000002-0000-4000-8000-000000000002'
\set staff '55555555-5555-4555-8555-555555555555'
\set org '9c000000-cccc-4ccc-8ccc-000000000001'
\set c_hana '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}'
\set c_sara '{"sub":"70000002-0000-4000-8000-000000000002","role":"authenticated"}'
\set c_staff '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated"}'

select set_config('app.marketplace_seller_write', 'on', true);
insert into public.marketplace_seller_accounts (organization_id, status, approved_at)
values (:'org', 'approved', now()) on conflict (organization_id) do update set status = 'approved', approved_at = now();
select set_config('app.marketplace_seller_write', 'off', true);

set local role authenticated;
set local request.jwt.claims = :'c_hana';
select set_config('t.p', (public.marketplace_seller_product_save(jsonb_build_object(
  'organization_id', :'org', 'product_type_key', 'wallpaper', 'name_ar', 'ورق حائط موحد', 'name_en', 'Unified wallpaper',
  'slug', 'unified-wallpaper', 'attributes', jsonb_build_object('material_wallpaper', 'vinyl'),
  'variants', jsonb_build_array(jsonb_build_object('sku', 'UNI-A-1', 'selling_unit', 'roll', 'price_egp', 450,
    'attributes', jsonb_build_object('color', 'beige', 'roll_width', 53, 'roll_length', 1000))))) ->> 'id'), true);
select set_config('t.loc', public.marketplace_seller_default_location(:'org')::uuid::text, true);
select public.marketplace_seller_stock_adjust((select id from public.marketplace_product_variants where sku = 'UNI-A-1'),
  current_setting('t.loc')::uuid, 20, 'unified-stock-0001');
reset role;
select set_config('t.v', (select id::text from public.marketplace_product_variants where sku = 'UNI-A-1'), true);

-- ===========================================================================
-- A. Shape
-- ===========================================================================
select ok(has_function_privilege('authenticated', 'public.marketplace_seller_locations_list(uuid)', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.marketplace_seller_location_save(uuid,uuid,text,text,text,text,boolean)', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.marketplace_seller_b2b_visibility_set(uuid,boolean)', 'EXECUTE'),
  'A1. signed-in callers may run the new functions');
select ok(not has_function_privilege('anon', 'public.marketplace_seller_locations_list(uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.marketplace_seller_location_save(uuid,uuid,text,text,text,text,boolean)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.marketplace_seller_b2b_visibility_set(uuid,boolean)', 'EXECUTE'),
  'A2. anon may run none of them');
select ok(not has_function_privilege('authenticated', 'app.marketplace_product_b2b_visible(uuid)', 'EXECUTE')
  and not has_function_privilege('service_role', 'app.marketplace_product_b2b_visible(uuid)', 'EXECUTE'),
  'A3. the visibility helper is internal');

-- ===========================================================================
-- B. Channels
-- ===========================================================================
select is((select channel_use from public.marketplace_stock_locations where id = current_setting('t.loc')::uuid), 'both',
  'B1. the existing location is for both channels');
select is(app.marketplace_variant_available(current_setting('t.v')::uuid), 20, 'B2. a both-channel location counts for the Marketplace');

set local role authenticated;
set local request.jwt.claims = :'c_hana';
select set_config('t.b2b', public.marketplace_seller_location_save(:'org', null, 'مخزن الجملة', 'Wholesale', 'warehouse', 'b2b', true) ->> 'id', true);
select is((select channel_use from public.marketplace_stock_locations where id = current_setting('t.b2b')::uuid), 'b2b', 'B3. a warehouse can be made for B2B only');
select public.marketplace_seller_stock_adjust(current_setting('t.v')::uuid, current_setting('t.b2b')::uuid, 70, 'unified-stock-0002');
reset role;
select is(app.marketplace_variant_available(current_setting('t.v')::uuid), 20, 'B4. B2B-only stock never counts for the Marketplace');

set local role authenticated;
set local request.jwt.claims = :'c_hana';
select public.marketplace_seller_location_save(:'org', current_setting('t.b2b')::uuid, 'مخزن الجملة', 'Wholesale', 'warehouse', 'both', true);
reset role;
select is(app.marketplace_variant_available(current_setting('t.v')::uuid), 90, 'B5. once the warehouse serves both, its stock counts');

set local role authenticated;
set local request.jwt.claims = :'c_hana';
select throws_ok($$select public.marketplace_seller_location_save('9c000000-cccc-4ccc-8ccc-000000000001', null, 'x', 'x', 'warehouse', 'nope', true)$$,
  '22023', 'mp:location_invalid', 'B6. an unknown channel is refused');
select throws_ok(format($$select public.marketplace_seller_location_save(%L, %L, 'مخزن', 'Stock', 'warehouse', 'both', false)$$, :'org', current_setting('t.b2b')),
  '23514', 'mp:location_has_stock', 'B7. a location holding stock cannot be switched off');
select ok(jsonb_array_length(public.marketplace_seller_locations_list(:'org')) >= 2, 'B8. the list shows the warehouses');
select ok(exists (select 1 from jsonb_array_elements(public.marketplace_seller_locations_list(:'org')) l where l ->> 'id' = current_setting('t.b2b')),
  'B9. the new warehouse is listed');
reset role;
select ok(not exists (select 1 from public.branches b where b.organization_id = :'org' and b.is_active and b.deleted_at is null
                      and not exists (select 1 from public.marketplace_stock_locations l where l.branch_id = b.id)),
  'B10. every active branch has a location');

set local role authenticated;
set local request.jwt.claims = :'c_sara';
select throws_ok(format($$select public.marketplace_seller_location_save(%L, null, 'x', 'x', 'warehouse', 'both', true)$$, :'org'),
  '42501', 'mp:not_permitted', 'B11. a member without catalogue authority cannot add a warehouse');
select throws_ok(format($$select public.marketplace_seller_locations_list(%L)$$, :'org'),
  '42501', 'mp:not_permitted', 'B12. nor list them');
reset role;

-- ===========================================================================
-- C. Review and B2B visibility
-- ===========================================================================
select is((select review_status from public.marketplace_products where id = current_setting('t.p')::uuid), 'pending', 'C1. a new product is pending');
select ok(not app.marketplace_product_b2b_visible(current_setting('t.p')::uuid), 'C2. a pending product is not visible to B2B');

-- the existing product review records its outcome (its behaviour with real images is covered by 163)
select ok(pg_get_functiondef('public.admin_marketplace_product_review_approve(uuid)'::regprocedure) like '%review_status = ''approved''%',
  'C3. approving through the existing review records the outcome');
select ok(pg_get_functiondef('public.admin_marketplace_product_review_reject(uuid,uuid[],text,uuid,text,text)'::regprocedure) like '%review_status = ''rejected''%',
  'C4. rejecting through the existing review records the outcome');
select ok(not app.marketplace_product_b2b_visible(current_setting('t.p')::uuid), 'C5. a pending product is still not visible');
update public.marketplace_products set review_status = 'rejected' where id = current_setting('t.p')::uuid;
select ok(not app.marketplace_product_b2b_visible(current_setting('t.p')::uuid), 'C6. a rejected product is not visible');
update public.marketplace_products set review_status = 'approved' where id = current_setting('t.p')::uuid;
select ok(app.marketplace_product_b2b_visible(current_setting('t.p')::uuid), 'C7. an approved product is visible to B2B at once');

set local role authenticated;
set local request.jwt.claims = :'c_hana';
select is(public.marketplace_seller_b2b_visibility_set(current_setting('t.p')::uuid, false) ->> 'visible_to_b2b', 'false', 'C10. the seller hides it');
select is(public.marketplace_seller_b2b_visibility_set(current_setting('t.p')::uuid, true) ->> 'visible_to_b2b', 'true', 'C11. and shows it again');
reset role;

set local role authenticated;
set local request.jwt.claims = :'c_sara';
select throws_ok(format($$select public.marketplace_seller_b2b_visibility_set(%L, false)$$, current_setting('t.p')),
  '42501', 'mp:not_permitted', 'C12. a member without catalogue authority cannot hide it');
reset role;

set local session_replication_role = replica;
update public.marketplace_products set status = 'archived' where id = current_setting('t.p')::uuid;
set local session_replication_role = origin;
select ok(not app.marketplace_product_b2b_visible(current_setting('t.p')::uuid), 'C13. an archived product is never visible');

select * from finish();
rollback;
