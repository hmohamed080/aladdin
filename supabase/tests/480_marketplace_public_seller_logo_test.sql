-- pgTAP: public seller logo reference (20261212090001_marketplace_public_seller_logo.sql)
--   A. SHAPE   - service role only, SECURITY DEFINER, empty search_path.
--   B. ANSWERS - a ready logo of a public seller is returned; pending / removed logos, an unknown slug and a
--                non-seller organization return nothing.
-- Fixtures (seed-pilot): showroom A 9c000000-...001 (owner 70000001), showroom B 91000005-...005.
create extension if not exists pgtap;

begin;
select plan(7);

select set_config('t.a', '9c000000-cccc-4ccc-8ccc-000000000001', true);
select set_config('t.b', '91000005-1111-4111-8111-000000000005', true);
select set_config('app.marketplace_seller_write', 'on', true);
insert into public.marketplace_seller_accounts (organization_id, status, approved_at)
values (current_setting('t.a')::uuid, 'approved', now())
on conflict (organization_id) do update set status = 'approved', approved_at = now();
select set_config('app.marketplace_seller_write', 'off', true);
update public.organizations set slug = 'logo-showroom-a' where id = current_setting('t.a')::uuid;
update public.organizations set slug = 'logo-showroom-b' where id = current_setting('t.b')::uuid;

select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = 'marketplace_public_seller_logo_ref'
             and p.prosecdef and exists (select 1 from unnest(p.proconfig) c where c = 'search_path=""')
             and has_function_privilege('service_role', p.oid, 'execute')
             and not has_function_privilege('anon', p.oid, 'execute') and not has_function_privilege('authenticated', p.oid, 'execute')), 1,
  'A1. the logo reference is SECURITY DEFINER with an empty search_path and granted to service_role only');

select is((select count(*)::int from public.marketplace_public_seller_logo_ref('logo-showroom-a')), 0, 'B1. no logo set: no row');

insert into public.organization_images (id, organization_id, object_key, content_type, state, created_by)
values ('aaaaaaaa-0000-4000-8000-000000000001', current_setting('t.a')::uuid,
        current_setting('t.a') || '/aaaaaaaa-0000-4000-8000-0000000000a1.png', 'image/png', 'pending', '70000001-0000-4000-8000-000000000001');
update public.organizations set logo_media_id = 'aaaaaaaa-0000-4000-8000-000000000001' where id = current_setting('t.a')::uuid;
select is((select count(*)::int from public.marketplace_public_seller_logo_ref('logo-showroom-a')), 0, 'B2. a pending image is never public');

-- synthetic media receipt: app.require_verified_media refuses a 'ready' object without one
insert into public.media_storage_locations (namespace, object_key, owner_user_id, organization_id, provider, content_type, size_bytes, sha256, verified_at)
values ('organization', current_setting('t.a') || '/aaaaaaaa-0000-4000-8000-0000000000a1.png', '70000001-0000-4000-8000-000000000001', current_setting('t.a')::uuid, 'supabase', 'image/png', 100, repeat('a', 64), now());
update public.organization_images set state = 'ready' where id = 'aaaaaaaa-0000-4000-8000-000000000001';
select is((select content_type from public.marketplace_public_seller_logo_ref('logo-showroom-a')), 'image/png', 'B3. a ready logo of an enabled seller is returned');

select is((select count(*)::int from public.marketplace_public_seller_logo_ref('no-such-showroom')), 0, 'B4. an unknown slug returns nothing');
select is((select count(*)::int from public.marketplace_public_seller_logo_ref('Bad Slug!')), 0, 'B5. a malformed slug returns nothing');

-- synthetic media receipt: app.require_verified_media refuses a 'ready' object without one
insert into public.media_storage_locations (namespace, object_key, owner_user_id, organization_id, provider, content_type, size_bytes, sha256, verified_at)
values ('organization', current_setting('t.b') || '/bbbbbbbb-0000-4000-8000-0000000000b1.png', '71000005-0000-4000-8000-000000000005', current_setting('t.b')::uuid, 'supabase', 'image/png', 100, repeat('a', 64), now());
insert into public.organization_images (id, organization_id, object_key, content_type, state, created_by)
values ('bbbbbbbb-0000-4000-8000-000000000001', current_setting('t.b')::uuid,
        current_setting('t.b') || '/bbbbbbbb-0000-4000-8000-0000000000b1.png', 'image/png', 'ready', '71000005-0000-4000-8000-000000000005');
update public.organizations set logo_media_id = 'bbbbbbbb-0000-4000-8000-000000000001' where id = current_setting('t.b')::uuid;
select is((select count(*)::int from public.marketplace_public_seller_logo_ref('logo-showroom-b')), 0, 'B6. an organization that is not an enabled seller never shows its logo');

select * from finish();
rollback;
