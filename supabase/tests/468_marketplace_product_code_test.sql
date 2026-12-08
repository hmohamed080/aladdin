-- pgTAP: the product link code (20261208150001_marketplace_product_code.sql).
--
--   A. SHAPE    the new functions' privileges; the guard helpers are not callable.
--   B. CODE     every product has a code of the fixed shape, unique, generated on insert, never changing.
--   C. SELLER   the seller's managers read the link parts; an outsider cannot.
--   D. PUBLIC   only a published product of a public seller resolves; the code is matched case-insensitively.
--
-- Fixtures (seed-pilot): showroom A 9c000000-…001 (owner 70000001), showroom B 91000005-…005 (owner 71000005).
create extension if not exists pgtap;

begin;
select plan(16);

update auth.users set email_confirmed_at = now()
  where id in ('70000001-0000-4000-8000-000000000001', '71000005-0000-4000-8000-000000000005');
select set_config('t.a', '9c000000-cccc-4ccc-8ccc-000000000001', true);
select set_config('t.b', '91000005-1111-4111-8111-000000000005', true);

select set_config('app.marketplace_seller_write', 'on', true);
insert into public.marketplace_seller_accounts (organization_id, status, approved_at)
values (current_setting('t.a')::uuid, 'approved', now()), (current_setting('t.b')::uuid, 'approved', now())
on conflict (organization_id) do update set status = 'approved', approved_at = now();
select set_config('app.marketplace_seller_write', 'off', true);

-- ---- A. shape
select ok(
  has_function_privilege('authenticated', 'public.marketplace_seller_product_link(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.marketplace_seller_product_link(uuid)', 'execute')
  and not has_function_privilege('service_role', 'public.marketplace_seller_product_link(uuid)', 'execute'),
  'A1. the seller link function is authenticated-only');
select ok(
  has_function_privilege('service_role', 'public.marketplace_public_product_by_code(text)', 'execute')
  and not has_function_privilege('anon', 'public.marketplace_public_product_by_code(text)', 'execute')
  and not has_function_privilege('authenticated', 'public.marketplace_public_product_by_code(text)', 'execute'),
  'A2. the public resolver is for the server only');
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'app' and p.proname in ('marketplace_new_product_code', 'marketplace_product_code_guard')
     and not has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute')),
  2, 'A3. the code generator and the guard cannot be called by a client');

-- ---- fixtures: a product of showroom A and one of showroom B
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}';
select set_config('t.p1', (public.marketplace_seller_product_save(jsonb_build_object(
  'organization_id', current_setting('t.a'), 'product_type_key', 'wallpaper',
  'name_ar', 'ورق حائط', 'name_en', 'Code wallpaper one',
  'variants', jsonb_build_array(jsonb_build_object('sku', 'CODE-1', 'selling_unit', 'roll', 'price_egp', 10,
      'attributes', jsonb_build_object('color', 'beige')))))->>'id'), true);
select set_config('t.p2', (public.marketplace_seller_product_save(jsonb_build_object(
  'organization_id', current_setting('t.a'), 'product_type_key', 'wallpaper',
  'name_ar', 'ورق ثاني', 'name_en', 'Code wallpaper two',
  'variants', jsonb_build_array(jsonb_build_object('sku', 'CODE-2', 'selling_unit', 'roll', 'price_egp', 10,
      'attributes', jsonb_build_object('color', 'beige')))))->>'id'), true);
reset role;

-- ---- B. the code
select is((select count(*)::int from public.marketplace_products where public_code !~ '^AL-[2-9A-HJ-NP-Z]{5}$'), 0,
  'B1. every product has a code of the fixed shape (no 0 O 1 I)');
select is((select count(*)::int from (select public_code from public.marketplace_products group by 1 having count(*) > 1) d), 0,
  'B2. codes are unique');
select isnt((select public_code from public.marketplace_products where id = current_setting('t.p1')::uuid),
            (select public_code from public.marketplace_products where id = current_setting('t.p2')::uuid),
  'B3. a new product gets its own code automatically');
select set_config('t.c1', (select public_code from public.marketplace_products where id = current_setting('t.p1')::uuid), true);
select throws_ok(format($$update public.marketplace_products set public_code = 'AL-22222' where id = %L$$, current_setting('t.p1')),
  '23514', 'the public code of a product never changes', 'B4. a code never changes');
select is((select public_code from public.marketplace_products where id = current_setting('t.p1')::uuid), current_setting('t.c1'),
  'B5. ...and an update of the product keeps it');
update public.marketplace_products set brand = 'Acme' where id = current_setting('t.p1')::uuid;
select is((select public_code from public.marketplace_products where id = current_setting('t.p1')::uuid), current_setting('t.c1'),
  'B6. editing other fields keeps the code');

-- ---- C. seller
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}';
select is(public.marketplace_seller_product_link(current_setting('t.p1')::uuid), jsonb_build_object('code', current_setting('t.c1'), 'path', jsonb_build_array('wallpaper')),
  'C1. the owner reads the code and the type path');
set local request.jwt.claims = '{"sub":"71000005-0000-4000-8000-000000000005","role":"authenticated"}';
select throws_ok(format($$select public.marketplace_seller_product_link(%L)$$, current_setting('t.p1')), '42501', 'mp:not_found',
  'C2. another showroom cannot read it');
reset role;

-- ---- D. public
select is((select count(*)::int from public.marketplace_public_product_by_code(current_setting('t.c1'))), 0,
  'D1. a draft product does not resolve');
set local session_replication_role = replica;
update public.marketplace_products set status = 'published', published_at = now() where id = current_setting('t.p1')::uuid;
set local session_replication_role = origin;
select is((select slug from public.marketplace_public_product_by_code(current_setting('t.c1'))),
          (select slug from public.marketplace_products where id = current_setting('t.p1')::uuid),
  'D2. a published product resolves to its slug');
select is((select path from public.marketplace_public_product_by_code(current_setting('t.c1'))), array['wallpaper'],
  'D3. ...with its type path');
select is((select count(*)::int from public.marketplace_public_product_by_code(lower(current_setting('t.c1')))), 1,
  'D4. the code is matched whatever its case');
select set_config('app.marketplace_seller_write', 'on', true);
update public.marketplace_seller_accounts set status = 'suspended' where organization_id = current_setting('t.a')::uuid;
select set_config('app.marketplace_seller_write', 'off', true);
select is((select count(*)::int from public.marketplace_public_product_by_code(current_setting('t.c1'))), 0,
  'D5. a suspended seller resolves nothing');

select * from finish();
rollback;
