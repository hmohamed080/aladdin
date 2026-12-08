-- pgTAP: Marketplace product video (20261123120001 / 20261123120002).
--
--   A. SHAPE      - new scope, columns, privileges (internal reason, events, helpers, admin RPCs).
--   B. AUTHZ      - org.manage of the seller organization decides; sales-only member, outsider and anon cannot.
--   C. LIMITS     - one video per product (inside the five media slots), type, the admin-configurable 'product' video cap.
--   D. REVIEW     - pending -> approved / rejected by marketplace_media.moderate only, reasons, trail.
--   E. EDGE       - media_edge_video: seller managers and reviewers yes, sales-only member / outsider / anonymous no.
--   F. LIFECYCLE  - rename sends an approved video back to review; delete revokes at once; suspended seller can only delete.
--
-- Fixtures (seed-pilot): showroom A 9c000000-...001 (owner 70000001; 70000002 is a sales-only member),
-- outsider 70000009, staff 55555555 (administrator).
create extension if not exists pgtap;
begin;
select no_plan();

create function pg_temp.edge(vid uuid, viewer uuid, sess uuid, ws uuid, exp timestamptz) returns jsonb
language plpgsql as $$ declare v jsonb; begin
  set local role media_edge; v := public.media_edge_video(vid, viewer, sess, ws, exp); reset role; return v;
end $$;

update auth.users set email_confirmed_at = now() where email_confirmed_at is null;
\set hana '70000001-0000-4000-8000-000000000001'
\set sara '70000002-0000-4000-8000-000000000002'
\set pro '70000009-0000-4000-8000-000000000009'
\set staff '55555555-5555-4555-8555-555555555555'
\set org '9c000000-cccc-4ccc-8ccc-000000000001'
\set s_hana 'ea000000-0000-4000-8000-000000000003'
\set s_sara 'ea000000-0000-4000-8000-000000000004'
\set s_pro 'ea000000-0000-4000-8000-000000000001'
\set s_staff 'ea000000-0000-4000-8000-000000000005'
\set c_hana '{"sub":"70000001-0000-4000-8000-000000000001","role":"authenticated"}'
\set c_sara '{"sub":"70000002-0000-4000-8000-000000000002","role":"authenticated"}'
\set c_pro '{"sub":"70000009-0000-4000-8000-000000000009","role":"authenticated"}'
\set c_staff '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated"}'
\set exp 'now()+interval ''90 seconds'''
\set rev 'ea100000-0000-4000-8000-0000000000a1'
insert into auth.sessions(id, user_id, created_at, aal) values
 (:'s_hana', :'hana', now(), 'aal1'), (:'s_sara', :'sara', now(), 'aal1'),
 (:'s_pro', :'pro', now(), 'aal1'), (:'s_staff', :'staff', now(), 'aal1');

select set_config('app.marketplace_seller_write', 'on', true);
insert into public.marketplace_seller_accounts (organization_id, status, approved_at)
values (:'org', 'approved', now());
select set_config('app.marketplace_seller_write', 'off', true);

-- ===========================================================================
-- A. Shape
-- ===========================================================================
select ok(exists (select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid
                   where t.typname = 'media_video_scope' and e.enumlabel = 'marketplace'), 'A1. the marketplace scope exists');
select ok(not has_column_privilege('authenticated', 'public.media_videos', 'review_reason', 'SELECT')
  and not has_column_privilege('authenticated', 'public.media_videos', 'review_status', 'SELECT')
  and has_function_privilege('authenticated', 'public.marketplace_product_video_list(uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.marketplace_product_video_list(uuid)', 'EXECUTE'),
  'A2. clients read marketplace videos only through the list RPC (no review column grant)');
select ok(not has_table_privilege('authenticated', 'public.marketplace_video_events', 'SELECT')
  and not has_table_privilege('anon', 'public.marketplace_video_events', 'SELECT')
  and not has_table_privilege('service_role', 'public.marketplace_video_events', 'INSERT'),
  'A3. the trail has no client or service grant');
select ok(not has_function_privilege(r, f, 'EXECUTE'), format('A4. %s cannot call %s', r, f))
  from unnest(array['anon', 'service_role']) r,
       unnest(array['public.admin_marketplace_video_review(uuid,text,text,text,text)',
                    'public.admin_marketplace_pending_videos(integer)',
                    'public.admin_marketplace_product_videos(uuid)']) f;
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'app' and p.proname like 'marketplace\_video\_%'
              and has_function_privilege('authenticated', p.oid, 'execute')), 0,
  'A5. no app.marketplace_video_* helper is executable by a client');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname like 'admin\_marketplace\_%video%' and p.prosecdef
              and exists (select 1 from unnest(p.proconfig) c where c = 'search_path=""')), 4,
  'A6. the four admin video RPCs (queue included) are SECURITY DEFINER with an empty search_path');
select ok(not has_table_privilege('authenticated', 'public.marketplace_product_videos', 'SELECT')
  and not has_table_privilege('anon', 'public.marketplace_product_videos', 'SELECT')
  and not has_table_privilege('service_role', 'public.marketplace_product_videos', 'INSERT')
  and has_function_privilege('authenticated', 'public.marketplace_gallery_video_begin(uuid,text,text,bigint)', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.marketplace_product_video_set(uuid,uuid)', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.marketplace_product_video_clear(uuid)', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.marketplace_gallery_video_list(uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.marketplace_gallery_video_begin(uuid,text,text,bigint)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.marketplace_product_video_set(uuid,uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.marketplace_gallery_video_list(uuid)', 'EXECUTE'),
  'A7. the link table has no client grant; the gallery video RPCs are for signed-in callers only');

-- A marketplace product (draft) of showroom A.
set local role authenticated;
set local request.jwt.claims = :'c_hana';
select set_config('t.p', (public.marketplace_seller_product_save(jsonb_build_object(
  'organization_id', :'org', 'product_type_key', 'wallpaper',
  'name_ar', 'ورق حائط', 'name_en', 'Video Wallpaper',
  'attributes', jsonb_build_object('material_wallpaper', 'vinyl_coated', 'washable', true),
  'variants', jsonb_build_array(jsonb_build_object('sku', 'VID-1', 'selling_unit', 'roll', 'price_egp', '450.00',
    'attributes', jsonb_build_object('color', 'beige', 'roll_width', 53, 'roll_length', 1000))))) ->> 'id'), true);
select set_config('t.p2', (public.marketplace_seller_product_save(jsonb_build_object(
  'organization_id', :'org', 'product_type_key', 'wallpaper',
  'name_ar', 'ورق حائط ٢', 'name_en', 'Video Wallpaper Two',
  'attributes', jsonb_build_object('material_wallpaper', 'vinyl_coated', 'washable', true),
  'variants', jsonb_build_array(jsonb_build_object('sku', 'VID-2', 'selling_unit', 'roll', 'price_egp', '450.00',
    'attributes', jsonb_build_object('color', 'beige', 'roll_width', 53, 'roll_length', 1000))))) ->> 'id'), true);
reset role;

-- ===========================================================================
-- B. Authorization
-- ===========================================================================
set local role authenticated;
set local request.jwt.claims = :'c_sara';
select throws_ok(format($q$select public.video_upload_begin('marketplace', %L, 'Tour', 'video/mp4', 1000)$q$, current_setting('t.p')),
  '42501', 'mp:not_permitted', 'B1. a sales-only member (no org.manage) cannot add a video');
set local request.jwt.claims = :'c_pro';
select throws_ok(format($q$select public.video_upload_begin('marketplace', %L, 'Tour', 'video/mp4', 1000)$q$, current_setting('t.p')),
  '42501', 'mp:not_permitted', 'B2. an outsider cannot add a video');
set local role anon;
set local request.jwt.claims = '';
select throws_ok(format($q$select public.video_upload_begin('marketplace', %L, 'Tour', 'video/mp4', 1000)$q$, current_setting('t.p')),
  '42501', null, 'B3. anonymous callers cannot add a video (no EXECUTE)');
reset role;

set local role authenticated;
set local request.jwt.claims = :'c_hana';
select throws_ok($q$select public.video_upload_begin('marketplace', '00000000-0000-4000-8000-0000000000ff', 'Tour', 'video/mp4', 1000)$q$,
  '42501', 'mp:not_permitted', 'B4. an unknown product is refused like a foreign one');
select throws_ok($q$select public.video_upload_begin('marketplace', null, 'Tour', 'video/mp4', 1000)$q$,
  '42501', 'mp:not_permitted', 'B5. a marketplace video needs a product');
select lives_ok(format($q$select set_config('t.v1', public.video_upload_begin('marketplace', %L, 'Front view', 'video/mp4', 1000)::text, true)$q$, current_setting('t.p')),
  'B6. the owner (org.manage) of the seller adds a video');
reset role;
select is((select scope::text || '/' || coalesce(slot::text, '-') || '/' || review_status || '/' || (seller_organization_id = :'org'::uuid)
             from public.media_videos where id = current_setting('t.v1')::uuid),
  'marketplace/-/pending/true', 'B7. it belongs to the gallery of the seller organization (no slot of its own) and starts pending');
select is((select video_id::text from public.marketplace_product_videos where product_id = current_setting('t.p')::uuid),
  current_setting('t.v1'), 'B7b. uploading from the product page also uses it on that product');
select is((select count(*)::int from public.marketplace_video_events where video_id = current_setting('t.v1')::uuid and action = 'added'),
  1, 'B8. the trail records it');

-- ===========================================================================
-- C. Limits
-- ===========================================================================
set local role authenticated;
set local request.jwt.claims = :'c_hana';
select throws_ok(format($q$select public.video_upload_begin('marketplace', %L, 'Tour', 'video/x-msvideo', 1000)$q$, current_setting('t.p')),
  '22023', 'unsupported video type', 'C1. only mp4, mov and webm');
select throws_ok(format($q$select public.video_upload_begin('marketplace', %L, 'Tour', 'video/mp4', 104857601)$q$, current_setting('t.p2')),
  '22023', 'video is larger than the limit for this place', 'C2. the site-wide 100 MB cap applies (the product place)');
select throws_ok(format($q$select public.video_upload_begin('marketplace', %L, 'Second', 'video/mp4', 1000)$q$, current_setting('t.p')),
  '23514', 'mp:too_many_videos', 'C3. a product has one video (the owner decision of 2026-12-08)');
-- the second product (no video yet): the 100 MB boundary and the lowered admin limit
select lives_ok(format($q$select set_config('t.v2', public.video_upload_begin('marketplace', %L, 'Exactly 100 MB', 'video/mp4', 104857600)::text, true)$q$, current_setting('t.p2')),
  'C4. exactly 100 MB is accepted');
select lives_ok(format($q$select public.video_delete(%L)$q$, current_setting('t.v2')), 'C5. deleting frees the slot');
reset role;
select set_config('t.lim', (select max_bytes::text from public.media_limits where kind = 'video' and place = 'product'), true);
update public.media_limits set max_bytes = 1048576 where kind = 'video' and place = 'product';
set local role authenticated;
set local request.jwt.claims = :'c_hana';
select throws_ok(format($q$select public.video_upload_begin('marketplace', %L, 'Big', 'video/mp4', 2097152)$q$, current_setting('t.p2')),
  '22023', 'video is larger than the limit for this place', 'C7. the lowered admin limit is enforced');
reset role;
update public.media_limits set max_bytes = current_setting('t.lim')::bigint where kind = 'video' and place = 'product';
set local role authenticated;
set local request.jwt.claims = :'c_hana';
select lives_ok(format($q$select set_config('t.v3', public.video_upload_begin('marketplace', %L, 'Third again', 'video/mp4', 3000)::text, true)$q$, current_setting('t.p2')),
  'C8. the freed slot is reused');
reset role;
select is((select count(*)::int from public.marketplace_product_videos
            where product_id = current_setting('t.p2')::uuid and video_id = current_setting('t.v3')::uuid), 1, 'C9. ...and is used on the product again');

-- An archived product takes no new video (its slot is free here: delete the video first).
select set_config('t.arch', (select status from public.marketplace_products where id = current_setting('t.p2')::uuid), true);
update public.marketplace_products set status = 'archived' where id = current_setting('t.p2')::uuid;
update public.media_videos set state = 'deleted', deleted_at = now() where id = current_setting('t.v3')::uuid;
set local role authenticated;
set local request.jwt.claims = :'c_hana';
select throws_ok(format($q$select public.video_upload_begin('marketplace', %L, 'Archived', 'video/mp4', 1000)$q$, current_setting('t.p2')),
  '22023', 'mp:product_archived', 'C10. an archived product takes no new video');
reset role;
update public.marketplace_products set status = current_setting('t.arch') where id = current_setting('t.p2')::uuid;
set local role authenticated;
set local request.jwt.claims = :'c_hana';
select lives_ok(format($q$select set_config('t.v3', public.video_upload_begin('marketplace', %L, 'Restored', 'video/mp4', 1000)::text, true)$q$, current_setting('t.p2')),
  'C11. restored, the product takes a video again');
reset role;

-- ===========================================================================
-- D. Review
-- ===========================================================================
set local role authenticated;
set local request.jwt.claims = :'c_staff';
select throws_ok(format($q$select public.admin_marketplace_video_review(%L, 'approve', null, null, null)$q$, current_setting('t.v1')),
  '22023', 'mp:video_not_ready', 'D1. a video still uploading cannot be judged');
reset role;
-- The worker finishes the first video.
update public.media_videos set state = 'ready', revision = :'rev', renditions = '{360p,720p}', duration_seconds = 12.5,
  width = 1280, height = 720, has_poster = true, uploaded_at = now(), ready_at = now()
 where id = current_setting('t.v1')::uuid;

set local role authenticated;
set local request.jwt.claims = :'c_hana';
select throws_ok(format($q$select public.admin_marketplace_video_review(%L, 'approve', null, null, null)$q$, current_setting('t.v1')),
  '42501', 'mp:not_permitted', 'D2. the seller cannot approve its own video');
select throws_ok($q$select public.admin_marketplace_pending_videos(10)$q$, '42501', 'mp:not_permitted', 'D3. nor read the review queue');
select is((select review_status from public.marketplace_product_video_list(current_setting('t.p')::uuid) where id = current_setting('t.v1')::uuid), 'pending',
  'D4. the seller sees the video as pending');
select throws_ok($q$select review_reason from public.media_videos limit 1$q$, '42501', null,
  'D5. the internal reason column is refused to the seller');
set local request.jwt.claims = :'c_sara';
select throws_ok(format($q$select * from public.marketplace_product_video_list(%L)$q$, current_setting('t.p')), '42501', 'mp:not_permitted',
  'D5b. a sales-only member cannot list the videos');
set local request.jwt.claims = :'c_hana';
set local request.jwt.claims = :'c_staff';
select is((select pending_count::int from public.admin_marketplace_pending_videos(10) where product_id = current_setting('t.p')::uuid),
  1, 'D6. the reviewer queue lists the product with one finished video waiting');
select throws_ok(format($q$select public.admin_marketplace_video_review(%L, 'maybe', null, null, null)$q$, current_setting('t.v1')),
  '22023', 'mp:decision_invalid', 'D7. unknown decisions are refused');
select throws_ok(format($q$select public.admin_marketplace_video_review(%L, 'reject', '  ', 'م', 'm')$q$, current_setting('t.v1')),
  '22023', 'mp:reason_required', 'D8. a rejection needs the internal reason');
select throws_ok(format($q$select public.admin_marketplace_video_review(%L, 'reject', 'blurry', 'م', null)$q$, current_setting('t.v1')),
  '22023', 'mp:message_required', 'D9. ...and the message in both languages');
select lives_ok(format($q$select public.admin_marketplace_video_review(%L, 'reject', 'blurry footage', 'الفيديو غير واضح', 'The video is blurry')$q$, current_setting('t.v1')),
  'D10. the reviewer rejects with reason and AR/EN message');
select is((select review_status || '/' || review_reason from public.admin_marketplace_product_videos(current_setting('t.p')::uuid) where id = current_setting('t.v1')::uuid),
  'rejected/blurry footage', 'D11. the reviewer sees the internal reason');
reset role;
select is((select count(*)::int from public.notifications where event_type = 'marketplace.product.rejected'
             and subject_id = current_setting('t.p')::uuid and recipient_user_id = :'hana'::uuid), 1,
  'D11b. the seller manager is notified of the rejection, in-app');
set local role authenticated;
set local request.jwt.claims = :'c_hana';
select is((select review_status || '/' || review_message_en || '/' || review_message_ar from public.marketplace_product_video_list(current_setting('t.p')::uuid) where id = current_setting('t.v1')::uuid),
  'rejected/The video is blurry/الفيديو غير واضح', 'D12. the seller sees the status and both messages');
set local request.jwt.claims = :'c_staff';
select lives_ok(format($q$select public.admin_marketplace_video_review(%L, 'approve', null, null, null)$q$, current_setting('t.v1')),
  'D13. a rejected video can be approved later');
reset role;
select is((select review_status || '/' || coalesce(review_reason, '-') || '/' || coalesce(review_message_en, '-') from public.media_videos where id = current_setting('t.v1')::uuid),
  'approved/-/-', 'D14. approval clears the rejection texts');
select is((select string_agg(action, ',' order by sequence) from public.marketplace_video_events where video_id = current_setting('t.v1')::uuid),
  'added,linked,rejected,approved', 'D15. every decision is in the trail, in order');
select is((select detail ->> 'reason' from public.marketplace_video_events where video_id = current_setting('t.v1')::uuid and action = 'rejected'),
  'blurry footage', 'D16. the trail keeps the internal reason');

-- ===========================================================================
-- E. Edge decision
-- ===========================================================================
select ok(pg_temp.edge(current_setting('t.v1')::uuid, :'hana', :'s_hana', null, :exp) is not null,
  'E1. the seller manager may play it');
select ok(pg_temp.edge(current_setting('t.v1')::uuid, :'staff', :'s_staff', null, :exp) is not null,
  'E2. a product reviewer may play it');
select ok(pg_temp.edge(current_setting('t.v1')::uuid, :'sara', :'s_sara', null, :exp) is null,
  'E3. a sales-only member of the seller may not');
select ok(pg_temp.edge(current_setting('t.v1')::uuid, :'pro', :'s_pro', null, :exp) is null,
  'E4. an outsider may not');
select ok(pg_temp.edge(current_setting('t.v1')::uuid, null, null, null, null) is null,
  'E5. anonymous delivery is refused while the product is a draft');
-- buyers: an approved video of a PUBLISHED product of a public seller is public (20261208120001)
-- the publication gate (a trigger) is not under test here: switch it off for this one fixture update
set local session_replication_role = replica;
update public.marketplace_products set status = 'published', published_at = now() where id = current_setting('t.p')::uuid;
set local session_replication_role = origin;
select is((select review_status from public.media_videos where id = current_setting('t.v1')::uuid), 'approved', 'E5a. the video was approved by the reviewer');
select ok((pg_temp.edge(current_setting('t.v1')::uuid, null, null, null, null) ->> 'public')::boolean,
  'E5b. once the product is published, the approved video is delivered to anyone');
select is((select count(*)::int from public.marketplace_public_video((select slug from public.marketplace_products where id = current_setting('t.p')::uuid))), 1,
  'E5c. the product page is offered that video');
update public.media_videos set review_status = 'pending' where id = current_setting('t.v1')::uuid;
select ok(pg_temp.edge(current_setting('t.v1')::uuid, null, null, null, null) is null,
  'E5d. back in review (a rename), it is hidden from buyers again');
update public.media_videos set review_status = 'approved' where id = current_setting('t.v1')::uuid;
set local session_replication_role = replica;
update public.marketplace_products set status = 'draft', published_at = null where id = current_setting('t.p')::uuid;
set local session_replication_role = origin;
select is((select count(*)::int from public.marketplace_public_video((select slug from public.marketplace_products where id = current_setting('t.p')::uuid))), 0,
  'E5e. a draft product offers no video');
select ok(has_function_privilege('service_role', 'public.marketplace_public_video(text)', 'execute')
  and not has_function_privilege('anon', 'public.marketplace_public_video(text)', 'execute')
  and not has_function_privilege('authenticated', 'public.marketplace_public_video(text)', 'execute'),
  'E5f. the public video reference is for the server only');
-- five media in all: a video plus four images fill the product; the fifth image is refused
insert into public.marketplace_product_images (product_id, object_key, sort_order, is_primary, status, upload_state)
select current_setting('t.p2')::uuid, 'orgs/b/products/slots/extra-' || g || '.webp', g, g = 1, 'pending', 'confirmed' from generate_series(1, 4) g;
select throws_ok($q$insert into public.marketplace_product_images (product_id, object_key, sort_order, is_primary, status, upload_state)
  values (current_setting('t.p2')::uuid, 'orgs/b/products/slots/extra-5.webp', 5, false, 'pending', 'confirmed')$q$, '23514', 'mp:too_many_images',
  'E5g. one video and four images fill the five media slots');
select ok(pg_temp.edge(current_setting('t.v3')::uuid, :'hana', :'s_hana', null, :exp) is null,
  'E6. a video that is not ready is never delivered');

-- ===========================================================================
-- F. Lifecycle
-- ===========================================================================
set local role authenticated;
set local request.jwt.claims = :'c_sara';
select throws_ok(format($q$select public.video_update(%L, 'Hacked')$q$, current_setting('t.v1')),
  '42501', 'video not found', 'F1. a sales-only member cannot rename');
set local request.jwt.claims = :'c_hana';
select lives_ok(format($q$select public.video_update(%L, 'Front view v2')$q$, current_setting('t.v1')), 'F2. the manager renames an approved video');
reset role;
select is((select title || '/' || review_status || '/' || (reviewed_at is null) from public.media_videos where id = current_setting('t.v1')::uuid),
  'Front view v2/pending/true', 'F3. the new title sends it back to review');
select is((select count(*)::int from public.marketplace_video_events where video_id = current_setting('t.v1')::uuid and action = 'renamed'), 1,
  'F4. the rename is in the trail');

-- ===========================================================================
-- G. The gallery owns the video, products use it
-- ===========================================================================
set local role authenticated;
set local request.jwt.claims = :'c_sara';
select throws_ok($q$select public.marketplace_gallery_video_begin('9c000000-cccc-4ccc-8ccc-000000000001', 'Gallery tour', 'video/mp4', 1000)$q$,
  '42501', 'mp:not_permitted', 'G1. a sales-only member cannot upload into the gallery');
select throws_ok($q$select * from public.marketplace_gallery_video_list('9c000000-cccc-4ccc-8ccc-000000000001')$q$,
  '42501', 'mp:not_permitted', 'G2. nor list it');
set local request.jwt.claims = :'c_hana';
select lives_ok($q$select set_config('t.g1', public.marketplace_gallery_video_begin('9c000000-cccc-4ccc-8ccc-000000000001', 'Gallery tour', 'video/mp4', 1000)::text, true)$q$,
  'G3. the owner uploads a video into the gallery, with no product');
select is((select count(*)::int from public.marketplace_gallery_video_list('9c000000-cccc-4ccc-8ccc-000000000001')
            where id = current_setting('t.g1')::uuid and product_ids = '{}'), 1, 'G4. it is listed, used by no product');
select lives_ok(format($q$select public.marketplace_product_video_set(%L, %L)$q$, current_setting('t.p2'), current_setting('t.g1')),
  'G5. a product uses it (replacing the video it had)');
select lives_ok(format($q$select public.marketplace_product_video_set(%L, %L)$q$, current_setting('t.p'), current_setting('t.g1')),
  'G6. a second product uses the SAME video: one stored file for both');
select is((select array_length(product_ids, 1) from public.marketplace_gallery_video_list('9c000000-cccc-4ccc-8ccc-000000000001') where id = current_setting('t.g1')::uuid),
  2, 'G7. the gallery shows it is used on two products');
select throws_ok(format($q$select public.marketplace_product_video_set(%L, %L)$q$, current_setting('t.p'), '00000000-0000-4000-8000-0000000000ff'),
  '42501', 'mp:not_found', 'G8. an unknown video is refused');
set local request.jwt.claims = :'c_sara';
select throws_ok(format($q$select public.marketplace_product_video_set(%L, %L)$q$, current_setting('t.p'), current_setting('t.g1')),
  '42501', 'mp:not_permitted', 'G9. a sales-only member cannot choose the video of a product');
set local request.jwt.claims = :'c_hana';
select lives_ok(format($q$select public.marketplace_product_video_clear(%L)$q$, current_setting('t.p2')), 'G10. a product lets go of the video');
select is((select count(*)::int from public.media_videos where id = current_setting('t.g1')::uuid and state <> 'deleted'), 1,
  'G11. ...the video stays in the gallery');
select lives_ok(format($q$select public.marketplace_product_video_set(%L, %L)$q$, current_setting('t.p2'), current_setting('t.g1')),
  'G12. and can be used again');
reset role;
-- one review for the file, wherever it is used
update public.media_videos set state = 'ready', revision = :'rev', renditions = '{360p}', duration_seconds = 3, width = 640, height = 360,
  has_poster = false, uploaded_at = now(), ready_at = now() where id = current_setting('t.g1')::uuid;
set local role authenticated;
set local request.jwt.claims = :'c_staff';
select is((select used_by::int from public.admin_marketplace_video_queue(10) where video_id = current_setting('t.g1')::uuid), 2,
  'G13. the reviewer queue lists the video once, with the number of products using it');
select lives_ok(format($q$select public.admin_marketplace_video_review(%L, 'approve', null, null, null)$q$, current_setting('t.g1')),
  'G14. one approval covers every product');
reset role;
set local session_replication_role = replica;
update public.marketplace_products set status = 'published', published_at = now() where id = current_setting('t.p2')::uuid;
set local session_replication_role = origin;
select ok((pg_temp.edge(current_setting('t.g1')::uuid, null, null, null, null) ->> 'public')::boolean,
  'G15. once ANY product that uses it is published (by a public seller), buyers get the approved video');
select is((select count(*)::int from public.marketplace_public_video((select slug from public.marketplace_products where id = current_setting('t.p2')::uuid))), 1,
  'G16. ...the published product offers it');
set local session_replication_role = replica;
update public.marketplace_products set status = 'draft', published_at = null where id = current_setting('t.p2')::uuid;
set local session_replication_role = origin;
set local role authenticated;
set local request.jwt.claims = :'c_hana';
select lives_ok(format($q$select public.video_delete(%L)$q$, current_setting('t.g1')), 'G17. deleting from the gallery...');
reset role;
select is((select count(*)::int from public.marketplace_product_videos where video_id = current_setting('t.g1')::uuid), 0,
  'G18. ...removes the video from every product that used it');
select ok(pg_temp.edge(current_setting('t.g1')::uuid, :'hana', :'s_hana', null, :exp) is null, 'G19. and delivery stops at once');
-- an abandoned upload does not hold the product's slot, whoever started it
set local role authenticated;
set local request.jwt.claims = :'c_hana';
select lives_ok(format($q$select set_config('t.g2', public.video_upload_begin('marketplace', %L, 'Abandoned', 'video/mp4', 1000)::text, true)$q$, current_setting('t.p2')),
  'G20. a product takes a new video');
select throws_ok(format($q$select public.video_upload_begin('marketplace', %L, 'Second', 'video/mp4', 1000)$q$, current_setting('t.p2')),
  '23514', 'mp:too_many_videos', 'G21. while the upload is fresh the slot is held');
reset role;
update public.media_videos set upload_touched_at = now() - interval '25 hours' where id = current_setting('t.g2')::uuid;
set local role authenticated;
set local request.jwt.claims = :'c_hana';
select lives_ok(format($q$select public.video_upload_begin('marketplace', %L, 'Replacement', 'video/mp4', 1000)$q$, current_setting('t.p2')),
  'G22. once the upload expired, a replacement takes the slot');
reset role;

-- A suspended seller can no longer add, but can still remove its own video.
select set_config('app.marketplace_seller_write', 'on', true);
update public.marketplace_seller_accounts set status = 'suspended' where organization_id = :'org';
select set_config('app.marketplace_seller_write', 'off', true);
set local role authenticated;
set local request.jwt.claims = :'c_hana';
select throws_ok(format($q$select public.video_upload_begin('marketplace', %L, 'Late', 'video/mp4', 1000)$q$, current_setting('t.p')),
  '42501', 'mp:seller_not_enabled', 'F6. a suspended seller cannot add a video');
select lives_ok(format($q$select public.video_delete(%L)$q$, current_setting('t.v1')), 'F7. ...but can delete one');
reset role;
select is((select state::text from public.media_videos where id = current_setting('t.v1')::uuid), 'deleted', 'F8. the video is deleted');
select ok(pg_temp.edge(current_setting('t.v1')::uuid, :'hana', :'s_hana', null, :exp) is null, 'F9. delivery stops at once');
select is((select count(*)::int from public.marketplace_video_events where video_id = current_setting('t.v1')::uuid and action = 'deleted'), 1,
  'F10. the deletion is in the trail');
select throws_ok($q$update public.marketplace_video_events set action = 'added'$q$, null, null, 'F11. the trail is append-only');

select * from finish();
rollback;
