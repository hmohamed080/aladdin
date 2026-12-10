-- pgTAP: package offers can contain unified products (20261210130001, ADR-0042).
--   A. SAVE    - an offer item may name a unified product of the owner; a stranger's id is refused.
--   B. VIEWS   - the owner views count the item and flag it invalid when the product stops being visible.
--   C. LIVE    - a published offer with unified products reaches a buyer (detail and page search), with its photo-less item json;
--                hiding the product takes the offer off the feed.
create extension if not exists pgtap;
begin;
update public.organizations set status = 'active', is_verified = true
 where id in ('9d000000-dddd-4ddd-8ddd-000000000002', '9e000000-eeee-4eee-8eee-000000000003');
select no_plan();

update auth.users set email_confirmed_at = now() where email_confirmed_at is null;
\set orgC '9c000000-cccc-4ccc-8ccc-000000000001'
\set orgI '9e000000-eeee-4eee-8eee-000000000003'
\set hana '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}'
\set nile '{"sub":"70000004-0000-4000-8000-000000000004","role":"authenticated"}'

select set_config('app.marketplace_seller_write', 'on', true);
insert into public.marketplace_seller_accounts (organization_id, status, approved_at)
values (:'orgC', 'approved', now())
on conflict (organization_id) do update set status = 'approved', approved_at = now();
select set_config('app.marketplace_seller_write', 'off', true);

set local role authenticated;
set local request.jwt.claims = :'hana';
select set_config('t.p', (public.marketplace_seller_product_save(jsonb_build_object(
  'organization_id', :'orgC', 'product_type_key', 'wallpaper', 'name_ar', 'ورق حائط للعرض', 'name_en', 'Offer wallpaper',
  'slug', 'offer-unified-wallpaper', 'attributes', jsonb_build_object('material_wallpaper', 'vinyl'),
  'variants', jsonb_build_array(jsonb_build_object('sku', 'OFR-1', 'selling_unit', 'roll', 'price_egp', 450,
    'attributes', jsonb_build_object('color', 'beige', 'roll_width', 53, 'roll_length', 1000))))) ->> 'id'), true);
reset role;
update public.marketplace_products set review_status = 'approved' where id = current_setting('t.p')::uuid;

-- A. save
set local role authenticated;
set local request.jwt.claims = :'hana';
select throws_ok(format($f$select public.own_offer_save(%L, null, null, 'Bad', null, 100, null, now() - interval '1 day', now() + interval '1 day', %L::jsonb, array['importer'])$f$,
  :'orgC', '[{"product_id":"00000000-0000-4000-8000-0000000000aa","quantity":1}]'), '22023', null, 'A1. a product that is not the owner''s is refused');
select lives_ok(format($f$select public.own_offer_save(%L, null, null, 'Unified package', 'one unified product', 900, 1200, now() - interval '1 day', now() + interval '1 day', %L::jsonb, array['importer'])$f$,
  :'orgC', '[{"product_id":"' || current_setting('t.p') || '","quantity":2}]'), 'A2. an offer can include a unified product');
select set_config('t.o', (select id::text from public.own_product_offers where title = 'Unified package'), true);
select set_config('t.v', (select version::text from public.own_product_offers where title = 'Unified package'), true);

-- B. views
select is((select item_count from public.own_product_offers where id = current_setting('t.o')::uuid), 1, 'B1. the owner view counts the item');
select is((select invalid_item_count from public.own_product_offers where id = current_setting('t.o')::uuid), 0, 'B2. a visible unified product is a valid item');
select is((select phase from public.own_product_offer_links where product_id = current_setting('t.p')::uuid limit 1), 'draft', 'B3. the product knows its offer (My products chip)');

-- C. live
select lives_ok(format($f$select public.own_offer_set_status(%L, 'publish', %s)$f$, current_setting('t.o'), current_setting('t.v')), 'C1. the offer publishes');
reset role;
set local role authenticated;
set local request.jwt.claims = :'nile';
select is(public.offer_detail(current_setting('t.o')::uuid, :'orgI') -> 'items' -> 0 ->> 'name', 'ورق حائط للعرض', 'C2. a buyer reads the offer with its unified item');
select is((public.offers_feed_page(:'orgI', 10, 0, 'Offer wallpaper') ->> 'total')::int, 1, 'C3. the page search finds it by the product name');
select is(public.offer_detail(current_setting('t.o')::uuid, :'orgI') -> 'items' -> 0 ->> 'name_en', 'Offer wallpaper', 'C3b. the item carries its English name too');
select is((public.offers_feed_page(:'orgI', 10, 0, null,
  (select c.key from public.marketplace_categories c join public.marketplace_product_types t on t.category_id = c.id where t.key = 'wallpaper')) ->> 'total')::int,
  1, 'C3c. the category filter matches a Marketplace category');
select is((public.offers_feed_page(:'orgI', 10, 0, null, 'no_such_category') ->> 'total')::int, 0, 'C3d. and another category filters it out');
reset role;
update public.marketplace_products set b2b_visible = false where id = current_setting('t.p')::uuid;
set local role authenticated;
set local request.jwt.claims = :'nile';
select is(public.offer_detail(current_setting('t.o')::uuid, :'orgI'), null, 'C4. hiding the product takes the offer off the feed');
reset role;
set local role authenticated;
set local request.jwt.claims = :'hana';
select is((select invalid_item_count from public.own_product_offers where id = current_setting('t.o')::uuid), 1, 'C5. and the owner sees the item flagged');

select * from finish();
rollback;
