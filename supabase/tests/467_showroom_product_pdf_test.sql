-- pgTAP: the optional product PDF (docs/decisions/ADR-0035-showroom-product-pdf.md; 20261208100001_showroom_product_pdf.sql).
--
--   A. SHAPE   the PDF functions are definer / empty search_path; the public reference is service-role only.
--   B. LIMIT   the admin PDF limit exists, is bounded, and the gallery accepts a PDF content type.
--   C. PDF     upload to the gallery, attach to a product (one per product), list under the PDF kind, clear.
--   D. OWNER   another showroom cannot attach or read it; an image file cannot be attached as the PDF.
--   E. GALLERY deleting the file from the gallery detaches it from the product.
--   F. PUBLIC  a draft product serves no PDF.
--
-- Fixtures (seed-pilot): showroom A 9c000000-…001 (owner 70000001), showroom B 91000005-…005 (owner 71000005).
-- Every row is created INSIDE this transaction; the file rolls back.
create extension if not exists pgtap;

begin;
select plan(15);

create function pg_temp.backend_upload(p_key text, p_owner uuid, p_size bigint, p_type text) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  perform public.media_storage_reserve('marketplace', p_key, 'r2', p_owner);
  perform public.media_storage_attest('marketplace', p_key, p_owner, 'r2', p_size, p_type, repeat('d', 64));
end;
$$;

update auth.users set email_confirmed_at = now()
  where id in ('70000001-0000-4000-8000-000000000001', '71000005-0000-4000-8000-000000000005');
select set_config('t.a', '9c000000-cccc-4ccc-8ccc-000000000001', true);
select set_config('t.b', '91000005-1111-4111-8111-000000000005', true);
select set_config('t.owner', '70000001-0000-4000-8000-000000000001', true);

select set_config('app.marketplace_seller_write', 'on', true);
insert into public.marketplace_seller_accounts (organization_id, status, approved_at)
values (current_setting('t.a')::uuid, 'approved', now()), (current_setting('t.b')::uuid, 'approved', now())
on conflict (organization_id) do update set status = 'approved', approved_at = now();
select set_config('app.marketplace_seller_write', 'off', true);

-- ---- A. shape
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname in ('marketplace_seller_pdf_set', 'marketplace_seller_pdf_get', 'marketplace_seller_pdf_clear')
     and p.prosecdef and exists (select 1 from unnest(p.proconfig) c where c = 'search_path=""')
     and has_function_privilege('authenticated', p.oid, 'execute')
     and not has_function_privilege('anon', p.oid, 'execute')
     and not has_function_privilege('service_role', p.oid, 'execute')),
  3, 'A1. the three seller PDF functions are definer, empty search_path, authenticated-only');
select ok(
  (select p.prosecdef from pg_proc p where p.oid = 'public.marketplace_public_pdf_ref(text)'::regprocedure)
  and has_function_privilege('service_role', 'public.marketplace_public_pdf_ref(text)', 'execute')
  and not has_function_privilege('anon', 'public.marketplace_public_pdf_ref(text)', 'execute')
  and not has_function_privilege('authenticated', 'public.marketplace_public_pdf_ref(text)', 'execute'),
  'A2. the public PDF reference is for the server only');
select ok((select relrowsecurity from pg_class where oid = 'public.marketplace_product_pdfs'::regclass)
          and not has_table_privilege('authenticated', 'public.marketplace_product_pdfs', 'select')
          and not has_table_privilege('anon', 'public.marketplace_product_pdfs', 'select'),
  'A3. the product PDF table has RLS on and no client grant');

-- ---- B. limit
select is((select max_bytes from public.media_limits where kind = 'pdf' and place = 'marketplace'), 10485760::bigint,
  'B1. the PDF limit starts at 10 MB');
select is((select ceiling_bytes from public.media_limits_get() where kind = 'pdf' limit 1), 26214400::bigint,
  'B2. ...and the admin can raise it up to 25 MiB');

-- ---- fixtures
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}';
select set_config('t.p1', (public.marketplace_seller_product_save(jsonb_build_object(
  'organization_id', current_setting('t.a'), 'product_type_key', 'wallpaper',
  'name_ar', 'ورق حائط', 'name_en', 'Pdf oak wallpaper',
  'variants', jsonb_build_array(jsonb_build_object('sku', 'PDF-1', 'selling_unit', 'roll', 'price_egp', 10,
      'attributes', jsonb_build_object('color', 'beige')))))->>'id'), true);
select set_config('t.f1', (public.marketplace_gallery_file_request_upload(current_setting('t.a')::uuid, 'application/pdf') ->> 'file_id'), true);
select set_config('t.f2', (public.marketplace_gallery_file_request_upload(current_setting('t.a')::uuid, 'application/pdf') ->> 'file_id'), true);
select set_config('t.fi', (public.marketplace_gallery_file_request_upload(current_setting('t.a')::uuid, 'image/png') ->> 'file_id'), true);
reset role;
select set_config('t.k1', (select object_key from public.marketplace_gallery_files where id = current_setting('t.f1')::uuid), true);
select set_config('t.k2', (select object_key from public.marketplace_gallery_files where id = current_setting('t.f2')::uuid), true);
select set_config('t.ki', (select object_key from public.marketplace_gallery_files where id = current_setting('t.fi')::uuid), true);
select pg_temp.backend_upload(current_setting('t.k1'), current_setting('t.owner')::uuid, 100, 'application/pdf');
select pg_temp.backend_upload(current_setting('t.k2'), current_setting('t.owner')::uuid, 100, 'application/pdf');
select pg_temp.backend_upload(current_setting('t.ki'), current_setting('t.owner')::uuid, 100, 'image/png');
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}';
select public.marketplace_gallery_file_confirm_upload(current_setting('t.f1')::uuid);
select public.marketplace_gallery_file_confirm_upload(current_setting('t.f2')::uuid);
select public.marketplace_gallery_file_confirm_upload(current_setting('t.fi')::uuid);

-- ---- C. PDF
select is((public.marketplace_seller_gallery_list(current_setting('t.a')::uuid, null, 50, 0, 'pdf') ->> 'total')::int, 2,
  'C1. the PDF kind lists both PDFs');
select is((public.marketplace_seller_gallery_list(current_setting('t.a')::uuid, null, 50, 0, 'image') ->> 'total')::int, 1,
  'C2. ...and the image kind lists only the image');
select is(public.marketplace_seller_pdf_set(current_setting('t.p1')::uuid, current_setting('t.f1')::uuid) ->> 'file_id', current_setting('t.f1'),
  'C3. a confirmed gallery PDF becomes the product PDF');
select is(public.marketplace_seller_pdf_set(current_setting('t.p1')::uuid, current_setting('t.f2')::uuid) ->> 'file_id', current_setting('t.f2'),
  'C4. choosing another replaces it (one PDF per product)');
select is(public.marketplace_seller_pdf_get(current_setting('t.p1')::uuid) ->> 'file_id', current_setting('t.f2'),
  'C5. the product reads back its PDF');

-- ---- D. owner and kind
select throws_ok(format($$select public.marketplace_seller_pdf_set(%L, %L)$$, current_setting('t.p1'), current_setting('t.fi')),
  '42501', 'mp:image_not_found', 'D1. an image file cannot be the PDF');
set local request.jwt.claims = '{"sub":"71000005-0000-4000-8000-000000000005","role":"authenticated"}';
select throws_ok(format($$select public.marketplace_seller_pdf_get(%L)$$, current_setting('t.p1')),
  '42501', null, 'D2. another showroom cannot read the product PDF');
select throws_ok(format($$select public.marketplace_seller_pdf_set(%L, %L)$$, current_setting('t.p1'), current_setting('t.f1')),
  '42501', null, 'D3. nor attach one');

-- ---- E. gallery delete detaches
set local request.jwt.claims = '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}';
select public.marketplace_gallery_file_remove(current_setting('t.f2')::uuid);
select ok(public.marketplace_seller_pdf_get(current_setting('t.p1')::uuid) is null,
  'E1. deleting the file from the gallery leaves the product without a PDF');

-- ---- F. public
reset role;
select is((select count(*)::int from public.marketplace_public_pdf_ref((select slug from public.marketplace_products where id = current_setting('t.p1')::uuid))), 0,
  'F1. a draft product serves no PDF');

select * from finish();
rollback;
