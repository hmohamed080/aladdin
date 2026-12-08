-- pgTAP: the unit a showroom chose for each measurement field (20261208190001).
create extension if not exists pgtap;

begin;
select plan(13);

select set_config('t.a', '9c000000-cccc-4ccc-8ccc-000000000001', true);
update auth.users set email_confirmed_at = now() where id = '70000001-0000-4000-8000-000000000001';
select set_config('app.marketplace_seller_write', 'on', true);
insert into public.marketplace_seller_accounts (organization_id, status, approved_at)
values (current_setting('t.a')::uuid, 'approved', now())
on conflict (organization_id) do update set status = 'approved', approved_at = now();
select set_config('app.marketplace_seller_write', 'off', true);
update public.organizations set slug = 'mkt-units-showroom' where id = current_setting('t.a')::uuid;

set local role authenticated;
set local request.jwt.claims = '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}';
select set_config('t.p', (public.marketplace_seller_product_save(jsonb_build_object(
  'organization_id', current_setting('t.a'), 'product_type_key', 'wallpaper', 'name_ar', 'ورق حائط بوحدات', 'name_en', 'Units wallpaper',
  'slug', 'mkt-units-wallpaper', 'attributes', jsonb_build_object('material_wallpaper', 'vinyl'),
  'variants', jsonb_build_array(jsonb_build_object('sku', 'MKT-U-1', 'selling_unit', 'roll', 'price_egp', 450,
    'attributes', jsonb_build_object('color', 'beige', 'roll_width', 530, 'roll_length', 10000))))) ->> 'id'), true);
select public.marketplace_seller_stock_adjust((select id from public.marketplace_product_variants where sku = 'MKT-U-1'),
  public.marketplace_seller_default_location(current_setting('t.a')::uuid), 50, 'mkt-units-stock-0001');

select is(public.marketplace_seller_units_get(current_setting('t.p')::uuid), '{}'::jsonb, 'A1. nothing is chosen at first');
select lives_ok($$ select public.marketplace_seller_units_set(current_setting('t.p')::uuid, '{"roll_width":"cm","roll_length":"m","weight":"l"}') $$, 'A2. the seller chooses units (including litre for weight)');
select is(public.marketplace_seller_units_get(current_setting('t.p')::uuid), '{"roll_width":"cm","roll_length":"m","weight":"l"}'::jsonb, 'A3. ...and reads them back');
select throws_ok($$ select public.marketplace_seller_units_set(current_setting('t.p')::uuid, '{"roll_width":"kg"}') $$, '22023', 'mp:unit_invalid', 'A4. a weight unit is refused for a length');
select throws_ok($$ select public.marketplace_seller_units_set(current_setting('t.p')::uuid, '{"color":"cm"}') $$, '22023', 'mp:unit_invalid', 'A5. a field that is not a measurement takes no unit');
select throws_ok($$ select public.marketplace_seller_units_set(current_setting('t.p')::uuid, '{"roll_width":"mm"}') $$, '22023', 'mp:unit_invalid', 'A6. mm is no longer accepted for length');
select throws_ok($$ select public.marketplace_seller_units_set(current_setting('t.p')::uuid, '{"roll_length":"km"}') $$, '22023', 'mp:unit_invalid', 'A7. km is no longer accepted for length');
select throws_ok($$ select public.marketplace_seller_units_set(current_setting('t.p')::uuid, '{"weight":"g"}') $$, '22023', 'mp:unit_invalid', 'A8. g is no longer accepted for weight');
select throws_ok($$ select public.marketplace_seller_units_set(current_setting('t.p')::uuid, '{"weight":"t"}') $$, '22023', 'mp:unit_invalid', 'A9. tonne is no longer accepted for weight');
select is(public.marketplace_public_units('mkt-units-wallpaper'), null, 'B1. a draft product publishes none');

reset role;
set local session_replication_role = replica;
update public.marketplace_products set status = 'published', published_at = now() where id = current_setting('t.p')::uuid;
set local session_replication_role = origin;
select is(public.marketplace_public_units('mkt-units-wallpaper') ->> 'roll_length', 'm', 'B2. a published product does');

set local role authenticated;
set local request.jwt.claims = '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated"}';
select throws_ok($$ select public.marketplace_seller_units_set(current_setting('t.p')::uuid, '{}') $$, '42501', null, 'C1. someone outside the showroom cannot change them');
reset role;
select ok(not has_function_privilege('anon', 'public.marketplace_seller_units_set(uuid,jsonb)', 'execute')
          and not has_table_privilege('anon', 'public.marketplace_product_units', 'select'), 'C2. anonymous visitors cannot write them or read the table');

select * from finish();
rollback;
