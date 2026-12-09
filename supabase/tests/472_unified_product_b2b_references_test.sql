-- pgTAP: the B2B side reads the unified product (20261209170001, ADR-0042).
--
--   A. SHAPE     - signed-in callers only.
--   B. READER    - b2b_catalog_products lists approved, visible products and nothing pending, hidden or rejected.
--   C. RFQ       - a request for quotation can name a unified product of its supplier (snapshot name and unit),
--                  never a hidden one, never another supplier's.
--   D. SHORTLIST - save, list, unsave; members only; a product that stops being visible drops out of the list.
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

select set_config('app.marketplace_seller_write', 'on', true);
insert into public.marketplace_seller_accounts (organization_id, status, approved_at)
values (:'orga', 'approved', now()), (:'orgb', 'approved', now())
on conflict (organization_id) do update set status = 'approved', approved_at = now();
select set_config('app.marketplace_seller_write', 'off', true);

set local role authenticated;
set local request.jwt.claims = :'c_hana';
select set_config('t.p', (public.marketplace_seller_product_save(jsonb_build_object(
  'organization_id', :'orga', 'product_type_key', 'wallpaper', 'name_ar', 'ورق حائط للطلب', 'name_en', 'RFQ wallpaper',
  'slug', 'rfq-unified-wallpaper', 'attributes', jsonb_build_object('material_wallpaper', 'vinyl'),
  'variants', jsonb_build_array(jsonb_build_object('sku', 'RFQ-A-1', 'selling_unit', 'roll', 'price_egp', 450,
    'attributes', jsonb_build_object('color', 'beige', 'roll_width', 53, 'roll_length', 1000))))) ->> 'id'), true);
reset role;
insert into public.marketplace_product_audiences (product_id, audience)
select current_setting('t.p')::uuid, code from public.product_audience_types;

select set_config('t.orga_name', (select name from public.organizations where id = :'orga'), true);

-- ===========================================================================
-- A. Shape
-- ===========================================================================
select ok(has_function_privilege('authenticated', 'public.b2b_catalog_products(uuid)', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.save_marketplace_product(uuid,uuid,text)', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.unsave_marketplace_product(uuid,uuid)', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.saved_marketplace_products_for(uuid)', 'EXECUTE'),
  'A1. signed-in callers may run the new functions');
select ok(not has_function_privilege('anon', 'public.b2b_catalog_products(uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.save_marketplace_product(uuid,uuid,text)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.unsave_marketplace_product(uuid,uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.saved_marketplace_products_for(uuid)', 'EXECUTE'),
  'A2. anon may run none of them');
select ok(not has_table_privilege('authenticated', 'public.marketplace_saved_products', 'INSERT')
  and not has_table_privilege('anon', 'public.marketplace_saved_products', 'SELECT'),
  'A3. the shortlist has no direct write grant and no anon read');

-- ===========================================================================
-- B. Reader
-- ===========================================================================
set local role authenticated;
set local request.jwt.claims = :'c_buyer';
select ok(not exists (select 1 from public.b2b_catalog_products(:'orgb') r where r.id = current_setting('t.p')::uuid),
  'B1. a pending product is not listed');
reset role;
update public.marketplace_products set review_status = 'rejected' where id = current_setting('t.p')::uuid;
set local role authenticated;
set local request.jwt.claims = :'c_buyer';
select ok(not exists (select 1 from public.b2b_catalog_products(:'orgb') r where r.id = current_setting('t.p')::uuid),
  'B2. a rejected product is not listed');
reset role;
update public.marketplace_products set review_status = 'approved' where id = current_setting('t.p')::uuid;
set local role authenticated;
set local request.jwt.claims = :'c_buyer';
select is((select r.supplier_name from public.b2b_catalog_products(:'orgb') r where r.id = current_setting('t.p')::uuid),
  current_setting('t.orga_name'), 'B3. an approved product is listed with its supplier');
reset role;
update public.marketplace_products set b2b_visible = false where id = current_setting('t.p')::uuid;
set local role authenticated;
set local request.jwt.claims = :'c_buyer';
select ok(not exists (select 1 from public.b2b_catalog_products(:'orgb') r where r.id = current_setting('t.p')::uuid),
  'B4. a hidden product is not listed');
select throws_ok(format($$select * from public.b2b_catalog_products(%L)$$, :'orga'), '42501', null,
  'B5. a reader that is not a member of the organization it asks as is refused');
reset role;
update public.marketplace_products set b2b_visible = true where id = current_setting('t.p')::uuid;

-- ===========================================================================
-- C. RFQ
-- ===========================================================================
set local role authenticated;
set local request.jwt.claims = :'c_buyer';
select set_config('t.rfq', public.create_rfq(:'orgb', :'orga', 'Wallpaper for a villa')::text, true);
select set_config('t.item', public.add_rfq_item(current_setting('t.rfq')::uuid, current_setting('t.p')::uuid, 12, 'matte')::text, true);
reset role;
select is((select marketplace_product_id from public.rfq_items where id = current_setting('t.item')::uuid), current_setting('t.p')::uuid,
  'C1. the line names the unified product');
select is((select product_id from public.rfq_items where id = current_setting('t.item')::uuid), null, 'C2. and not a legacy one');
select is((select unit::text from public.rfq_items where id = current_setting('t.item')::uuid), 'roll', 'C3. the unit comes from the product''s selling unit');
select is((select product_name from public.rfq_items where id = current_setting('t.item')::uuid), 'ورق حائط للطلب', 'C4. the name is snapshotted');

update public.marketplace_products set b2b_visible = false where id = current_setting('t.p')::uuid;
set local role authenticated;
set local request.jwt.claims = :'c_buyer';
select throws_ok(format($$select public.add_rfq_item(%L, %L, 1)$$, current_setting('t.rfq'), current_setting('t.p')),
  '22023', 'product is not a published product of the supplier organization', 'C5. a hidden product cannot be requested');
reset role;
update public.marketplace_products set b2b_visible = true where id = current_setting('t.p')::uuid;

-- ===========================================================================
-- D. Shortlist
-- ===========================================================================
set local role authenticated;
set local request.jwt.claims = :'c_buyer';
select public.save_marketplace_product(:'orgb', current_setting('t.p')::uuid, 'for the villa');
select is((select count(*)::int from public.saved_marketplace_products_for(:'orgb')), 1, 'D1. the product is on the shortlist');
select is((select note from public.saved_marketplace_products_for(:'orgb') limit 1), 'for the villa', 'D2. with its note');
select throws_ok(format($$select public.save_marketplace_product(%L, %L)$$, :'orga', current_setting('t.p')),
  '42501', 'not a member of this organization', 'D3. only a member saves for an organization');
-- direct table reads: row-level security, not the functions, isolates organizations
select is((select count(*)::int from public.marketplace_saved_products where organization_id = :'orgb'), 1,
  'D3a. a member reads their organization''s shortlist rows directly');
reset role;
set local role authenticated;
set local request.jwt.claims = :'c_hana';
select is((select count(*)::int from public.marketplace_saved_products), 0,
  'D3b. a member of another organization reads none of them');
select throws_ok(format($$select * from public.saved_marketplace_products_for(%L)$$, :'orgb'), '42501', 'not a member of this organization',
  'D3c. nor through the list function');
reset role;
set local role anon;
select throws_ok($$select count(*) from public.marketplace_saved_products$$, '42501', null, 'D3d. anon cannot read the table at all');
reset role;

update public.marketplace_products set b2b_visible = false where id = current_setting('t.p')::uuid;
set local role authenticated;
set local request.jwt.claims = :'c_buyer';
select is((select count(*)::int from public.saved_marketplace_products_for(:'orgb')), 0, 'D4. a product that stops being visible drops out of the list');
select throws_ok(format($$select public.save_marketplace_product(%L, %L)$$, :'orgb', current_setting('t.p')),
  'P0002', 'product not found', 'D5. a hidden product cannot be saved');
reset role;
update public.marketplace_products set b2b_visible = true where id = current_setting('t.p')::uuid;

set local role authenticated;
set local request.jwt.claims = :'c_buyer';
select public.unsave_marketplace_product(:'orgb', current_setting('t.p')::uuid);
select is((select count(*)::int from public.saved_marketplace_products_for(:'orgb')), 0, 'D6. unsave removes it');
reset role;

-- a seller that is no longer active leaves the shortlist and cannot be saved
set local role authenticated;
set local request.jwt.claims = :'c_buyer';
select public.save_marketplace_product(:'orgb', current_setting('t.p')::uuid);
reset role;
update public.organizations set status = 'suspended' where id = :'orga';
set local role authenticated;
set local request.jwt.claims = :'c_buyer';
select is((select count(*)::int from public.saved_marketplace_products_for(:'orgb')), 0, 'D7. a suspended seller''s product drops out of the shortlist');
select throws_ok(format($$select public.save_marketplace_product(%L, %L)$$, :'orgb', current_setting('t.p')),
  'P0002', 'product not found', 'D8. and cannot be saved');
select ok(not exists (select 1 from public.b2b_catalog_products(:'orgb') r where r.id = current_setting('t.p')::uuid),
  'D9. nor listed in the catalog');
reset role;
update public.organizations set status = 'active' where id = :'orga';

select * from finish();
rollback;
