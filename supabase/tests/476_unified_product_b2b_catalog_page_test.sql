-- pgTAP: the B2B catalog screens read the unified product (20261210110001, ADR-0042).
--   A. PAGE    - b2b_catalog_page lists a visible product with its category and total; search and category filter;
--                hidden / pending products are absent.
--   B. DETAIL  - b2b_catalog_product_get returns the product, its attributes and SKUs; null for a hidden one; no price.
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
  'organization_id', :'orga', 'product_type_key', 'wallpaper', 'name_ar', 'ورق حائط كتالوج ب', 'name_en', 'Catalog page wallpaper',
  'slug', 'catalog-page-wallpaper', 'attributes', jsonb_build_object('material_wallpaper', 'vinyl'),
  'variants', jsonb_build_array(jsonb_build_object('sku', 'CP-1', 'selling_unit', 'roll',
    'attributes', jsonb_build_object('color', 'beige', 'roll_width', 53, 'roll_length', 1000))))) ->> 'id'), true);
reset role;
insert into public.marketplace_product_audiences (product_id, audience)
select current_setting('t.p')::uuid, code from public.product_audience_types;

set local role authenticated;
set local request.jwt.claims = :'c_buyer';
select is((public.b2b_catalog_page(:'orgb') ->> 'total')::int, 0, 'A1. a pending product is not in the catalog');
select is(public.b2b_catalog_product_get(:'orgb', current_setting('t.p')::uuid), null, 'B1. nor in the detail');
reset role;

update public.marketplace_products set review_status = 'approved' where id = current_setting('t.p')::uuid;
set local role authenticated;
set local request.jwt.claims = :'c_buyer';
select is((public.b2b_catalog_page(:'orgb') ->> 'total')::int, 1, 'A2. once approved it is listed');
select is(public.b2b_catalog_page(:'orgb', 'catalog page') -> 'items' -> 0 ->> 'name_en', 'Catalog page wallpaper', 'A3. search finds it');
select is((public.b2b_catalog_page(:'orgb', null, 'no_such_category') ->> 'total')::int, 0, 'A4. a different category filters it out');
select is(public.b2b_catalog_page(:'orgb') -> 'items' -> 0 ->> 'category_key' is not null, true, 'A5. it carries its Marketplace category');
select is(public.b2b_catalog_product_get(:'orgb', current_setting('t.p')::uuid) ->> 'name_en', 'Catalog page wallpaper', 'B2. the detail returns it');
select is(jsonb_array_length(public.b2b_catalog_product_get(:'orgb', current_setting('t.p')::uuid) -> 'variants'), 1, 'B3. with its sellable SKU');
select is((public.b2b_catalog_product_get(:'orgb', current_setting('t.p')::uuid) -> 'variants' -> 0) ? 'price_egp', false, 'B4. and no price');
select is((public.b2b_catalog_page(:'orgb', null, null, null, 24, 0, true) ->> 'total')::int, 0, 'C1. nothing saved yet: the shortlist page is empty');
select public.save_marketplace_product(:'orgb', current_setting('t.p')::uuid);
select is(public.b2b_catalog_page(:'orgb', null, null, null, 24, 0, true) -> 'items' -> 0 ->> 'name_en', 'Catalog page wallpaper', 'C2. a saved product is on the shortlist page');
select is((public.b2b_catalog_page(:'orgb', null, null, null, 24, 0, true) ->> 'total')::int, 1, 'C3. with the right total');
select is((public.showroom_home_metrics(:'orgb', '2000-01-01', '2100-01-01') ->> 'saved_products')::int, 1, 'C5. the Home saved figure counts it');
reset role;

update public.marketplace_products set b2b_visible = false where id = current_setting('t.p')::uuid;
set local role authenticated;
set local request.jwt.claims = :'c_buyer';
select is((public.b2b_catalog_page(:'orgb') ->> 'total')::int, 0, 'A6. hidden by the seller: gone from the page');
select is((public.b2b_catalog_page(:'orgb', null, null, null, 24, 0, true) ->> 'total')::int, 0, 'C4. and from the shortlist page');
select is(public.b2b_catalog_product_get(:'orgb', current_setting('t.p')::uuid), null, 'B5. and from the detail');
reset role;

select * from finish();
rollback;
