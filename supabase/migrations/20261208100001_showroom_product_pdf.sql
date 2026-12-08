-- migration-policy: destructive-reviewed - the only drop is marketplace_seller_gallery_list(uuid,text,integer,integer), added one day earlier by the gallery release (PR #366); it is re-created in the same atomic migration with one extra trailing parameter that has a default (p_kind), so the old application's four-argument call still resolves and returns images as before; the other statements only replace function bodies and widen CHECK constraints.
-- Showroom product PDF (docs/decisions/ADR-0035-showroom-product-pdf.md).
--
-- A product may carry ONE optional PDF (a catalogue, a data sheet) that buyers open from the Marketplace. It is a
-- separate record from the images and does not use the five media slots.
--   * A PDF is a gallery file of kind 'pdf' (ADR-0034): uploaded from the product form or straight to the gallery,
--     stored once, living there until the seller deletes it from the gallery.
--   * `marketplace_product_pdfs` links a product to its PDF (one row per product).
--   * The size limit is its own admin setting (media_limits kind 'pdf', place 'marketplace'), 10 MB by default.
--   * The stored bytes are verified (a real, non-empty, unencrypted PDF) before the file is confirmed; after that the
--     buyer sees it as soon as the product is published and the seller is enabled (owner decision 2026-12-08: no
--     separate admin review of PDFs).

-- ---------------------------------------------------------------------------
-- 1. The PDF size limit is an admin setting like the others
-- ---------------------------------------------------------------------------
alter table public.media_limits drop constraint media_limits_place_ck;
alter table public.media_limits drop constraint media_limits_ceiling_ck;
alter table public.media_limits add constraint media_limits_place_ck check (
  (kind = 'image' and place in ('avatar', 'organization', 'portfolio', 'certificate', 'product', 'request', 'verification', 'marketplace'))
  or (kind = 'video' and place in ('portfolio', 'product'))
  or (kind = 'pdf' and place in ('marketplace')));
alter table public.media_limits add constraint media_limits_ceiling_ck check (
  (kind = 'image' and max_bytes between 102400 and 20971520 and default_bytes between 102400 and 20971520)
  or (kind = 'video' and max_bytes between 1048576 and 1073741824 and default_bytes between 1048576 and 1073741824)
  or (kind = 'pdf' and max_bytes between 102400 and 26214400 and default_bytes between 102400 and 26214400));
insert into public.media_limits (kind, place, max_bytes, default_bytes) values ('pdf', 'marketplace', 10485760, 10485760);

create or replace function public.admin_media_limit_set(p_kind text, p_place text, p_max_bytes bigint, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor   uuid := (select auth.uid());
  v_old     bigint;
  v_ceiling bigint;
  v_floor   bigint;
begin
  if v_actor is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if not app.has_admin_permission('media_limits.manage') then
    raise exception 'permission media_limits.manage is required' using errcode = '42501';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) not between 3 and 500 then
    raise exception 'a reason of 3-500 characters is required' using errcode = '22023';
  end if;
  select max_bytes into v_old from public.media_limits where kind = p_kind and place = p_place for update;
  if not found then
    raise exception 'unknown place' using errcode = '22023';
  end if;
  v_ceiling := case p_kind when 'image' then 20971520 when 'pdf' then 26214400 else 1073741824 end;
  v_floor   := case p_kind when 'image' then 102400 when 'pdf' then 102400 else 1048576 end;
  if p_max_bytes is null or p_max_bytes > v_ceiling then
    raise exception 'the limit exceeds the platform ceiling' using errcode = '22023', detail = v_ceiling::text;
  end if;
  if p_max_bytes < v_floor then
    raise exception 'the limit is below the minimum' using errcode = '22023', detail = v_floor::text;
  end if;
  if p_max_bytes = v_old then
    return jsonb_build_object('kind', p_kind, 'place', p_place, 'max_bytes', v_old, 'changed', false);
  end if;
  update public.media_limits set max_bytes = p_max_bytes, updated_at = now(), updated_by = v_actor
   where kind = p_kind and place = p_place;
  insert into public.media_limit_events (kind, place, old_bytes, new_bytes, actor_id, reason)
  values (p_kind, p_place, v_old, p_max_bytes, v_actor, btrim(p_reason));
  return jsonb_build_object('kind', p_kind, 'place', p_place, 'max_bytes', p_max_bytes, 'changed', true);
end;
$$;

create or replace function public.media_limits_get()
returns table (kind text, place text, max_bytes bigint, default_bytes bigint, ceiling_bytes bigint, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select l.kind, l.place, l.max_bytes, l.default_bytes,
         case l.kind when 'image' then 20971520::bigint when 'pdf' then 26214400::bigint else 1073741824::bigint end,
         l.updated_at
    from public.media_limits l
   order by l.kind, l.place;
$$;

-- The verification receipt: a marketplace PDF is checked against the PDF limit; every other upload keeps the image limit
-- (verification documents that are PDFs have always used their place's image limit).
create or replace function public.media_storage_attest(p_namespace text,p_key text,p_owner uuid,
  p_provider text,p_size bigint,p_content_type text,p_sha256 text)
returns void language plpgsql security definer set search_path='' as $$
declare m jsonb; v_limit bigint; v_existing public.media_storage_locations;
begin
  m := app.media_metadata(p_namespace,p_key);
  v_limit := coalesce(
    case when p_content_type = 'application/pdf' then app.media_limit_bytes('pdf', p_namespace) end,
    app.media_limit_bytes('image', p_namespace), 0);
  if m is null or p_owner is null or p_size is null or p_sha256 is null or p_content_type is null
    or (m->>'owner')::uuid<>p_owner or m->>'state'<>'pending'
    or m->>'contentType'<>p_content_type or p_size<=0 or p_size>v_limit
    or p_sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid verification receipt' using errcode='42501';
  end if;
  select * into v_existing from public.media_storage_locations
    where namespace=p_namespace and object_key=p_key for update;
  if not found or v_existing.provider<>p_provider or v_existing.owner_user_id<>p_owner then
    raise exception 'missing provider reservation' using errcode='42501';
  end if;
  if v_existing.verified_at is not null and
    (v_existing.sha256<>p_sha256 or v_existing.size_bytes<>p_size) then
    raise exception 'immutable receipt conflict' using errcode='42501';
  end if;
  -- a reservation that stopped counting (abandoned) must fit the storage quota again when it is confirmed late
  -- (kept from 20261126110001_upload_limits_release_and_exemptions.sql)
  if v_existing.verified_at is null and v_existing.created_at <= now() - app.upload_abandon_after()
    and not app.upload_exempt(p_owner, v_existing.organization_id)
    and (app.upload_used_bytes(p_owner, null) + p_size
           > (select storage_quota_mb::bigint * 1048576 from public.upload_limit_settings)
         or (v_existing.organization_id is not null and app.upload_used_bytes(null, v_existing.organization_id) + p_size
           > (select storage_quota_mb::bigint * 1048576 from public.upload_limit_settings))) then
    raise exception 'upload quota exceeded' using errcode='54000';
  end if;
  update public.media_storage_locations set size_bytes=p_size,sha256=p_sha256,verified_at=now()
    where namespace=p_namespace and object_key=p_key;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. A gallery file may be a PDF
-- ---------------------------------------------------------------------------
alter table public.marketplace_gallery_files drop constraint ck_marketplace_gallery_kind;
alter table public.marketplace_gallery_files drop constraint ck_marketplace_gallery_mime;
alter table public.marketplace_gallery_files add constraint ck_marketplace_gallery_kind check (kind in ('image', 'pdf'));
alter table public.marketplace_gallery_files add constraint ck_marketplace_gallery_mime check (
  mime_type is null
  or (kind = 'image' and mime_type in ('image/jpeg', 'image/png', 'image/webp'))
  or (kind = 'pdf' and mime_type = 'application/pdf'));

-- ---------------------------------------------------------------------------
-- 3. One PDF per product
-- ---------------------------------------------------------------------------
create table public.marketplace_product_pdfs (
  product_id uuid        primary key references public.marketplace_products (id) on delete cascade,
  file_id    uuid        not null references public.marketplace_gallery_files (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index ix_marketplace_product_pdfs_file on public.marketplace_product_pdfs (file_id);
alter table public.marketplace_product_pdfs enable row level security;
revoke all on public.marketplace_product_pdfs from anon, authenticated;
comment on table public.marketplace_product_pdfs is
  'The optional PDF of a product (one per product): a link to a gallery file of kind pdf. RLS on, no policy and no grant: access only through the SECURITY DEFINER functions.';

-- ---------------------------------------------------------------------------
-- 4. Upload straight to the gallery: images and PDFs
-- ---------------------------------------------------------------------------
create or replace function public.marketplace_gallery_file_request_upload(p_organization_id uuid, p_content_type text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid;
  v_ext   text;
  v_kind  text;
  v_id    uuid := gen_random_uuid();
  v_key   text;
  v_open  integer;
  v_fresh integer;
begin
  v_uid := app.marketplace_assert_seller_writer(p_organization_id);
  v_ext := case p_content_type when 'image/jpeg' then 'jpg' when 'image/png' then 'png' when 'image/webp' then 'webp'
                               when 'application/pdf' then 'pdf' end;
  if v_ext is null then
    raise exception 'mp:image_type_invalid' using errcode = '22023';
  end if;
  v_kind := case when p_content_type = 'application/pdf' then 'pdf' else 'image' end;

  -- keys issued but never uploaded to within their hour are withdrawn (the abandoned upload stops counting in the database)
  update public.marketplace_gallery_files set upload_state = 'deleting'
   where organization_id = p_organization_id and upload_state = 'awaiting_upload' and created_at < now() - interval '1 hour';

  select count(*) into v_open from public.marketplace_gallery_files
   where organization_id = p_organization_id and upload_state <> 'deleting';
  -- safety bound on the library size (the admin-set gallery size comes later); a Super Admin exemption lifts it
  if v_open >= 2000 and not app.upload_exempt(v_uid, p_organization_id) then
    raise exception 'mp:too_many_images' using errcode = '23514';
  end if;
  select count(*) into v_fresh from public.marketplace_gallery_files
   where organization_id = p_organization_id and upload_state = 'awaiting_upload';
  if v_fresh >= 10 and not app.upload_exempt(v_uid, p_organization_id) then
    raise exception 'mp:too_many_pending_uploads' using errcode = '23514';
  end if;
  -- no private hourly or storage quota here: the central reservation applies the admin settings and the exemptions

  -- <organization>/<file>/<file>.<ext>: the same three-UUID shape as a product image key
  v_key := p_organization_id::text || '/' || v_id::text || '/' || v_id::text || '.' || v_ext;
  insert into public.marketplace_gallery_files (id, organization_id, kind, object_key, mime_type, upload_state, created_by)
  values (v_id, p_organization_id, v_kind, v_key, p_content_type, 'awaiting_upload', v_uid);
  return jsonb_build_object('file_id', v_id, 'object_key', v_key);
end;
$$;

-- Deleting a file from the gallery also unlinks it from the products that carry it as their PDF.
create or replace function public.marketplace_gallery_file_remove(p_file_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  f public.marketplace_gallery_files;
  r record;
begin
  select * into f from public.marketplace_gallery_files where id = p_file_id for update;
  if not found then
    raise exception 'mp:not_found' using errcode = '42501';
  end if;
  perform app.marketplace_assert_seller_writer(f.organization_id);
  if f.upload_state = 'deleting' then
    return f.object_key;  -- a retry of an already-marked removal changes nothing
  end if;
  -- each product row goes through the normal removal (main image hand-over, shelf rule); the gallery still holds the
  -- file at this point, so every row is only forgotten and nothing is deleted yet
  for r in select i.id from public.marketplace_product_images i
            join public.marketplace_products p on p.id = i.product_id and p.seller_organization_id = f.organization_id
           where i.object_key = f.object_key and i.upload_state = 'confirmed' order by i.created_at loop
    perform public.marketplace_seller_image_remove(r.id);
  end loop;
  delete from public.marketplace_product_pdfs where file_id = f.id;
  update public.marketplace_gallery_files set upload_state = 'deleting' where id = f.id;
  return f.object_key;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. The gallery list: one kind at a time (images by default), PDFs list the products that carry them
-- ---------------------------------------------------------------------------
drop function public.marketplace_seller_gallery_list(uuid, text, integer, integer);
create function public.marketplace_seller_gallery_list(
  p_organization_id uuid,
  p_query text default null,
  p_limit integer default 60,
  p_offset integer default 0,
  p_kind text default 'image')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_limit  integer := least(greatest(coalesce(p_limit, 60), 1), 100);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  v_kind   text := case when p_kind = 'pdf' then 'pdf' else 'image' end;
  -- LIKE wildcards typed by the seller are literal characters, not patterns
  v_like   text := case when nullif(btrim(p_query), '') is null then null
                        else '%' || replace(replace(replace(btrim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%' end;
  v_total  integer;
  v_items  jsonb;
begin
  if not app.marketplace_can_manage_catalog(p_organization_id) then
    raise exception 'mp:not_found' using errcode = '42501';
  end if;

  with files as (
    select f.id, f.object_key, f.display_name, f.created_at,
           coalesce(jsonb_agg(jsonb_build_object('image_id', u.use_id, 'product_id', u.product_id, 'name_ar', u.name_ar, 'name_en', u.name_en)
                              order by u.created_at, u.use_id) filter (where u.use_id is not null), '[]'::jsonb) as uses,
           case when v_kind = 'pdf' or coalesce(bool_or(u.status = 'verified'), false) then 'verified' else 'pending' end as status,
           (v_like is null or coalesce(f.display_name, '') ilike v_like
            or coalesce(bool_or(u.name_ar ilike v_like or u.name_en ilike v_like), false)) as hit
      from public.marketplace_gallery_files f
      left join lateral (
        select i.id as use_id, p.id as product_id, p.name_ar, p.name_en, i.created_at, i.status
          from public.marketplace_product_images i
          join public.marketplace_products p on p.id = i.product_id and p.seller_organization_id = f.organization_id
         where f.kind = 'image' and i.object_key = f.object_key and i.upload_state = 'confirmed' and i.status <> 'rejected'
        union all
        select d.product_id, p.id, p.name_ar, p.name_en, d.created_at, 'verified'
          from public.marketplace_product_pdfs d
          join public.marketplace_products p on p.id = d.product_id and p.seller_organization_id = f.organization_id
         where f.kind = 'pdf' and d.file_id = f.id
      ) u on true
     where f.organization_id = p_organization_id and f.upload_state = 'confirmed' and f.kind = v_kind
     group by f.id
  ), shown as (
    select * from files where hit
  ), page as (
    select * from shown order by created_at desc, id limit v_limit offset v_offset
  )
  select (select count(*) from shown),
         coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'object_key', g.object_key, 'display_name', g.display_name,
                                                         'status', g.status, 'created_at', g.created_at, 'uses', g.uses)
                                    order by g.created_at desc, g.id) from page g), '[]'::jsonb)
    into v_total, v_items;

  return jsonb_build_object('total', v_total, 'items', v_items);
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Set, read and clear a product's PDF
-- ---------------------------------------------------------------------------
create or replace function public.marketplace_seller_pdf_set(p_product_id uuid, p_file_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
  f     public.marketplace_gallery_files;
begin
  select seller_organization_id into v_org from public.marketplace_products where id = p_product_id;
  if v_org is null then
    raise exception 'mp:not_found' using errcode = '42501';
  end if;
  perform app.marketplace_assert_seller_writer(v_org);
  select * into f from public.marketplace_gallery_files
   where id = p_file_id and organization_id = v_org and kind = 'pdf' for update;
  if not found or f.upload_state <> 'confirmed' then
    raise exception 'mp:image_not_found' using errcode = '42501';
  end if;
  insert into public.marketplace_product_pdfs (product_id, file_id) values (p_product_id, f.id)
  on conflict (product_id) do update set file_id = excluded.file_id, created_at = now();
  return jsonb_build_object('product_id', p_product_id, 'file_id', f.id, 'display_name', f.display_name);
end;
$$;

create or replace function public.marketplace_seller_pdf_get(p_product_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  select seller_organization_id into v_org from public.marketplace_products where id = p_product_id;
  if v_org is null or not app.marketplace_can_manage_catalog(v_org) then
    raise exception 'mp:not_found' using errcode = '42501';
  end if;
  return (select jsonb_build_object('file_id', f.id, 'display_name', f.display_name, 'object_key', f.object_key)
            from public.marketplace_product_pdfs d
            join public.marketplace_gallery_files f on f.id = d.file_id
           where d.product_id = p_product_id and f.upload_state = 'confirmed');
end;
$$;

create or replace function public.marketplace_seller_pdf_clear(p_product_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  select seller_organization_id into v_org from public.marketplace_products where id = p_product_id;
  if v_org is null then
    raise exception 'mp:not_found' using errcode = '42501';
  end if;
  perform app.marketplace_assert_seller_writer(v_org);
  delete from public.marketplace_product_pdfs where product_id = p_product_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. What the PUBLIC shop may serve: the PDF of a published product of an enabled seller (by the product page slug)
-- ---------------------------------------------------------------------------
create or replace function public.marketplace_public_pdf_ref(p_slug text)
returns table (object_key text, mime_type text, checksum_sha256 text, display_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select f.object_key, f.mime_type, f.checksum_sha256, f.display_name
  from public.marketplace_product_pdfs d
  join public.marketplace_gallery_files f on f.id = d.file_id
  join public.marketplace_products p on p.id = d.product_id
  join public.marketplace_product_types t on t.id = p.product_type_id and t.is_active
  join public.marketplace_categories c on c.id = t.category_id and c.is_active
  where p.slug = p_slug
    and f.kind = 'pdf' and f.upload_state = 'confirmed' and f.checksum_sha256 is not null
    and app.marketplace_media_verification_ready()
    and p.status = 'published'
    and app.marketplace_seller_is_enabled(p.seller_organization_id);
$$;

-- ---------------------------------------------------------------------------
-- 8. Grants
-- ---------------------------------------------------------------------------
revoke all on function
  public.marketplace_seller_gallery_list(uuid, text, integer, integer, text),
  public.marketplace_seller_pdf_set(uuid, uuid),
  public.marketplace_seller_pdf_get(uuid),
  public.marketplace_seller_pdf_clear(uuid),
  public.marketplace_public_pdf_ref(text)
  from public, anon, authenticated, service_role;
grant execute on function
  public.marketplace_seller_gallery_list(uuid, text, integer, integer, text),
  public.marketplace_seller_pdf_set(uuid, uuid),
  public.marketplace_seller_pdf_get(uuid),
  public.marketplace_seller_pdf_clear(uuid)
  to authenticated;
grant execute on function public.marketplace_public_pdf_ref(text) to service_role;
