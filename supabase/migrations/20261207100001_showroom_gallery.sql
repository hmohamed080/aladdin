-- Showroom gallery (docs/decisions/ADR-0034-showroom-gallery.md).
--
-- The gallery is the showroom's LIBRARY of files. A file lives there until the seller deletes it FROM THE GALLERY:
--   * an image uploaded from a product form is added to the gallery when it is confirmed;
--   * an image uploaded straight to the gallery (no product) is a gallery file with no product yet;
--   * a product shows a gallery file through its own image row (order, main image, alt text, review state) that points
--     at the SAME stored file: no copy, and the file counts once toward the storage quota (the quota is per stored key);
--   * removing an image from a product removes that row only; the file stays in the gallery;
--   * deleting a file from the gallery removes every product row showing it, then deletes the bytes (frees the space);
--   * a moderator rejecting an image rejects every row showing that file and retires the gallery file.
-- Existing confirmed images are moved into the gallery by the backfill below.
--
-- Uploads are the existing `marketplace` media namespace (ADR-0032): the new upload place (a gallery file with no
-- product) is registered in the central media functions, so it reserves quota, honours the hourly limits and releases
-- on failure like every other place.

-- ---------------------------------------------------------------------------
-- 1. The gallery files
-- ---------------------------------------------------------------------------
create table public.marketplace_gallery_files (
  id              uuid        primary key default gen_random_uuid(),
  organization_id uuid        not null references public.organizations (id),
  kind            text        not null default 'image',
  object_key      text        not null,
  display_name    text,
  mime_type       text,
  byte_size       bigint,
  checksum_sha256 text,
  upload_state    text        not null default 'awaiting_upload',
  created_by      uuid,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint ck_marketplace_gallery_kind check (kind in ('image')),
  constraint ck_marketplace_gallery_state check (upload_state in ('awaiting_upload', 'confirmed', 'deleting')),
  constraint ck_marketplace_gallery_name check (display_name is null or char_length(display_name) between 1 and 200),
  constraint ck_marketplace_gallery_mime check (mime_type is null or mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  constraint ck_marketplace_gallery_size check (byte_size is null or byte_size > 0),
  constraint ck_marketplace_gallery_checksum check (checksum_sha256 is null or checksum_sha256 ~ '^[0-9a-f]{64}$'),
  constraint ck_marketplace_gallery_object_key check (
    char_length(object_key) between 1 and 512
    and object_key !~ '^/' and object_key !~ '\.\.'
    and object_key !~ '^[a-zA-Z][a-zA-Z0-9+.-]*://' and object_key !~ '[?#]')
);
create unique index ux_marketplace_gallery_files_object_key on public.marketplace_gallery_files (object_key);
create index ix_marketplace_gallery_files_org on public.marketplace_gallery_files (organization_id, created_at desc);
create trigger set_marketplace_gallery_files_updated_at
  before update on public.marketplace_gallery_files
  for each row execute function app.set_updated_at();
alter table public.marketplace_gallery_files enable row level security;
revoke all on public.marketplace_gallery_files from anon, authenticated;
comment on table public.marketplace_gallery_files is
  'The showroom gallery: one row per stored file of a showroom, with its display name. Metadata only (object bytes live in R2, key only, never a URL). RLS on, no policy and no grant: access only through the SECURITY DEFINER gallery functions.';

alter table public.marketplace_product_images add column display_name text;
alter table public.marketplace_product_images
  add constraint ck_marketplace_images_display_name
  check (display_name is null or char_length(display_name) between 1 and 200);
comment on column public.marketplace_product_images.display_name is
  'Name shown under the image in the showroom gallery (the uploaded file name unless the seller renames it). Never shown to buyers.';

-- One file may be shown by several products, but only once per product.
drop index public.ux_marketplace_product_images_object_key;
create unique index ux_marketplace_product_images_product_object
  on public.marketplace_product_images (product_id, object_key);
create index ix_marketplace_product_images_object_key
  on public.marketplace_product_images (object_key);

-- Every confirmed, not rejected image of a showroom becomes a gallery file (once per stored file).
insert into public.marketplace_gallery_files
  (organization_id, kind, object_key, display_name, mime_type, byte_size, checksum_sha256, upload_state, created_by, created_at)
select distinct on (i.object_key) p.seller_organization_id, 'image', i.object_key, null, i.mime_type, i.byte_size, i.checksum_sha256,
       'confirmed', i.created_by, i.created_at
  from public.marketplace_product_images i
  join public.marketplace_products p on p.id = i.product_id
 where i.upload_state = 'confirmed' and i.status <> 'rejected'
 order by i.object_key, i.created_at;

-- ---------------------------------------------------------------------------
-- 2. Who still holds a stored file (a product row that shows it, or the gallery)
-- ---------------------------------------------------------------------------
create or replace function app.marketplace_key_held(p_key text, p_skip_image uuid default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.marketplace_product_images x
                  where x.object_key = p_key and x.id is distinct from p_skip_image
                    and x.upload_state not in ('awaiting_upload', 'deleting'))
      or exists (select 1 from public.marketplace_gallery_files f
                  where f.object_key = p_key and f.upload_state not in ('awaiting_upload', 'deleting'));
$$;
revoke all on function app.marketplace_key_held(text, uuid) from public, anon, authenticated, service_role;

-- A product row marked for removal while something still holds its file is only a share: forget it at once, keep the bytes.
create or replace function app.marketplace_image_shared_release()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- serialise per file: two removals at once must not both think the other still holds it
  perform pg_advisory_xact_lock(hashtextextended('mpimg:' || new.object_key, 0));
  if app.marketplace_key_held(new.object_key, new.id) then
    delete from public.marketplace_product_images where id = new.id;
  end if;
  return null;
end;
$$;
revoke all on function app.marketplace_image_shared_release() from public, anon, authenticated, service_role;

create trigger marketplace_image_shared_release
  after update of upload_state on public.marketplace_product_images
  for each row
  when (new.upload_state = 'deleting' and old.upload_state is distinct from 'deleting')
  execute function app.marketplace_image_shared_release();

-- ---------------------------------------------------------------------------
-- 3. The central media functions know the gallery as an upload place (ADR-0032 checklist)
-- ---------------------------------------------------------------------------
create or replace function app.marketplace_media_metadata(p_key text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('owner', i.created_by, 'organization', p.seller_organization_id, 'contentType', i.mime_type,
    'state', case i.upload_state when 'awaiting_upload' then 'pending' when 'confirmed' then 'ready' else 'deleted' end,
    'createdAt', i.created_at)
  from public.marketplace_product_images i join public.marketplace_products p on p.id = i.product_id
  where i.object_key = p_key
  union all
  select jsonb_build_object('owner', f.created_by, 'organization', f.organization_id, 'contentType', f.mime_type,
    'state', case f.upload_state when 'awaiting_upload' then 'pending' when 'confirmed' then 'ready' else 'deleted' end,
    'createdAt', f.created_at)
  from public.marketplace_gallery_files f
  where f.object_key = p_key
  union all
  select jsonb_build_object('owner', pr.created_by, 'organization', null, 'contentType', pr.mime_type,
    'state', case pr.upload_state when 'awaiting_upload' then 'pending' when 'confirmed' then 'ready' else 'deleted' end,
    'createdAt', pr.created_at)
  from public.marketplace_payment_proofs pr
  where pr.object_key = p_key
  union all
  select app.marketplace_return_evidence_metadata(p_key) where app.marketplace_return_evidence_metadata(p_key) is not null;
$$;

create or replace function app.marketplace_media_can_upload(p_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.marketplace_product_images i
    join public.marketplace_products p on p.id = i.product_id
    where i.object_key = p_key
      and i.upload_state = 'awaiting_upload'
      and i.created_at > now() - interval '1 hour'
      and app.marketplace_can_manage_catalog(p.seller_organization_id)
      and app.marketplace_seller_is_enabled(p.seller_organization_id))
  or exists (
    select 1 from public.marketplace_gallery_files f
    where f.object_key = p_key
      and f.upload_state = 'awaiting_upload'
      and f.created_at > now() - interval '1 hour'
      and app.marketplace_can_manage_catalog(f.organization_id)
      and app.marketplace_seller_is_enabled(f.organization_id))
  or exists (
    select 1 from public.marketplace_payment_proofs pr
    where pr.object_key = p_key and pr.upload_state = 'awaiting_upload'
      and pr.created_at > now() - interval '1 hour' and pr.created_by = (select auth.uid()))
  or exists (
    select 1 from public.marketplace_return_evidence e
    where e.object_key = p_key and e.upload_state = 'awaiting_upload'
      and e.created_at > now() - interval '1 hour' and e.created_by = (select auth.uid()));
$$;

create or replace function app.marketplace_media_can_read(p_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.marketplace_product_images i
    join public.marketplace_products p on p.id = i.product_id
    where i.object_key = p_key and i.upload_state = 'confirmed'
      and (app.is_org_member(p.seller_organization_id) or app.has_admin_permission('marketplace_media.moderate')))
  or exists (
    select 1 from public.marketplace_gallery_files f
    where f.object_key = p_key and f.upload_state = 'confirmed' and app.is_org_member(f.organization_id))
  or exists (
    -- a receipt: the buyer who uploaded it, and (once it is attached to an order) the showroom's order managers
    select 1 from public.marketplace_payment_proofs pr left join public.marketplace_orders o on o.id = pr.order_id
    where pr.object_key = p_key and pr.upload_state = 'confirmed'
      and (pr.created_by = (select auth.uid())
           -- the showroom's order managers, only while the showroom organization is live (the receipt metadata carries no organization)
           or (o.id is not null and app.marketplace_can_manage_orders(o.seller_organization_id)
               and exists (select 1 from public.organizations so where so.id = o.seller_organization_id and so.deleted_at is null))))
  or app.marketplace_complaint_admin_can_read(p_key)
  or app.marketplace_return_evidence_can_read(p_key);
$$;

-- The bytes of a key are deletable / listed for cleanup only while NOTHING holds it any more.
create or replace function app.marketplace_media_can_delete(p_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select ((exists (
    select 1 from public.marketplace_product_images i
    join public.marketplace_products p on p.id = i.product_id
    where i.object_key = p_key and i.upload_state in ('awaiting_upload', 'deleting')
      and app.marketplace_can_manage_catalog(p.seller_organization_id))
    or exists (
    select 1 from public.marketplace_gallery_files f
    where f.object_key = p_key and f.upload_state in ('awaiting_upload', 'deleting')
      and app.marketplace_can_manage_catalog(f.organization_id)))
    and not app.marketplace_key_held(p_key))
  or exists (
    select 1 from public.marketplace_payment_proofs pr
    where pr.object_key = p_key and pr.upload_state in ('awaiting_upload', 'deleting') and pr.created_by = (select auth.uid()))
  or exists (
    select 1 from public.marketplace_return_evidence e
    where e.object_key = p_key and e.upload_state in ('awaiting_upload', 'deleting') and e.created_by = (select auth.uid()));
$$;

create or replace function app.marketplace_media_cleanup_rows()
returns table (key text, owner uuid, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select i.object_key, i.created_by, i.created_at from public.marketplace_product_images i
  where i.created_by is not null
    and (i.upload_state = 'deleting' or (i.upload_state = 'awaiting_upload' and i.created_at < now() - interval '24 hours'))
    and not app.marketplace_key_held(i.object_key)
  union all
  select f.object_key, f.created_by, f.created_at from public.marketplace_gallery_files f
  where f.created_by is not null
    and (f.upload_state = 'deleting' or (f.upload_state = 'awaiting_upload' and f.created_at < now() - interval '24 hours'))
    and not app.marketplace_key_held(f.object_key)
  union all
  select pr.object_key, pr.created_by, pr.created_at from public.marketplace_payment_proofs pr
  where pr.upload_state = 'deleting'
     or (pr.upload_state = 'awaiting_upload' and pr.created_at < now() - interval '24 hours')
     or (pr.order_id is null and pr.created_at < now() - interval '24 hours')
  union all
  select e.object_key, e.created_by, e.created_at from public.marketplace_return_evidence e
  where e.upload_state = 'deleting'
     or (e.upload_state = 'awaiting_upload' and e.created_at < now() - interval '24 hours')
     or (e.return_id is null and e.created_at < now() - interval '24 hours');
$$;

-- ---------------------------------------------------------------------------
-- 4. Replaced functions (same signatures, same grants)
-- ---------------------------------------------------------------------------
-- The seller's removal from a PRODUCT (phase 1): while the gallery holds the file the row is only forgotten and the
-- key comes back empty, so nothing is deleted.
create or replace function public.marketplace_seller_image_remove(p_image_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  i          public.marketplace_product_images;
  v_org      uuid;
  v_uid      uuid;
  v_was_primary boolean;
  v_status   text;
  v_blockers text[];
begin
  select * into i from public.marketplace_product_images where id = p_image_id for update;
  if not found then
    raise exception 'mp:not_found' using errcode = '42501';
  end if;
  select seller_organization_id into v_org from public.marketplace_products where id = i.product_id;
  v_uid := app.marketplace_assert_seller_writer(v_org);

  -- a retry of an already-marked removal is not an error and changes nothing
  if i.upload_state = 'deleting' then
    return i.object_key;
  end if;

  v_was_primary := i.is_primary and i.variant_id is null;
  update public.marketplace_product_images
     set upload_state = 'deleting', status = 'rejected', is_primary = false
   where id = i.id;

  -- the primary image is replaced by the next confirmed product-level image
  if v_was_primary then
    update public.marketplace_product_images set is_primary = true
     where id = (select x.id from public.marketplace_product_images x
                 where x.product_id = i.product_id and x.variant_id is null
                   and x.upload_state = 'confirmed' and x.status <> 'rejected'
                 order by x.sort_order, x.created_at limit 1);
  end if;

  -- a published product that is no longer publishable leaves the shelf
  select status into v_status from public.marketplace_products where id = i.product_id for update;
  if v_status = 'published' then
    v_blockers := app.marketplace_publication_blockers(i.product_id);
    if cardinality(v_blockers) > 0 then
      update public.marketplace_products set status = 'unpublished' where id = i.product_id;
      insert into public.marketplace_product_status_events (product_id, organization_id, action, from_status, to_status, actor_user_id)
      values (i.product_id, v_org, 'unpublished', 'published', 'unpublished', v_uid);
    end if;
  end if;
  -- The row may already be gone: while the gallery (or another product) still holds the file, the release trigger forgot
  -- this row at once and the bytes stay. An empty key tells the caller there is nothing left to delete.
  if not exists (select 1 from public.marketplace_product_images x where x.id = i.id) then
    return '';
  end if;
  return i.object_key;
end;
$$;

create or replace function public.marketplace_seller_image_confirm_upload(p_image_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  i      public.marketplace_product_images;
  v_org  uuid;
  l      public.media_storage_locations;
  v_primary boolean;
begin
  select * into i from public.marketplace_product_images where id = p_image_id for update;
  if not found then
    raise exception 'mp:not_found' using errcode = '42501';
  end if;
  select seller_organization_id into v_org from public.marketplace_products where id = i.product_id;
  perform app.marketplace_assert_seller_writer(v_org);
  if i.upload_state = 'deleting' then
    raise exception 'mp:image_removed' using errcode = '23514';
  end if;
  if i.upload_state = 'confirmed' then
    return jsonb_build_object('image_id', i.id, 'upload_state', 'confirmed', 'status', i.status);
  end if;

  select * into l from public.media_storage_locations
   where namespace = 'marketplace' and object_key = i.object_key and verified_at is not null;
  if not found then
    raise exception 'mp:upload_not_found' using errcode = '23514';
  end if;

  -- the first confirmed product-level image becomes the primary one
  v_primary := i.variant_id is null and not exists (
    select 1 from public.marketplace_product_images x
    where x.product_id = i.product_id and x.variant_id is null and x.is_primary and x.status <> 'rejected');
  update public.marketplace_product_images set
    upload_state = 'confirmed',
    is_primary = v_primary,
    byte_size = l.size_bytes,
    checksum_sha256 = l.sha256
  where id = i.id;
  -- Every confirmed file also lives in the showroom gallery: it stays there until the seller deletes it from the gallery.
  insert into public.marketplace_gallery_files (organization_id, kind, object_key, mime_type, byte_size, checksum_sha256, upload_state, created_by)
  values (v_org, 'image', i.object_key, i.mime_type, l.size_bytes, l.sha256, 'confirmed', i.created_by)
  on conflict (object_key) do nothing;
  return jsonb_build_object('image_id', i.id, 'upload_state', 'confirmed', 'status', 'pending', 'is_primary', v_primary);
end;
$$;

create or replace function public.media_upload_abandon(p_namespace text, p_key text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  case p_namespace
    when 'portfolio' then
      update public.portfolio_items set state = 'deleted', visibility = 'private'
       where object_key = p_key and owner_user_id = v_uid and state = 'pending';
    when 'certificate' then
      update public.professional_certificates set state = 'deleted'
       where object_path = p_key and owner_user_id = v_uid and state = 'pending';
    when 'avatar' then
      update public.avatar_uploads set state = 'deleted' where object_key = p_key and owner_user_id = v_uid and state = 'pending';
    when 'product' then
      update public.product_images set state = 'deleted' where object_key = p_key and created_by = v_uid and state = 'pending';
    when 'organization' then
      update public.organization_images set state = 'deleted' where object_key = p_key and created_by = v_uid and state = 'pending';
    when 'request' then
      update public.purchase_request_images set state = 'deleted' where object_key = p_key and created_by = v_uid and state = 'pending';
    when 'verification' then
      update public.business_verification_documents set state = 'deleted'
       where object_key = p_key and created_by = v_uid and state = 'pending' and submission_id is null;
    when 'marketplace' then
      update public.marketplace_product_images set upload_state = 'deleting', status = 'rejected', is_primary = false
       where object_key = p_key and created_by = v_uid and upload_state = 'awaiting_upload';
      if not found then
        update public.marketplace_gallery_files set upload_state = 'deleting'
         where object_key = p_key and created_by = v_uid and upload_state = 'awaiting_upload';
      end if;
      if not found then
        update public.marketplace_payment_proofs set upload_state = 'deleting'
         where object_key = p_key and created_by = v_uid and upload_state = 'awaiting_upload';
      end if;
      if not found then
        update public.marketplace_return_evidence set upload_state = 'deleting'
         where object_key = p_key and created_by = v_uid and upload_state = 'awaiting_upload';
      end if;
    else
      raise exception 'invalid namespace' using errcode = '22023';
  end case;
  return found;
end;
$$;

create or replace function public.marketplace_rejected_images_purge(p_retention interval default interval '2 days',
  p_limit integer default 200)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_expired integer; v_forgotten integer;
begin
  if p_retention < interval '1 day' then
    raise exception 'retention below one day' using errcode = '22023';
  end if;
  -- (a) rejected and past retention: withdraw into the removal lifecycle; central cleanup deletes the bytes
  with due as (
    select i.id from public.marketplace_product_images i
     where i.status = 'rejected' and i.upload_state = 'confirmed'
       and i.moderated_at is not null and i.moderated_at < now() - p_retention
     order by i.moderated_at limit least(greatest(p_limit, 1), 1000) for update skip locked)
  update public.marketplace_product_images i
     set upload_state = 'deleting', is_primary = false
    from due where i.id = due.id;
  get diagnostics v_expired = row_count;
  -- (b) the object is confirmed deleted (cleanup recorded it): forget the row
  with gone as (
    select i.id from public.marketplace_product_images i
      join public.media_storage_locations l on l.namespace = 'marketplace' and l.object_key = i.object_key
     where i.status = 'rejected' and i.upload_state = 'deleting' and i.moderated_at is not null
       and l.cleaned_at is not null
     limit least(greatest(p_limit, 1), 1000) for update of i skip locked)
  delete from public.marketplace_product_images i using gone where i.id = gone.id;
  get diagnostics v_forgotten = row_count;
  -- (c) gallery files a moderator retired, once their bytes are confirmed deleted
  delete from public.marketplace_gallery_files f using public.media_storage_locations l
   where f.upload_state = 'deleting' and l.namespace = 'marketplace' and l.object_key = f.object_key and l.cleaned_at is not null;
  return jsonb_build_object('expired', v_expired, 'forgotten', v_forgotten);
end;
$$;

create or replace function app.marketplace_media_retire(p_key text, p_owner uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.marketplace_product_images set upload_state = 'deleting', status = 'rejected', is_primary = false
   where object_key = p_key and created_by = p_owner
     and (upload_state = 'deleting' or (upload_state = 'awaiting_upload' and created_at < now() - interval '24 hours'));
  if found then return true; end if;
  update public.marketplace_gallery_files set upload_state = 'deleting'
   where object_key = p_key and created_by = p_owner
     and (upload_state = 'deleting' or (upload_state = 'awaiting_upload' and created_at < now() - interval '24 hours'));
  if found then return true; end if;
  update public.marketplace_payment_proofs set upload_state = 'deleting'
   where object_key = p_key and created_by = p_owner
     and (upload_state = 'deleting' or (upload_state = 'awaiting_upload' and created_at < now() - interval '24 hours')
          or (order_id is null and created_at < now() - interval '24 hours'));
  if found then return true; end if;
  update public.marketplace_return_evidence set upload_state = 'deleting'
   where object_key = p_key and created_by = p_owner
     and (upload_state = 'deleting' or (upload_state = 'awaiting_upload' and created_at < now() - interval '24 hours')
          or (return_id is null and created_at < now() - interval '24 hours'));
  return found;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. A moderator's rejection follows the file: every row showing it is rejected, the gallery file is retired
-- ---------------------------------------------------------------------------
create or replace function app.marketplace_image_reject_siblings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  s      public.marketplace_product_images;
  v_org  uuid;
  v_stat text;
  v_next uuid;
begin
  if pg_trigger_depth() > 1 then
    return null;  -- the rows rejected below fire this trigger too; only the first level fans out
  end if;
  -- bad content leaves the gallery too (its bytes are deleted once no row holds it any more)
  update public.marketplace_gallery_files set upload_state = 'deleting' where object_key = new.object_key and upload_state = 'confirmed';
  for s in select x.* from public.marketplace_product_images x
            where x.object_key = new.object_key and x.id <> new.id
              and x.upload_state = 'confirmed' and x.status <> 'rejected'
            order by x.id for update loop
    update public.marketplace_product_images
       set status = 'rejected', is_primary = false,
           moderated_at = new.moderated_at, moderated_by = new.moderated_by, moderation_reason = new.moderation_reason
     where id = s.id;
    if s.is_primary and s.variant_id is null then
      select x.id into v_next from public.marketplace_product_images x
       where x.product_id = s.product_id and x.variant_id is null and x.status <> 'rejected'
         and x.upload_state = 'confirmed' and x.id <> s.id
       order by x.sort_order limit 1;
      if v_next is not null then
        update public.marketplace_product_images set is_primary = true where id = v_next;
      end if;
    end if;
    select p.seller_organization_id, p.status into v_org, v_stat from public.marketplace_products p where p.id = s.product_id for update;
    insert into public.marketplace_image_moderation_events (image_id, product_id, organization_id, action, detail, actor_user_id)
    values (s.id, s.product_id, v_org, 'rejected',
            jsonb_build_object('reason', new.moderation_reason, 'same_file_as', new.id), new.moderated_by);
    if v_stat = 'published' and cardinality(app.marketplace_publication_blockers(s.product_id)) > 0 then
      update public.marketplace_products set status = 'unpublished' where id = s.product_id;
      insert into public.marketplace_product_status_events (product_id, organization_id, action, from_status, to_status, actor_user_id)
      values (s.product_id, v_org, 'unpublished', 'published', 'unpublished', new.moderated_by);
    end if;
  end loop;
  return null;
end;
$$;
revoke all on function app.marketplace_image_reject_siblings() from public, anon, authenticated, service_role;

create trigger marketplace_image_reject_siblings
  after update of status on public.marketplace_product_images
  for each row
  when (old.status is distinct from 'rejected' and new.status = 'rejected'
        and new.moderated_by is not null and new.upload_state = 'confirmed')
  execute function app.marketplace_image_reject_siblings();

-- ---------------------------------------------------------------------------
-- 6. Name a file (the gallery file and every product row showing it)
-- ---------------------------------------------------------------------------
create or replace function app.marketplace_gallery_name(p_org uuid, p_key text, p_name text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.marketplace_gallery_files set display_name = left(nullif(btrim(p_name), ''), 200)
   where organization_id = p_org and object_key = p_key;
  update public.marketplace_product_images i set display_name = left(nullif(btrim(p_name), ''), 200)
   where i.object_key = p_key
     and exists (select 1 from public.marketplace_products p where p.id = i.product_id and p.seller_organization_id = p_org);
$$;
revoke all on function app.marketplace_gallery_name(uuid, text, text) from public, anon, authenticated, service_role;

-- by product image (used right after a product upload)
create or replace function public.marketplace_seller_image_set_name(p_image_id uuid, p_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
  v_key text;
begin
  select p.seller_organization_id, i.object_key into v_org, v_key
    from public.marketplace_product_images i
    join public.marketplace_products p on p.id = i.product_id
   where i.id = p_image_id;
  if v_org is null then
    raise exception 'mp:not_found' using errcode = '42501';
  end if;
  perform app.marketplace_assert_seller_writer(v_org);
  perform app.marketplace_gallery_name(v_org, v_key, p_name);
end;
$$;

-- by gallery file (the gallery page)
create or replace function public.marketplace_gallery_file_set_name(p_file_id uuid, p_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  f public.marketplace_gallery_files;
begin
  select * into f from public.marketplace_gallery_files where id = p_file_id;
  if not found then
    raise exception 'mp:not_found' using errcode = '42501';
  end if;
  perform app.marketplace_assert_seller_writer(f.organization_id);
  perform app.marketplace_gallery_name(f.organization_id, f.object_key, p_name);
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. The gallery: every file of the organization ONCE, with the products that show it
-- ---------------------------------------------------------------------------
create or replace function public.marketplace_seller_gallery_list(
  p_organization_id uuid,
  p_query text default null,
  p_limit integer default 60,
  p_offset integer default 0)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_limit  integer := least(greatest(coalesce(p_limit, 60), 1), 100);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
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
           coalesce(jsonb_agg(jsonb_build_object('image_id', i.id, 'product_id', p.id, 'name_ar', p.name_ar, 'name_en', p.name_en)
                              order by i.created_at, i.id) filter (where i.id is not null), '[]'::jsonb) as uses,
           case when coalesce(bool_or(i.status = 'verified'), false) then 'verified' else 'pending' end as status,
           (v_like is null or coalesce(f.display_name, '') ilike v_like
            or coalesce(bool_or(p.name_ar ilike v_like or p.name_en ilike v_like), false)) as hit
      from public.marketplace_gallery_files f
      left join public.marketplace_product_images i
             on i.object_key = f.object_key and i.upload_state = 'confirmed' and i.status <> 'rejected'
      left join public.marketplace_products p
             on p.id = i.product_id and p.seller_organization_id = f.organization_id
     where f.organization_id = p_organization_id and f.upload_state = 'confirmed'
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
-- 8. Show a gallery file in a product: a new row, the same stored file
-- ---------------------------------------------------------------------------
create or replace function public.marketplace_seller_image_attach(
  p_product_id uuid, p_source_file_id uuid, p_variant_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org    uuid;
  f        public.marketplace_gallery_files;
  sib      public.marketplace_product_images;
  v_id     uuid := gen_random_uuid();
  v_sort   integer;
  v_open   integer;
  v_primary boolean;
  v_status text;
begin
  select seller_organization_id into v_org from public.marketplace_products where id = p_product_id;
  if v_org is null then
    raise exception 'mp:not_found' using errcode = '42501';
  end if;
  perform app.marketplace_assert_seller_writer(v_org);
  if p_variant_id is not null and not exists (
       select 1 from public.marketplace_product_variants where id = p_variant_id and product_id = p_product_id) then
    raise exception 'mp:variant_not_found' using errcode = '42501';
  end if;

  select * into f from public.marketplace_gallery_files where id = p_source_file_id and organization_id = v_org;
  if not found then
    raise exception 'mp:image_not_found' using errcode = '42501';
  end if;
  -- the same lock the release trigger takes: the file cannot be deleted between this check and the insert
  perform pg_advisory_xact_lock(hashtextextended('mpimg:' || f.object_key, 0));
  select * into f from public.marketplace_gallery_files where id = p_source_file_id for update;
  if f.upload_state <> 'confirmed' then
    raise exception 'mp:image_not_found' using errcode = '42501';
  end if;
  if exists (select 1 from public.marketplace_product_images x
              where x.product_id = p_product_id and x.object_key = f.object_key and x.upload_state <> 'deleting') then
    raise exception 'mp:image_already_added' using errcode = '23514';
  end if;

  select count(*) into v_open from public.marketplace_product_images where product_id = p_product_id and status <> 'rejected';
  if v_open >= 30 then
    raise exception 'mp:too_many_images' using errcode = '23514';
  end if;

  -- bytes a moderator already approved stay approved (with their content check); anything else waits for review
  select * into sib from public.marketplace_product_images x
   where x.object_key = f.object_key and x.upload_state = 'confirmed' and x.status = 'verified'
   order by x.created_at limit 1;
  v_status := case when found then 'verified' else 'pending' end;

  select coalesce(max(sort_order) + 1, 0) into v_sort from public.marketplace_product_images
   where product_id = p_product_id and variant_id is not distinct from p_variant_id;
  v_primary := p_variant_id is null and not exists (
    select 1 from public.marketplace_product_images x
     where x.product_id = p_product_id and x.variant_id is null and x.is_primary and x.status <> 'rejected');
  -- created_by stays the uploader's: the storage record (and its cleanup) belongs to whoever reserved the file
  insert into public.marketplace_product_images
    (id, product_id, variant_id, object_key, sort_order, is_primary, status, mime_type, width_px, height_px,
     byte_size, checksum_sha256, upload_state, created_by, display_name, content_checked_at, content_format, content_valid,
     moderated_at, moderated_by, moderation_reason)
  values (v_id, p_product_id, p_variant_id, f.object_key, v_sort, v_primary, v_status, f.mime_type,
          case when v_status = 'verified' then sib.width_px end, case when v_status = 'verified' then sib.height_px end,
          f.byte_size, f.checksum_sha256, 'confirmed', f.created_by, f.display_name,
          case when v_status = 'verified' then sib.content_checked_at end, case when v_status = 'verified' then sib.content_format end,
          case when v_status = 'verified' then sib.content_valid end,
          case when v_status = 'verified' then sib.moderated_at end, case when v_status = 'verified' then sib.moderated_by end,
          case when v_status = 'verified' then sib.moderation_reason end);
  return jsonb_build_object('image_id', v_id, 'object_key', f.object_key, 'is_primary', v_primary, 'status', v_status);
end;
$$;

-- ---------------------------------------------------------------------------
-- 9. Upload straight to the gallery (no product): request, confirm, remove, finalize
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
  v_id    uuid := gen_random_uuid();
  v_key   text;
  v_open  integer;
  v_fresh integer;
  v_hour  integer;
begin
  v_uid := app.marketplace_assert_seller_writer(p_organization_id);
  v_ext := case p_content_type when 'image/jpeg' then 'jpg' when 'image/png' then 'png' when 'image/webp' then 'webp' end;
  if v_ext is null then
    raise exception 'mp:image_type_invalid' using errcode = '22023';
  end if;

  -- keys issued but never uploaded to within their hour are withdrawn (the abandoned upload stops counting in the database)
  update public.marketplace_gallery_files set upload_state = 'deleting'
   where organization_id = p_organization_id and upload_state = 'awaiting_upload' and created_at < now() - interval '1 hour';

  select count(*) into v_open from public.marketplace_gallery_files
   where organization_id = p_organization_id and upload_state <> 'deleting';
  if v_open >= 2000 then
    raise exception 'mp:too_many_images' using errcode = '23514';
  end if;
  select count(*) into v_fresh from public.marketplace_gallery_files
   where organization_id = p_organization_id and upload_state = 'awaiting_upload';
  if v_fresh >= 10 then
    raise exception 'mp:too_many_pending_uploads' using errcode = '23514';
  end if;
  -- NOT a serialization-failure SQLSTATE (PostgREST would retry it). P0001 is an immediate refusal.
  select count(*) into v_hour from public.marketplace_gallery_files
   where organization_id = p_organization_id and created_at > now() - interval '1 hour';
  if v_hour >= 200 then
    raise exception 'mp:upload_rate_limited' using errcode = 'P0001';
  end if;

  -- <organization>/<file>/<file>.<ext>: the same three-UUID shape as a product image key
  v_key := p_organization_id::text || '/' || v_id::text || '/' || v_id::text || '.' || v_ext;
  insert into public.marketplace_gallery_files (id, organization_id, kind, object_key, mime_type, upload_state, created_by)
  values (v_id, p_organization_id, 'image', v_key, p_content_type, 'awaiting_upload', v_uid);
  return jsonb_build_object('file_id', v_id, 'object_key', v_key);
end;
$$;

-- the key of a file this caller may still confirm (the server verifies the bytes under it)
create or replace function public.marketplace_gallery_file_key(p_file_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  f public.marketplace_gallery_files;
begin
  select * into f from public.marketplace_gallery_files where id = p_file_id;
  if not found then
    raise exception 'mp:not_found' using errcode = '42501';
  end if;
  perform app.marketplace_assert_seller_writer(f.organization_id);
  return f.object_key;
end;
$$;

create or replace function public.marketplace_gallery_file_confirm_upload(p_file_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  f public.marketplace_gallery_files;
  l public.media_storage_locations;
begin
  select * into f from public.marketplace_gallery_files where id = p_file_id for update;
  if not found then
    raise exception 'mp:not_found' using errcode = '42501';
  end if;
  perform app.marketplace_assert_seller_writer(f.organization_id);
  if f.upload_state = 'deleting' then
    raise exception 'mp:image_removed' using errcode = '23514';
  end if;
  if f.upload_state = 'confirmed' then
    return jsonb_build_object('file_id', f.id, 'upload_state', 'confirmed');
  end if;
  select * into l from public.media_storage_locations
   where namespace = 'marketplace' and object_key = f.object_key and verified_at is not null;
  if not found then
    raise exception 'mp:upload_not_found' using errcode = '23514';
  end if;
  update public.marketplace_gallery_files
     set upload_state = 'confirmed', byte_size = l.size_bytes, checksum_sha256 = l.sha256
   where id = f.id;
  return jsonb_build_object('file_id', f.id, 'upload_state', 'confirmed');
end;
$$;

-- Delete a file FROM THE GALLERY: every product row showing it is removed, then the file is marked for
-- deletion and its key returned. The caller deletes the bytes and then calls the finalize function.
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
  update public.marketplace_gallery_files set upload_state = 'deleting' where id = f.id;
  return f.object_key;
end;
$$;

create or replace function public.marketplace_gallery_file_remove_finalize(p_file_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  f public.marketplace_gallery_files;
begin
  select * into f from public.marketplace_gallery_files where id = p_file_id for update;
  if not found then
    raise exception 'mp:not_found' using errcode = '42501';
  end if;
  perform app.marketplace_assert_seller_writer(f.organization_id);
  if f.upload_state <> 'deleting' then
    raise exception 'mp:image_not_marked_for_removal' using errcode = '23514';
  end if;
  if exists (select 1 from public.media_storage_locations l
             where l.namespace = 'marketplace' and l.object_key = f.object_key and l.cleaned_at is null) then
    raise exception 'mp:object_still_present' using errcode = '23514';
  end if;
  delete from public.marketplace_gallery_files where id = f.id;
  return jsonb_build_object('removed', true, 'file_id', f.id, 'object_key', f.object_key);
end;
$$;

-- ---------------------------------------------------------------------------
-- 10. Grants (new functions only; replaced ones keep their grants)
-- ---------------------------------------------------------------------------
revoke all on function
  public.marketplace_seller_image_set_name(uuid, text),
  public.marketplace_gallery_file_set_name(uuid, text),
  public.marketplace_seller_gallery_list(uuid, text, integer, integer),
  public.marketplace_seller_image_attach(uuid, uuid, uuid),
  public.marketplace_gallery_file_request_upload(uuid, text),
  public.marketplace_gallery_file_key(uuid),
  public.marketplace_gallery_file_confirm_upload(uuid),
  public.marketplace_gallery_file_remove(uuid),
  public.marketplace_gallery_file_remove_finalize(uuid)
  from public, anon, authenticated, service_role;
grant execute on function
  public.marketplace_seller_image_set_name(uuid, text),
  public.marketplace_gallery_file_set_name(uuid, text),
  public.marketplace_seller_gallery_list(uuid, text, integer, integer),
  public.marketplace_seller_image_attach(uuid, uuid, uuid),
  public.marketplace_gallery_file_request_upload(uuid, text),
  public.marketplace_gallery_file_key(uuid),
  public.marketplace_gallery_file_confirm_upload(uuid),
  public.marketplace_gallery_file_remove(uuid),
  public.marketplace_gallery_file_remove_finalize(uuid)
  to authenticated;
