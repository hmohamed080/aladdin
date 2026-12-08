-- pgTAP: showroom gallery (docs/decisions/ADR-0034-showroom-gallery.md; 20261207100001_showroom_gallery.sql).
--
--   A. SHAPE     the nine gallery functions are definer / empty search_path / authenticated-only; the app helpers are not callable.
--   B. ATTACH    show a gallery file in a product: same stored file, own row, rules and refusals.
--   C. NAME      naming a file names the gallery file and every row that shows it.
--   D. LIST      every file ONCE with the products that show it (a file no product shows is listed too); search; paging; access.
--   E. PRODUCT   removing a file from a PRODUCT only forgets that row: the file stays in the gallery, nothing is deleted.
--   H. GALLERY   deleting a file FROM THE GALLERY removes it from every product, then runs the byte lifecycle.
--   G. UPLOAD    upload straight to the gallery: request, confirm, abandon.
--   F. REJECTION a moderator's rejection follows the file to every row showing it and retires the gallery file.
--
-- Fixtures (seed-pilot): showroom A 9c000000-…001 (owner 70000001), showroom B 91000005-…005 (owner 71000005).
-- Every row is created INSIDE this transaction; the file rolls back.
create extension if not exists pgtap;

begin;
select plan(58);

-- the media server records that the R2 bytes are gone
create function pg_temp.backend_cleaned(p_key text, p_owner uuid) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  perform public.media_cleanup_complete('marketplace', p_key, p_owner);
end;
$$;
-- the storage backend reserves a key and attests the uploaded bytes (what the media server does after an R2 upload)
create function pg_temp.backend_upload(p_key text, p_owner uuid, p_size bigint) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  perform public.media_storage_reserve('marketplace', p_key, 'r2', p_owner);
  perform public.media_storage_attest('marketplace', p_key, p_owner, 'r2', p_size, 'image/png', repeat('c', 64));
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
     and p.proname in ('marketplace_seller_image_set_name', 'marketplace_gallery_file_set_name', 'marketplace_seller_gallery_list',
                       'marketplace_seller_image_attach', 'marketplace_gallery_file_request_upload', 'marketplace_gallery_file_key',
                       'marketplace_gallery_file_confirm_upload', 'marketplace_gallery_file_remove',
                       'marketplace_gallery_file_remove_finalize')
     and p.prosecdef and exists (select 1 from unnest(p.proconfig) c where c = 'search_path=""')
     and has_function_privilege('authenticated', p.oid, 'execute')
     and not has_function_privilege('anon', p.oid, 'execute')
     and not has_function_privilege('service_role', p.oid, 'execute')),
  9, 'A1. the nine gallery functions are definer, empty search_path, authenticated-only');
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'app' and p.proname in ('marketplace_image_shared_release', 'marketplace_image_reject_siblings',
                                              'marketplace_key_held', 'marketplace_gallery_name')
     and not has_function_privilege('authenticated', p.oid, 'execute')
     and not has_function_privilege('anon', p.oid, 'execute')),
  4, 'A2. the four app helpers (two triggers, key_held, name) cannot be called by a client');
select ok(exists (select 1 from pg_indexes where indexname = 'ux_marketplace_product_images_product_object')
          and not exists (select 1 from pg_indexes where indexname = 'ux_marketplace_product_images_object_key'),
  'A3. a file may be shown by several products, but only once per product');
select ok((select relrowsecurity from pg_class where oid = 'public.marketplace_gallery_files'::regclass)
          and not has_table_privilege('authenticated', 'public.marketplace_gallery_files', 'select')
          and not has_table_privilege('anon', 'public.marketplace_gallery_files', 'select'),
  'A4. the gallery table has RLS on and no client grant: only the definer functions reach it');

-- ---- fixtures: showroom A has two products; p1 has two confirmed images, p2 one; showroom B has one product with one image
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}';
select set_config('t.p1', (public.marketplace_seller_product_save(jsonb_build_object(
  'organization_id', current_setting('t.a'), 'product_type_key', 'wallpaper',
  'name_ar', 'ورق حائط', 'name_en', 'Gallery oak wallpaper',
  'variants', jsonb_build_array(jsonb_build_object('sku', 'GAL-1', 'selling_unit', 'roll', 'price_egp', 10,
      'attributes', jsonb_build_object('color', 'beige')))))->>'id'), true);
select set_config('t.p2', (public.marketplace_seller_product_save(jsonb_build_object(
  'organization_id', current_setting('t.a'), 'product_type_key', 'wallpaper',
  'name_ar', 'ورق ثاني', 'name_en', 'Gallery second product',
  'variants', jsonb_build_array(jsonb_build_object('sku', 'GAL-2', 'selling_unit', 'roll', 'price_egp', 10,
      'attributes', jsonb_build_object('color', 'beige')))))->>'id'), true);
select set_config('t.i1', (public.marketplace_seller_image_request_upload(current_setting('t.p1')::uuid, 'image/png') ->> 'image_id'), true);
select set_config('t.i2', (public.marketplace_seller_image_request_upload(current_setting('t.p1')::uuid, 'image/png') ->> 'image_id'), true);
select set_config('t.i3', (public.marketplace_seller_image_request_upload(current_setting('t.p2')::uuid, 'image/png') ->> 'image_id'), true);
-- a file uploaded straight to the gallery that never reached storage
select set_config('t.fs', (public.marketplace_gallery_file_request_upload(current_setting('t.a')::uuid, 'image/png') ->> 'file_id'), true);
set local request.jwt.claims = '{"sub":"71000005-0000-4000-8000-000000000005","role":"authenticated"}';
select set_config('t.pb', (public.marketplace_seller_product_save(jsonb_build_object(
  'organization_id', current_setting('t.b'), 'product_type_key', 'wallpaper',
  'name_ar', 'ب', 'name_en', 'Other showroom product',
  'variants', jsonb_build_array(jsonb_build_object('sku', 'GAL-B', 'selling_unit', 'roll', 'price_egp', 10,
      'attributes', jsonb_build_object('color', 'beige')))))->>'id'), true);
select set_config('t.ib', (public.marketplace_seller_image_request_upload(current_setting('t.pb')::uuid, 'image/png') ->> 'image_id'), true);
reset role;
select set_config('t.k1', (select object_key from public.marketplace_product_images where id = current_setting('t.i1')::uuid), true);
select set_config('t.k2', (select object_key from public.marketplace_product_images where id = current_setting('t.i2')::uuid), true);
select set_config('t.k3', (select object_key from public.marketplace_product_images where id = current_setting('t.i3')::uuid), true);
select set_config('t.kb', (select object_key from public.marketplace_product_images where id = current_setting('t.ib')::uuid), true);
select pg_temp.backend_upload(current_setting('t.k1'), current_setting('t.owner')::uuid, 100);
select pg_temp.backend_upload(current_setting('t.k2'), current_setting('t.owner')::uuid, 100);
select pg_temp.backend_upload(current_setting('t.k3'), current_setting('t.owner')::uuid, 100);
select pg_temp.backend_upload(current_setting('t.kb'), '71000005-0000-4000-8000-000000000005'::uuid, 100);
-- i1, i2, i3, ib are confirmed (verified bytes); each confirmed file also lives in the gallery, as the confirm function does it
update public.marketplace_product_images set upload_state = 'confirmed', status = 'verified',
       is_primary = (id = current_setting('t.i1')::uuid or id = current_setting('t.i3')::uuid or id = current_setting('t.ib')::uuid)
  where id in (current_setting('t.i1')::uuid, current_setting('t.i2')::uuid, current_setting('t.i3')::uuid, current_setting('t.ib')::uuid);
insert into public.marketplace_gallery_files (organization_id, kind, object_key, mime_type, upload_state, created_by)
select p.seller_organization_id, 'image', i.object_key, i.mime_type, 'confirmed', i.created_by
  from public.marketplace_product_images i join public.marketplace_products p on p.id = i.product_id
 where i.id in (current_setting('t.i1')::uuid, current_setting('t.i2')::uuid, current_setting('t.i3')::uuid, current_setting('t.ib')::uuid);
-- a confirmed file that no product shows yet
select set_config('t.fu_id', gen_random_uuid()::text, true);
insert into public.marketplace_gallery_files (id, organization_id, kind, object_key, mime_type, upload_state, created_by)
values (current_setting('t.fu_id')::uuid, current_setting('t.a')::uuid, 'image',
        current_setting('t.a') || '/' || current_setting('t.fu_id') || '/' || current_setting('t.fu_id') || '.png', 'image/png', 'confirmed', current_setting('t.owner')::uuid);
select set_config('t.f1', (select id::text from public.marketplace_gallery_files where object_key = current_setting('t.k1')), true);
select set_config('t.f2', (select id::text from public.marketplace_gallery_files where object_key = current_setting('t.k2')), true);
select set_config('t.f3', (select id::text from public.marketplace_gallery_files where object_key = current_setting('t.k3')), true);
select set_config('t.fb', (select id::text from public.marketplace_gallery_files where object_key = current_setting('t.kb')), true);

-- ---- B. attach (a gallery file shown by another product)
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}';
select set_config('t.a1', (public.marketplace_seller_image_attach(current_setting('t.p2')::uuid, current_setting('t.f1')::uuid) ->> 'image_id'), true);
reset role;
select is((select object_key from public.marketplace_product_images where id = current_setting('t.a1')::uuid), current_setting('t.k1'),
  'B1. the new row points at the SAME stored file (no copy, no new key)');
select is((select product_id from public.marketplace_product_images where id = current_setting('t.a1')::uuid), current_setting('t.p2')::uuid,
  'B2. ...and belongs to the other product');
select is((select upload_state || '/' || status from public.marketplace_product_images where id = current_setting('t.a1')::uuid), 'confirmed/verified',
  'B3. it is confirmed at once and keeps the review state of the file');
select is((select created_by from public.marketplace_product_images where id = current_setting('t.a1')::uuid),
  (select created_by from public.marketplace_gallery_files where id = current_setting('t.f1')::uuid),
  'B4. it keeps the uploader as owner (the storage record belongs to whoever reserved the file)');
select is((select is_primary from public.marketplace_product_images where id = current_setting('t.a1')::uuid), false,
  'B5. a product that already has a main image keeps it');
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}';
select throws_ok(format($$select public.marketplace_seller_image_attach(%L, %L)$$, current_setting('t.p2'), current_setting('t.f1')),
  '23514', 'mp:image_already_added', 'B6. the same file cannot be added twice to one product');
select throws_ok(format($$select public.marketplace_seller_image_attach(%L, %L)$$, current_setting('t.p2'), current_setting('t.fs')),
  '42501', 'mp:image_not_found', 'B7. a file that was never uploaded cannot be attached');
select throws_ok(format($$select public.marketplace_seller_image_attach(%L, %L)$$, current_setting('t.p2'), current_setting('t.fb')),
  '42501', 'mp:image_not_found', 'B8. another showroom''s file cannot be attached');
reset role;
update public.marketplace_gallery_files set upload_state = 'deleting' where id = current_setting('t.f2')::uuid;
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}';
select throws_ok(format($$select public.marketplace_seller_image_attach(%L, %L)$$, current_setting('t.p2'), current_setting('t.f2')),
  '42501', 'mp:image_not_found', 'B9. a file being deleted cannot be attached');
reset role;
update public.marketplace_gallery_files set upload_state = 'confirmed' where id = current_setting('t.f2')::uuid;
set local role anon;
select throws_ok(format($$select public.marketplace_seller_image_attach(%L, %L)$$, current_setting('t.p2'), current_setting('t.f2')),
  '42501', null, 'B10. anon cannot attach');
reset role;

-- ---- C. naming
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}';
select public.marketplace_seller_image_set_name(current_setting('t.i1')::uuid, 'Living room 100% oak_final.png');
select public.marketplace_seller_image_set_name(current_setting('t.i3')::uuid, 'sofa.png');
select public.marketplace_gallery_file_set_name(current_setting('t.fu_id')::uuid, 'unused.png');
reset role;
select is((select display_name from public.marketplace_product_images where id = current_setting('t.a1')::uuid), 'Living room 100% oak_final.png',
  'C1. naming a file names every product row that shows it');
select is((select display_name from public.marketplace_gallery_files where id = current_setting('t.f1')::uuid), 'Living room 100% oak_final.png',
  'C2. ...and the gallery file itself');
select is((select display_name from public.marketplace_gallery_files where id = current_setting('t.fb')::uuid), null,
  'C3. ...but never another showroom''s file');
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}';
select public.marketplace_gallery_file_set_name(current_setting('t.f2')::uuid, 'temp.png');
select public.marketplace_gallery_file_set_name(current_setting('t.f2')::uuid, '   ');
reset role;
select is((select display_name from public.marketplace_gallery_files where id = current_setting('t.f2')::uuid), null, 'C4. a blank name clears it');
set local role anon;
select throws_ok(format($$select public.marketplace_gallery_file_set_name(%L, 'x')$$, current_setting('t.f1')), '42501', null, 'C5. anon cannot name a file');
reset role;

-- ---- D. list
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}';
select is((public.marketplace_seller_gallery_list(current_setting('t.a')::uuid) ->> 'total')::int, 4,
  'D1. four files (f1 shown twice counts once, the unused file counts, the never-uploaded one does not)');
select is(jsonb_array_length(public.marketplace_seller_gallery_list(current_setting('t.a')::uuid, 'oak_final') -> 'items' -> 0 -> 'uses'), 2,
  'D2. a file lists every product that shows it');
select is((public.marketplace_seller_gallery_list(current_setting('t.a')::uuid, 'sofa') ->> 'total')::int, 1, 'D3. search finds a file by its name');
select is((public.marketplace_seller_gallery_list(current_setting('t.a')::uuid, 'second product') ->> 'total')::int, 2,
  'D4. ...or by a product that shows it');
select is(jsonb_array_length(public.marketplace_seller_gallery_list(current_setting('t.a')::uuid, 'second product') -> 'items' -> 0 -> 'uses')
          + jsonb_array_length(public.marketplace_seller_gallery_list(current_setting('t.a')::uuid, 'second product') -> 'items' -> 1 -> 'uses'), 3,
  'D5. ...and a search by one product still lists ALL products of each file');
select is((public.marketplace_seller_gallery_list(current_setting('t.a')::uuid, 'unused') ->> 'total')::int, 1, 'D6. a file no product shows is listed');
select is(jsonb_array_length(public.marketplace_seller_gallery_list(current_setting('t.a')::uuid, 'unused') -> 'items' -> 0 -> 'uses'), 0,
  'D7. ...with no products');
select is((public.marketplace_seller_gallery_list(current_setting('t.a')::uuid, '100%') ->> 'total')::int, 1, 'D8. a typed % is a literal character');
select is(jsonb_array_length(public.marketplace_seller_gallery_list(current_setting('t.a')::uuid, null, 2, 0) -> 'items'), 2, 'D9. the limit applies to the items');
select throws_ok(format($$select public.marketplace_seller_gallery_list(%L)$$, current_setting('t.b')), '42501', null, 'D10. another showroom''s gallery is refused');
reset role;

-- ---- E. removing from a PRODUCT keeps the file in the gallery
select is((select app.marketplace_media_can_delete(current_setting('t.k1'))), false, 'E0. (sanity) nobody is signed in: no byte deletion');
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}';
select is(public.marketplace_seller_image_remove(current_setting('t.a1')::uuid), '',
  'E1. removing a share returns an empty key: nothing to delete');
reset role;
select is((select count(*)::int from public.marketplace_product_images where id = current_setting('t.a1')::uuid), 0, 'E2. the share row is forgotten at once');
select is((select upload_state from public.marketplace_product_images where id = current_setting('t.i1')::uuid), 'confirmed',
  'E3. the other product still shows the file');
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}';
select is(public.marketplace_seller_image_remove(current_setting('t.i1')::uuid), '',
  'E4. removing the LAST product row also keeps the file: the gallery owns it');
reset role;
select is((select upload_state from public.marketplace_gallery_files where id = current_setting('t.f1')::uuid), 'confirmed',
  'E5. the file is still in the gallery');
select is((select count(*)::int from app.marketplace_media_cleanup_rows() where key = current_setting('t.k1')), 0,
  'E6. ...and is not listed for byte cleanup');
select is((select is_primary from public.marketplace_product_images where id = current_setting('t.i2')::uuid), true,
  'E7. the removed main image hands the main slot to the next image of its product');

-- ---- H. deleting FROM THE GALLERY removes the file everywhere, then the bytes
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}';
select set_config('t.s1', (public.marketplace_seller_image_attach(current_setting('t.p1')::uuid, current_setting('t.f3')::uuid) ->> 'image_id'), true);
select is(public.marketplace_gallery_file_remove(current_setting('t.f3')::uuid), current_setting('t.k3'),
  'H1. deleting a gallery file returns its key: the byte lifecycle starts');
reset role;
select is((select count(*)::int from public.marketplace_product_images where object_key = current_setting('t.k3')), 0,
  'H2. every product that showed it lost it');
select is((select upload_state from public.marketplace_gallery_files where id = current_setting('t.f3')::uuid), 'deleting',
  'H3. the gallery file waits, marked, for its bytes to be deleted');
select is((select count(*)::int from app.marketplace_media_cleanup_rows() where key = current_setting('t.k3')), 1,
  'H4. now the file is listed for byte cleanup');
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}';
select throws_ok(format($$select public.marketplace_gallery_file_remove_finalize(%L)$$, current_setting('t.f3')),
  '23514', 'mp:object_still_present', 'H4b. finalize is refused while the stored object is still there');
reset role;
select pg_temp.backend_cleaned(current_setting('t.k3'), current_setting('t.owner')::uuid);
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}';
select is((public.marketplace_gallery_file_remove_finalize(current_setting('t.f3')::uuid) ->> 'removed')::boolean, true,
  'H5. finalize confirms the removal once the backend recorded the bytes as deleted');
reset role;
select is((select count(*)::int from public.marketplace_gallery_files where id = current_setting('t.f3')::uuid), 0, 'H6. the gallery file is forgotten');
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}';
select throws_ok(format($$select public.marketplace_gallery_file_remove_finalize(%L)$$, current_setting('t.fu_id')),
  '23514', 'mp:image_not_marked_for_removal', 'H7. a file that was not marked for removal cannot be finalized');
select throws_ok(format($$select public.marketplace_gallery_file_remove(%L)$$, current_setting('t.fb')),
  '42501', null, 'H8. another showroom''s file cannot be deleted');
reset role;

-- ---- G. upload straight to the gallery
select is((select upload_state from public.marketplace_gallery_files where id = current_setting('t.fs')::uuid), 'awaiting_upload',
  'G1. a requested gallery upload waits for its bytes');
select ok((select object_key ~ ('^' || current_setting('t.a') || '/[0-9a-f-]{36}/[0-9a-f-]{36}\.png$') from public.marketplace_gallery_files where id = current_setting('t.fs')::uuid),
  'G2. its key has the three-UUID shape of every marketplace image key');
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}';
select throws_ok(format($$select public.marketplace_gallery_file_request_upload(%L, 'text/plain')$$, current_setting('t.a')),
  '22023', 'mp:image_type_invalid', 'G3. only the image and PDF types are accepted');
select throws_ok(format($$select public.marketplace_gallery_file_confirm_upload(%L)$$, current_setting('t.fs')),
  '23514', 'mp:upload_not_found', 'G4. a file cannot be confirmed before its bytes are verified in storage');
reset role;
select pg_temp.backend_upload((select object_key from public.marketplace_gallery_files where id = current_setting('t.fs')::uuid),
                              current_setting('t.owner')::uuid, 1234);
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}';
select is(public.marketplace_gallery_file_confirm_upload(current_setting('t.fs')::uuid) ->> 'upload_state', 'confirmed',
  'G5. once the bytes are verified the file is confirmed');
reset role;
select is((select byte_size from public.marketplace_gallery_files where id = current_setting('t.fs')::uuid), 1234::bigint,
  'G6. ...with the verified size recorded');
set local role authenticated;
set local request.jwt.claims = '{"sub":"71000005-0000-4000-8000-000000000005","role":"authenticated"}';
select throws_ok(format($$select public.marketplace_gallery_file_key(%L)$$, current_setting('t.fs')),
  '42501', null, 'G7. another showroom cannot ask for the key of this file');
set local request.jwt.claims = '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}';
select set_config('t.fa', (public.marketplace_gallery_file_request_upload(current_setting('t.a')::uuid, 'image/webp') ->> 'object_key'), true);
select public.media_upload_abandon('marketplace', current_setting('t.fa'));
reset role;
select is((select upload_state from public.marketplace_gallery_files where object_key = current_setting('t.fa')), 'deleting',
  'G8. an abandoned gallery upload is withdrawn like every other abandoned upload');

-- ---- F. rejection follows the file
set local role authenticated;
set local request.jwt.claims = '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}';
select set_config('t.s2', (public.marketplace_seller_image_attach(current_setting('t.p2')::uuid, current_setting('t.f2')::uuid) ->> 'image_id'), true);
reset role;
update public.marketplace_product_images
   set status = 'rejected', is_primary = false, moderated_at = now(), moderated_by = current_setting('t.owner')::uuid, moderation_reason = 'not suitable'
 where id = current_setting('t.i2')::uuid;
select is((select status from public.marketplace_product_images where id = current_setting('t.s2')::uuid), 'rejected',
  'F1. rejecting one row rejects every row showing the same file');
select is((select moderation_reason from public.marketplace_product_images where id = current_setting('t.s2')::uuid), 'not suitable',
  'F2. ...with the same reason');
select is((select count(*)::int from public.marketplace_image_moderation_events where image_id = current_setting('t.s2')::uuid and action = 'rejected'), 1,
  'F3. ...and a moderation event for the other product');
select is((select upload_state from public.marketplace_gallery_files where id = current_setting('t.f2')::uuid), 'deleting',
  'F4. the gallery file is retired: bad content does not stay in the library');

select * from finish();
rollback;
