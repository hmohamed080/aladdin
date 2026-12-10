-- pgTAP: one product form for every business (20261210090001, ADR-0042).
--
--   A. WRITES   - a business with NO Marketplace seller account can save a unified product, without a price.
--   B. PRICE    - the Marketplace still needs a price: publication is blocked, and a published product keeps its price.
--   C. AUDIENCE - the audience is stored on the product, set by catalog managers only, and B2B buyers outside it see nothing.
create extension if not exists pgtap;
begin;
select no_plan();

update auth.users set email_confirmed_at = now() where email_confirmed_at is null;
\set hana '70000001-0000-4000-8000-000000000001'
\set buyer '71000005-0000-4000-8000-000000000005'
\set orga '9c000000-cccc-4ccc-8ccc-000000000001'
\set c_hana '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}'
\set c_buyer '{"sub":"71000005-0000-4000-8000-000000000005","role":"authenticated"}'

-- deliberately NO marketplace_seller_accounts row for the organization
delete from public.marketplace_seller_accounts where organization_id = :'orga';

set local role authenticated;
set local request.jwt.claims = :'c_hana';
select set_config('t.p', (public.marketplace_seller_product_save(jsonb_build_object(
  'organization_id', :'orga', 'product_type_key', 'wallpaper', 'name_ar', 'ورق حائط كتالوج', 'name_en', 'Catalog wallpaper',
  'slug', 'catalog-writes-wallpaper', 'attributes', jsonb_build_object('material_wallpaper', 'vinyl'),
  'variants', jsonb_build_array(jsonb_build_object('sku', 'CW-1', 'selling_unit', 'roll',
    'attributes', jsonb_build_object('color', 'beige', 'roll_width', 53, 'roll_length', 1000))))) ->> 'id'), true);
reset role;

-- A
select isnt(nullif(current_setting('t.p'), ''), null, 'A1. a business with no Marketplace seller account saved a product');
select is((select price_egp from public.marketplace_product_variants where product_id = current_setting('t.p')::uuid), null,
  'A2. and the variant has no price');

-- B
select ok('invalid_variant_price' = any (app.marketplace_publication_blockers(current_setting('t.p')::uuid)),
  'B1. the Marketplace still refuses an unpriced variant');
-- a published fixture without going through the Marketplace publication gate (the price trigger stays enabled)
set local session_replication_role = replica;
update public.marketplace_products set status = 'published', published_at = now() where id = current_setting('t.p')::uuid;
set local session_replication_role = origin;
select throws_ok($$update public.marketplace_product_variants set price_egp = null where product_id = current_setting('t.p')::uuid$$,
  '22023', null, 'B2. a published product cannot lose its price');
set local session_replication_role = replica;
update public.marketplace_products set status = 'draft' where id = current_setting('t.p')::uuid;
set local session_replication_role = origin;
select lives_ok($$update public.marketplace_product_variants set price_egp = 120 where product_id = current_setting('t.p')::uuid$$,
  'B3. a price can be set');

-- C
set local role authenticated;
set local request.jwt.claims = :'c_hana';
select lives_ok($$select public.marketplace_seller_product_audiences_set(current_setting('t.p')::uuid, array['contractor'])$$,
  'C1. a catalog manager sets the audience');
reset role;
select is((select array_agg(audience) from public.marketplace_product_audiences where product_id = current_setting('t.p')::uuid),
  array['contractor'], 'C2. it is stored on the unified product');

set local role authenticated;
set local request.jwt.claims = :'c_buyer';
select throws_ok($$select public.marketplace_seller_product_audiences_set(current_setting('t.p')::uuid, array['engineer'])$$,
  '42501', null, 'C3. a buyer cannot set it');
select throws_ok($$select public.marketplace_seller_product_audiences_set(current_setting('t.p')::uuid, array['nonsense'])$$,
  null, null, 'C4. an unknown audience is refused');
reset role;

update public.marketplace_products set review_status = 'approved' where id = current_setting('t.p')::uuid;
select set_config('request.jwt.claims', :'c_buyer', true);
select is(app.marketplace_product_b2b_visible_to_viewer(current_setting('t.p')::uuid, null),
  (select 'contractor' = any (app.marketplace_viewer_audiences())), 'C5. a buyer sees it only if they are in its audience');
select set_config('request.jwt.claims', :'c_hana', true);
select is(app.marketplace_product_b2b_visible_to_viewer(current_setting('t.p')::uuid, null), true, 'C6. its own team always sees it');

select * from finish();
rollback;
