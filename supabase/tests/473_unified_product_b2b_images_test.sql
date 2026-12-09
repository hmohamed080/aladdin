-- pgTAP: B2B buyers can read the images of products visible to B2B (20261209180001, ADR-0042).
--
--   A. SHAPE   - the list is for signed-in callers; the two rules are internal.
--   B. DOOR    - a signed-in buyer reads a verified image only while the product is approved, shown, not archived and
--                its seller active; a pending image, an anonymous caller and a person with no workspace never do;
--                the public door (marketplace_public_image_key) stays closed for a product not published in the Marketplace.
--   C. LIST    - b2b_product_images returns the same images, primary first, and nothing else.
create extension if not exists pgtap;
begin;
select no_plan();

update auth.users set email_confirmed_at = now() where email_confirmed_at is null;
\set hana '70000001-0000-4000-8000-000000000001'
\set buyer '71000005-0000-4000-8000-000000000005'
\set orga '9c000000-cccc-4ccc-8ccc-000000000001'
\set c_hana '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}'
\set c_buyer '{"sub":"71000005-0000-4000-8000-000000000005","role":"authenticated"}'

select set_config('app.marketplace_seller_write', 'on', true);
insert into public.marketplace_seller_accounts (organization_id, status, approved_at)
values (:'orga', 'approved', now()) on conflict (organization_id) do update set status = 'approved', approved_at = now();
select set_config('app.marketplace_seller_write', 'off', true);

set local role authenticated;
set local request.jwt.claims = :'c_hana';
select set_config('t.p', (public.marketplace_seller_product_save(jsonb_build_object(
  'organization_id', :'orga', 'product_type_key', 'wallpaper', 'name_ar', 'ورق حائط صور', 'name_en', 'Images wallpaper',
  'slug', 'b2b-images-wallpaper', 'attributes', jsonb_build_object('material_wallpaper', 'vinyl'),
  'variants', jsonb_build_array(jsonb_build_object('sku', 'IMG-A-1', 'selling_unit', 'roll', 'price_egp', 450,
    'attributes', jsonb_build_object('color', 'beige', 'roll_width', 53, 'roll_length', 1000))))) ->> 'id'), true);
reset role;
insert into public.marketplace_product_audiences (product_id, audience)
select current_setting('t.p')::uuid, code from public.product_audience_types;

-- a verified, confirmed, byte-valid primary image and a second one still pending (the review itself is covered by 163)
set local session_replication_role = replica;
insert into public.marketplace_product_images (id, product_id, storage_provider, storage_bucket, object_key, is_primary, sort_order,
                                               status, upload_state, content_valid)
values ('a3000000-0000-4000-8000-000000000001', current_setting('t.p')::uuid, 'cloudflare_r2', 'media',
        'o/org/products/p/img-a3-1', true, 0, 'verified', 'confirmed', true),
       ('a3000000-0000-4000-8000-000000000002', current_setting('t.p')::uuid, 'cloudflare_r2', 'media',
        'o/org/products/p/img-a3-2', false, 1, 'pending', 'confirmed', null);
set local session_replication_role = origin;

-- ===========================================================================
-- A. Shape
-- ===========================================================================
select ok(has_function_privilege('authenticated', 'public.b2b_product_images(uuid[])', 'EXECUTE')
  and not has_function_privilege('anon', 'public.b2b_product_images(uuid[])', 'EXECUTE'),
  'A1. the image list is for signed-in callers only');
select ok(not has_function_privilege('authenticated', 'app.marketplace_b2b_image_visible(text)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'app.marketplace_viewer_is_b2b_buyer()', 'EXECUTE')
  and not has_function_privilege('anon', 'app.marketplace_b2b_image_visible(text)', 'EXECUTE'),
  'A2. the two rules are internal');

-- ===========================================================================
-- B. The door
-- ===========================================================================
select set_config('request.jwt.claims', :'c_buyer', true);
select is(app.marketplace_media_can_read('o/org/products/p/img-a3-1'), false, 'B1. a pending product''s image is not readable by a buyer');

update public.marketplace_products set review_status = 'approved' where id = current_setting('t.p')::uuid;
select is(app.marketplace_media_can_read('o/org/products/p/img-a3-1'), true, 'B2. once approved, a buyer reads its verified image');
select is(app.marketplace_media_can_read('o/org/products/p/img-a3-2'), false, 'B3. a pending image is still not readable');

select set_config('request.jwt.claims', '', true);
select is(app.marketplace_media_can_read('o/org/products/p/img-a3-1'), false, 'B4. an anonymous caller never reads it');
select is(app.marketplace_public_image_key('a3000000-0000-4000-8000-000000000001'), null, 'B5. and the public door stays closed: not published in the Marketplace');

select set_config('request.jwt.claims', :'c_buyer', true);
update public.marketplace_products set b2b_visible = false where id = current_setting('t.p')::uuid;
select is(app.marketplace_media_can_read('o/org/products/p/img-a3-1'), false, 'B6. hiding the product closes the door at once');
update public.marketplace_products set b2b_visible = true where id = current_setting('t.p')::uuid;
select is(app.marketplace_media_can_read('o/org/products/p/img-a3-1'), true, 'B7. showing it opens it again');

update public.organizations set status = 'suspended' where id = :'orga';
select is(app.marketplace_media_can_read('o/org/products/p/img-a3-1'), false, 'B8. a suspended seller closes it');
update public.organizations set status = 'active' where id = :'orga';

set local session_replication_role = replica;
update public.marketplace_products set status = 'archived' where id = current_setting('t.p')::uuid;
set local session_replication_role = origin;
select is(app.marketplace_media_can_read('o/org/products/p/img-a3-1'), false, 'B9. an archived product closes it');
set local session_replication_role = replica;
update public.marketplace_products set status = 'draft' where id = current_setting('t.p')::uuid;
set local session_replication_role = origin;

-- ===========================================================================
-- C. The list
-- ===========================================================================
set local role authenticated;
set local request.jwt.claims = :'c_buyer';
select is((select count(*)::int from public.b2b_product_images(array[current_setting('t.p')::uuid])), 1, 'C1. the list returns the one verified image');
select is((select object_key from public.b2b_product_images(array[current_setting('t.p')::uuid]) limit 1), 'o/org/products/p/img-a3-1',
  'C2. with its stored key');
reset role;
update public.marketplace_products set b2b_visible = false where id = current_setting('t.p')::uuid;
set local role authenticated;
set local request.jwt.claims = :'c_buyer';
select is((select count(*)::int from public.b2b_product_images(array[current_setting('t.p')::uuid])), 0, 'C3. a hidden product lists nothing');
reset role;

select * from finish();
rollback;
