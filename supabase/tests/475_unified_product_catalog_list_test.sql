-- pgTAP: the My products list and lifecycle for the unified product (20261209200001, ADR-0042).
--
--   A. LIST      - one page with counts; tabs active / inactive / archived; search; another organization sees nothing.
--   B. ARCHIVE   - "delete" hides the product from B2B at once, restore brings it back as a draft; only catalog managers.
--   C. ANY ORG   - a product can belong to a business that is not a showroom (the Marketplace stays showroom-only).
create extension if not exists pgtap;
begin;
select no_plan();

update auth.users set email_confirmed_at = now() where email_confirmed_at is null;
\set hana '70000001-0000-4000-8000-000000000001'
\set buyer '71000005-0000-4000-8000-000000000005'
\set orga '9c000000-cccc-4ccc-8ccc-000000000001'
\set orgb '91000005-1111-4111-8111-000000000005'
\set c_hana '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}'
\set c_buyer '{"sub":"71000005-0000-4000-8000-000000000005","role":"authenticated"}'

set local role authenticated;
set local request.jwt.claims = :'c_hana';
select set_config('t.p', (public.marketplace_seller_product_save(jsonb_build_object(
  'organization_id', :'orga', 'product_type_key', 'wallpaper', 'name_ar', 'ورق حائط قائمة', 'name_en', 'List wallpaper',
  'slug', 'catalog-list-wallpaper', 'attributes', jsonb_build_object('material_wallpaper', 'vinyl'),
  'variants', jsonb_build_array(jsonb_build_object('sku', 'CL-1', 'selling_unit', 'roll',
    'attributes', jsonb_build_object('color', 'beige', 'roll_width', 53, 'roll_length', 1000))))) ->> 'id'), true);
reset role;

-- A
set local role authenticated;
set local request.jwt.claims = :'c_hana';
select is((public.marketplace_seller_catalog_page(:'orga') -> 'counts' ->> 'total')::int, 1, 'A1. the page counts the shelf');
select is((public.marketplace_seller_catalog_page(:'orga', null, null, 'inactive') ->> 'total')::int, 1, 'A2. a product waiting for review is inactive');
select is((public.marketplace_seller_catalog_page(:'orga', null, null, 'active') ->> 'total')::int, 0, 'A3. and not active');
select is((public.marketplace_seller_catalog_page(:'orga', 'list wall') -> 'items' -> 0 ->> 'name_en'), 'List wallpaper', 'A4. search finds it by name');
reset role;
update public.marketplace_products set review_status = 'approved' where id = current_setting('t.p')::uuid;
set local role authenticated;
set local request.jwt.claims = :'c_hana';
select is((public.marketplace_seller_catalog_page(:'orga', null, null, 'active') ->> 'total')::int, 1, 'A5. approved and shown: active');
select public.marketplace_seller_b2b_visibility_set(current_setting('t.p')::uuid, false);
select is((public.marketplace_seller_catalog_page(:'orga', null, null, 'inactive') ->> 'total')::int, 1, 'A6. hidden by the seller: inactive');
select public.marketplace_seller_b2b_visibility_set(current_setting('t.p')::uuid, true);
set local request.jwt.claims = :'c_buyer';
select throws_ok($$select public.marketplace_seller_catalog_page('9c000000-cccc-4ccc-8ccc-000000000001')$$, '42501', null, 'A7. another organization cannot read the list');
reset role;

-- B
set local role authenticated;
set local request.jwt.claims = :'c_buyer';
select throws_ok($$select public.marketplace_seller_product_archive_set(current_setting('t.p')::uuid, true)$$, '42501', null, 'B1. a buyer cannot archive');
set local request.jwt.claims = :'c_hana';
select is(public.marketplace_seller_product_archive_set(current_setting('t.p')::uuid, true) ->> 'visible_to_b2b', 'false', 'B2. archiving hides it from B2B');
select is((public.marketplace_seller_catalog_page(:'orga', null, null, 'archived') ->> 'total')::int, 1, 'B3. and it sits in the archived tab');
select is(public.marketplace_seller_product_archive_set(current_setting('t.p')::uuid, false) ->> 'status', 'draft', 'B4. restoring brings it back as a draft');
reset role;
select is((select count(*)::int from public.marketplace_product_status_events where product_id = current_setting('t.p')::uuid and action = 'archived'), 1,
  'B5. the archive is recorded');

-- C
select lives_ok($$insert into public.marketplace_products (seller_organization_id, product_type_id, slug, name_ar, name_en)
  select o.id, (select id from public.marketplace_product_types limit 1), 'any-org-product', 'منتج', 'Any org product'
    from public.organizations o where o.org_type::text <> 'showroom_dealer' and o.deleted_at is null limit 1$$,
  'C1. a product can belong to a business that is not a showroom');

select * from finish();
rollback;
