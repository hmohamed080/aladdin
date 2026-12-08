-- pgTAP: the product warranty a showroom states (20261209130001). Months, 0 = "no warranty", no row = not stated.
create extension if not exists pgtap;

begin;
select plan(10);

select set_config('t.a', '9c000000-cccc-4ccc-8ccc-000000000001', true);
update auth.users set email_confirmed_at = now() where id = '70000001-0000-4000-8000-000000000001';
select set_config('app.marketplace_seller_write', 'on', true);
insert into public.marketplace_seller_accounts (organization_id, status, approved_at)
values (current_setting('t.a')::uuid, 'approved', now())
on conflict (organization_id) do update set status = 'approved', approved_at = now();
select set_config('app.marketplace_seller_write', 'off', true);
update public.organizations set slug = 'mkt-warranty-showroom' where id = current_setting('t.a')::uuid;

set local role authenticated;
set local request.jwt.claims = '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}';
select set_config('t.p', (public.marketplace_seller_product_save(jsonb_build_object(
  'organization_id', current_setting('t.a'), 'product_type_key', 'wallpaper', 'name_ar', 'ورق حائط بضمان', 'name_en', 'Warranty wallpaper',
  'slug', 'mkt-warranty-wallpaper', 'attributes', jsonb_build_object('material_wallpaper', 'vinyl'),
  'variants', jsonb_build_array(jsonb_build_object('sku', 'MKT-W-1', 'selling_unit', 'roll', 'price_egp', 450,
    'attributes', jsonb_build_object('color', 'beige', 'roll_width', 53, 'roll_length', 1000))))) ->> 'id'), true);
select public.marketplace_seller_stock_adjust((select id from public.marketplace_product_variants where sku = 'MKT-W-1'),
  public.marketplace_seller_default_location(current_setting('t.a')::uuid), 50, 'mkt-warranty-stock-0001');

select is(public.marketplace_seller_warranty_get(current_setting('t.p')::uuid), null, 'A1. nothing is stated at first');
select lives_ok($$ select public.marketplace_seller_warranty_set(current_setting('t.p')::uuid, 24) $$, 'A2. the seller states 24 months');
select is(public.marketplace_seller_warranty_get(current_setting('t.p')::uuid), 24, 'A3. ...and reads it back');
select throws_ok($$ select public.marketplace_seller_warranty_set(current_setting('t.p')::uuid, 121) $$, '22023', 'mp:warranty_invalid', 'A4. over ten years is refused');
select is(public.marketplace_public_warranty('mkt-warranty-wallpaper'), null, 'B1. a draft product publishes no warranty');

reset role;
set local session_replication_role = replica;
update public.marketplace_products set status = 'published', published_at = now() where id = current_setting('t.p')::uuid;
set local session_replication_role = origin;
select is(public.marketplace_public_warranty('mkt-warranty-wallpaper'), 24, 'B2. a published product does');

set local role authenticated;
select public.marketplace_seller_warranty_set(current_setting('t.p')::uuid, 0);
select is(public.marketplace_public_warranty('mkt-warranty-wallpaper'), 0, 'B3. "no warranty" is a statement of its own');
select public.marketplace_seller_warranty_set(current_setting('t.p')::uuid, null);
select is(public.marketplace_public_warranty('mkt-warranty-wallpaper'), null, 'B4. removing it says nothing again');

set local request.jwt.claims = '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated"}';
select throws_ok($$ select public.marketplace_seller_warranty_set(current_setting('t.p')::uuid, 12) $$, '42501', null, 'C1. someone outside the showroom cannot state it');
reset role;
select ok(not has_function_privilege('anon', 'public.marketplace_seller_warranty_set(uuid,integer)', 'execute')
          and not has_table_privilege('anon', 'public.marketplace_product_warranties', 'select'), 'C2. anonymous visitors cannot write it or read the table');

select * from finish();
rollback;
