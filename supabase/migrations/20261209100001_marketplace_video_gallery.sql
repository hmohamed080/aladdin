-- migration-policy: destructive-reviewed - widens ck_media_videos_scope and replaces ck_marketplace_video_events_action (both strict supersets, every existing row stays valid), drops only the trigger trg_media_videos_marketplace_slots (its rule moves to a guard on the new link table), relaxes NOT NULL on marketplace_video_events.product_id, and clears media_videos.marketplace_product_id / slot of existing marketplace videos after copying them into the link table; no table, column, function or type is dropped
-- Marketplace video in the gallery (slice 3b of ADR-0036): the showroom GALLERY owns the video, products USE it.
--
-- Owner decisions (2026-12-08): the gallery gets a Video tab; one stored video can serve several products (no extra
-- storage); the gallery owns it until it is deleted from the gallery; the admin review is kept (it follows the file, so a
-- video is judged once, not once per product); a product still has one video, inside its five media slots.
--
--   1. media_videos (scope 'marketplace') no longer needs a product: marketplace_product_id and slot are null for a
--      gallery-owned video. Existing videos are moved to the new model (copied into the link table, then cleared).
--   2. marketplace_product_videos: the link, ONE row per product (so one video per product), many products per video.
--   3. app.marketplace_media_slots_guard counts a product's linked videos (not the videos table) with its images, and the
--      guard moves from media_videos to the link table. The image trigger is unchanged.
--   4. Upload: marketplace_gallery_video_begin (from the gallery tab) and video_upload_begin('marketplace', product, ...)
--      (from the product page: upload into the gallery and use it on that product in one step).
--   5. marketplace_product_video_set / _clear choose or drop the video of a product; marketplace_gallery_video_list reads
--      the gallery's videos.
--   6. Review: admin_marketplace_video_queue lists videos waiting for a decision (the old product-keyed readers stay and
--      read through the link). Rename sends an approved video back to review; delete removes it everywhere.
--   7. media_edge_video and marketplace_public_video: a buyer sees an approved ready video that is linked to a published
--      product of a public seller.

-- ---------------------------------------------------------------------------
-- 1. Shape
-- ---------------------------------------------------------------------------
alter table public.media_videos drop constraint ck_media_videos_scope;
alter table public.media_videos add constraint ck_media_videos_scope check (
  (scope = 'portfolio' and product_id is null and publisher_id is null and marketplace_product_id is null
     and seller_organization_id is null and sort_order is not null and slot is null)
  or (scope = 'product' and product_id is not null and publisher_id is not null and visibility = 'private'
     and marketplace_product_id is null and seller_organization_id is null
     and sort_order is null and slot between 1 and 6)
  or (scope = 'marketplace' and seller_organization_id is not null
     and product_id is null and publisher_id is null and visibility = 'private' and sort_order is null
     and ((marketplace_product_id is not null and slot between 1 and 3)
          or (marketplace_product_id is null and slot is null))));

alter table public.marketplace_video_events alter column product_id drop not null;
alter table public.marketplace_video_events drop constraint ck_marketplace_video_events_action;
alter table public.marketplace_video_events add constraint ck_marketplace_video_events_action
  check (action in ('added', 'approved', 'rejected', 'renamed', 'deleted', 'linked', 'unlinked'));

create table public.marketplace_product_videos (
  product_id             uuid        primary key references public.marketplace_products (id) on delete cascade,
  video_id               uuid        not null references public.media_videos (id) on delete cascade,
  seller_organization_id uuid        not null references public.organizations (id) on delete cascade,
  created_by             uuid        references public.users (id) on delete set null,
  created_at             timestamptz not null default now()
);
comment on table public.marketplace_product_videos is
  'Which gallery video a Marketplace product shows: one row per product (one video per product), many products per video. The video itself belongs to the gallery of the seller organization (media_videos, scope marketplace) and is reviewed once. No client grant; written only by the video RPCs.';
create index ix_marketplace_product_videos_video on public.marketplace_product_videos (video_id);
create index ix_marketplace_product_videos_org on public.marketplace_product_videos (seller_organization_id);
create index ix_marketplace_product_videos_created_by on public.marketplace_product_videos (created_by) where created_by is not null;
alter table public.marketplace_product_videos enable row level security;
revoke all on public.marketplace_product_videos from public, anon, authenticated, service_role;

-- Move the existing videos to the new model (the guard is created AFTER this, so an old product with many media is not refused).
insert into public.marketplace_product_videos (product_id, video_id, seller_organization_id)
select distinct on (v.marketplace_product_id) v.marketplace_product_id, v.id, v.seller_organization_id
  from public.media_videos v
 where v.scope = 'marketplace' and v.marketplace_product_id is not null and v.state <> 'deleted'
 order by v.marketplace_product_id, v.slot, v.id;
update public.media_videos set marketplace_product_id = null, slot = null
 where scope = 'marketplace' and (marketplace_product_id is not null or slot is not null);

-- ---------------------------------------------------------------------------
-- 2. Five live media in all, now through the link
-- ---------------------------------------------------------------------------
drop trigger trg_media_videos_marketplace_slots on public.media_videos;

create or replace function app.marketplace_media_slots_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_product uuid;
  v_live    integer;
begin
  if tg_table_name = 'marketplace_product_images' then
    -- a withdrawn or rejected row takes no slot
    if new.status = 'rejected' or new.upload_state = 'deleting' then
      return new;
    end if;
  end if;
  v_product := new.product_id;
  -- serialise concurrent changes of one product
  perform 1 from public.marketplace_products where id = v_product for update;
  -- Released media take no slot (ADR-0032): a withdrawn or rejected image, an image whose upload window passed, a
  -- deleted, failed or rejected video, a video whose upload was abandoned.
  select (select count(*) from public.marketplace_product_images i
           where i.product_id = v_product and i.status <> 'rejected' and i.upload_state <> 'deleting'
             and not (i.upload_state = 'awaiting_upload' and i.created_at <= now() - app.upload_abandon_after()))
       + (select count(*) from public.marketplace_product_videos l
            join public.media_videos v on v.id = l.video_id
           where l.product_id = v_product
             and v.state not in ('deleted', 'failed') and v.review_status is distinct from 'rejected'
             and not (v.state = 'uploading' and v.created_at <= now() - app.upload_abandon_after()))
    into v_live;
  if v_live >= 5 then
    raise exception 'mp:too_many_images' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function app.marketplace_media_slots_guard() from public, anon, authenticated, service_role;

create trigger trg_marketplace_product_videos_slots
  before insert on public.marketplace_product_videos
  for each row execute function app.marketplace_media_slots_guard();

-- The product has a free video slot when no live video is linked.
create or replace function app.marketplace_video_free_slot(p_product_id uuid)
returns smallint language sql stable security definer set search_path = '' as $$
  select 1::smallint
   where not exists (select 1 from public.marketplace_product_videos l
                       join public.media_videos v on v.id = l.video_id
                      where l.product_id = p_product_id and v.state <> 'deleted');
$$;
revoke all on function app.marketplace_video_free_slot(uuid) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Internal helpers
-- ---------------------------------------------------------------------------
create or replace function app.marketplace_video_event(p_video uuid, p_product uuid, p_org uuid, p_action text, p_detail jsonb)
returns void language sql volatile security definer set search_path = '' as $$
  insert into public.marketplace_video_events (video_id, product_id, organization_id, action, detail, actor_user_id)
  values (p_video, p_product, p_org, p_action, coalesce(p_detail, '{}'::jsonb), (select auth.uid()));
$$;
revoke all on function app.marketplace_video_event(uuid, uuid, uuid, text, jsonb) from public, anon, authenticated, service_role;

-- A new gallery video row (pending review) for a seller organization. The caller checked the content type and size.
create function app.marketplace_video_new(p_org uuid, p_title text, p_content_type text, p_bytes bigint)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid;
begin
  if p_org is null or not app.marketplace_video_manager(p_org) then
    raise exception 'mp:not_permitted' using errcode = '42501';
  end if;
  if not app.marketplace_seller_is_enabled(p_org) then
    raise exception 'mp:seller_not_enabled' using errcode = '42501';
  end if;
  insert into public.media_videos (owner_user_id, scope, seller_organization_id, title, content_type, declared_bytes,
    review_status)
  values ((select auth.uid()), 'marketplace', p_org, btrim(p_title), p_content_type, p_bytes, 'pending')
  returning id into v_id;
  perform app.marketplace_video_event(v_id, null, p_org, 'added',
    jsonb_build_object('content_type', p_content_type, 'bytes', p_bytes));
  return v_id;
end;
$$;
revoke all on function app.marketplace_video_new(uuid, text, text, bigint) from public, anon, authenticated, service_role;

-- Use a video on a product. The product row is locked by the caller. A failed, rejected, deleted or abandoned (expired upload)
-- video that still holds the product's slot is released; p_replace also releases a live one (the seller chose another video).
create function app.marketplace_video_link(p_product uuid, p_video uuid, p_org uuid, p_replace boolean)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare r public.marketplace_product_videos; v public.media_videos;
begin
  select * into r from public.marketplace_product_videos where product_id = p_product;
  if found then
    select * into v from public.media_videos where id = r.video_id;
    -- an upload nobody finished (its window passed) is released too, whoever started it
    if p_replace or v.id is null or v.state in ('deleted', 'failed') or v.review_status = 'rejected'
       or (v.state = 'uploading' and app.video_upload_expired(v)) then
      delete from public.marketplace_product_videos where product_id = p_product;
      perform app.marketplace_video_event(r.video_id, p_product, p_org, 'unlinked', '{}'::jsonb);
    else
      raise exception 'mp:too_many_videos' using errcode = '23514';
    end if;
  end if;
  insert into public.marketplace_product_videos (product_id, video_id, seller_organization_id, created_by)
  values (p_product, p_video, p_org, (select auth.uid()));
  perform app.marketplace_video_event(p_video, p_product, p_org, 'linked', '{}'::jsonb);
end;
$$;
revoke all on function app.marketplace_video_link(uuid, uuid, uuid, boolean) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. Authoring
-- ---------------------------------------------------------------------------
-- The product page uploads INTO the gallery and uses the video on that product in one step.
do $patch$
declare
  v_def text := pg_get_functiondef('public.video_upload_begin(text,uuid,text,text,bigint)'::regprocedure);
  v_new text;
  v_branch constant text := $b$elsif p_scope = 'marketplace' then
    -- The video goes to the gallery of the seller; the product uses it. Locking the product row serializes the slot.
    select * into v_mp from public.marketplace_products where id = p_product_id for update;
    if not found or not app.marketplace_video_manager(v_mp.seller_organization_id) then
      raise exception 'mp:not_permitted' using errcode = '42501';
    end if;
    if v_mp.status = 'archived' then
      raise exception 'mp:product_archived' using errcode = '22023';
    end if;
    v_id := app.marketplace_video_new(v_mp.seller_organization_id, p_title, p_content_type, p_bytes);
    perform app.marketplace_video_link(p_product_id, v_id, v_mp.seller_organization_id, false);
  else
    raise exception 'invalid scope'$b$;
begin
  v_new := regexp_replace(v_def, 'elsif p_scope = ''marketplace'' then.*?\n  else\n    raise exception ''invalid scope''',
    v_branch);
  if v_new = v_def or v_new not like '%app.marketplace_video_link%' then
    raise exception 'video_upload_begin: the marketplace branch was not found';
  end if;
  execute v_new;
end;
$patch$;

create function public.marketplace_gallery_video_begin(p_organization_id uuid, p_title text, p_content_type text, p_bytes bigint)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not app.account_is_active(v_uid) then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if p_content_type is null or p_content_type not in ('video/mp4', 'video/quicktime', 'video/webm') then
    raise exception 'unsupported video type' using errcode = '22023';
  end if;
  if p_bytes is null or p_bytes <= 0 or p_bytes > 5497558138880 then
    raise exception 'video size is outside what storage accepts' using errcode = '22023';
  end if;
  update public.media_videos m set state = 'deleted', visibility = 'private', deleted_at = now(), lease_until = null
   where m.state = 'uploading' and app.video_upload_expired(m.*) and m.owner_user_id = v_uid;
  if not app.upload_exempt(v_uid, null) and (select count(*) from public.media_videos
       where owner_user_id = v_uid and state = 'uploading') >= 10 then
    raise exception 'too many unfinished uploads' using errcode = '23514';
  end if;
  return app.marketplace_video_new(p_organization_id, p_title, p_content_type, p_bytes);
end;
$$;

create or replace function public.video_update(p_id uuid, p_title text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare v public.media_videos; v_title text := btrim(p_title);
begin
  v := app.video_writable(p_id);
  update public.media_videos set title = v_title where id = p_id;
  if v.scope = 'marketplace' and v.title is distinct from v_title then
    -- A changed title is new public text: an approved video goes back to review.
    if v.review_status = 'approved' then
      update public.media_videos set review_status = 'pending', reviewed_at = null, reviewed_by = null,
             review_reason = null, review_message_ar = null, review_message_en = null where id = p_id;
    end if;
    perform app.marketplace_video_event(p_id, null, v.seller_organization_id, 'renamed',
      jsonb_build_object('was_approved', v.review_status = 'approved'));
  end if;
end;
$$;

-- Deleting from the gallery removes the video from every product that used it.
create or replace function public.video_delete(p_id uuid)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare v public.media_videos; r record;
begin
  v := app.video_writable(p_id);
  update public.media_videos
     set state = 'deleted', visibility = 'private', deleted_at = now(), lease_until = null
   where id = p_id;
  if v.scope = 'marketplace' then
    for r in delete from public.marketplace_product_videos where video_id = p_id returning product_id loop
      perform app.marketplace_video_event(p_id, r.product_id, v.seller_organization_id, 'unlinked', '{}'::jsonb);
    end loop;
    perform app.marketplace_video_event(p_id, null, v.seller_organization_id, 'deleted',
      jsonb_build_object('state', v.state, 'review_status', v.review_status));
  end if;
  return case when v.state = 'uploading' then v.upload_id end;
end;
$$;

-- Choose the video a product shows (replacing the one it had).
create function public.marketplace_product_video_set(p_product_id uuid, p_video_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare v_mp public.marketplace_products; v public.media_videos;
begin
  if (select auth.uid()) is null then
    raise exception 'mp:auth_required' using errcode = '42501';
  end if;
  select * into v_mp from public.marketplace_products where id = p_product_id for update;
  if not found or not app.marketplace_video_manager(v_mp.seller_organization_id) then
    raise exception 'mp:not_permitted' using errcode = '42501';
  end if;
  if not app.marketplace_seller_is_enabled(v_mp.seller_organization_id) then
    raise exception 'mp:seller_not_enabled' using errcode = '42501';
  end if;
  if v_mp.status = 'archived' then
    raise exception 'mp:product_archived' using errcode = '22023';
  end if;
  select * into v from public.media_videos
   where id = p_video_id and scope = 'marketplace' and seller_organization_id = v_mp.seller_organization_id
     and state <> 'deleted';
  if not found then
    raise exception 'mp:not_found' using errcode = '42501';
  end if;
  if v.state = 'failed' or v.review_status = 'rejected' then
    raise exception 'mp:video_unusable' using errcode = '22023';
  end if;
  if exists (select 1 from public.marketplace_product_videos where product_id = p_product_id and video_id = p_video_id) then
    return;
  end if;
  perform app.marketplace_video_link(p_product_id, p_video_id, v_mp.seller_organization_id, true);
end;
$$;

create function public.marketplace_product_video_clear(p_product_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare v_org uuid; r public.marketplace_product_videos;
begin
  if (select auth.uid()) is null then
    raise exception 'mp:auth_required' using errcode = '42501';
  end if;
  select seller_organization_id into v_org from public.marketplace_products where id = p_product_id for update;
  -- delete needs org.manage only, so a suspended seller can still take a video off a product
  if v_org is null or not app.marketplace_video_manager(v_org) then
    raise exception 'mp:not_permitted' using errcode = '42501';
  end if;
  delete from public.marketplace_product_videos where product_id = p_product_id returning * into r;
  if found then
    perform app.marketplace_video_event(r.video_id, p_product_id, v_org, 'unlinked', '{}'::jsonb);
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Reads for the seller's managers
-- ---------------------------------------------------------------------------
create or replace function public.marketplace_product_video_list(p_product_id uuid)
returns table (id uuid, title text, state public.media_video_state, review_status text, review_message_ar text,
  review_message_en text, slot smallint, duration_seconds numeric, width integer, height integer, has_poster boolean,
  failure_code text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare v_org uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'mp:auth_required' using errcode = '42501';
  end if;
  select seller_organization_id into v_org from public.marketplace_products where marketplace_products.id = p_product_id;
  if v_org is null or not app.marketplace_video_manager(v_org) then
    raise exception 'mp:not_permitted' using errcode = '42501';
  end if;
  return query
    select v.id, v.title, v.state, v.review_status, v.review_message_ar, v.review_message_en, 1::smallint,
           v.duration_seconds, v.width, v.height, v.has_poster, v.failure_code, v.created_at
      from public.marketplace_product_videos l
      join public.media_videos v on v.id = l.video_id
     where l.product_id = p_product_id and v.state <> 'deleted'
     order by v.id;
end;
$$;

create function public.marketplace_gallery_video_list(p_organization_id uuid)
returns table (id uuid, title text, state public.media_video_state, review_status text, review_message_ar text,
  review_message_en text, duration_seconds numeric, width integer, height integer, has_poster boolean,
  failure_code text, created_at timestamptz, product_ids uuid[])
language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then
    raise exception 'mp:auth_required' using errcode = '42501';
  end if;
  if p_organization_id is null or not app.marketplace_video_manager(p_organization_id) then
    raise exception 'mp:not_permitted' using errcode = '42501';
  end if;
  return query
    select v.id, v.title, v.state, v.review_status, v.review_message_ar, v.review_message_en, v.duration_seconds,
           v.width, v.height, v.has_poster, v.failure_code, v.created_at,
           coalesce((select array_agg(l.product_id order by l.created_at) from public.marketplace_product_videos l
                      where l.video_id = v.id), '{}'::uuid[])
      from public.media_videos v
     where v.scope = 'marketplace' and v.seller_organization_id = p_organization_id and v.state <> 'deleted'
     order by v.created_at desc, v.id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Admin review: the video is judged once, wherever it is used
-- ---------------------------------------------------------------------------
create or replace function public.admin_marketplace_product_videos(p_product_id uuid)
returns table (id uuid, title text, state public.media_video_state, review_status text, slot smallint,
  duration_seconds numeric, width integer, height integer, has_poster boolean, created_at timestamptz,
  reviewed_at timestamptz, review_reason text, review_message_ar text, review_message_en text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if not app.has_admin_permission('marketplace_media.moderate') then
    raise exception 'mp:not_permitted' using errcode = '42501';
  end if;
  return query
    select v.id, v.title, v.state, v.review_status, 1::smallint, v.duration_seconds, v.width, v.height, v.has_poster,
           v.created_at, v.reviewed_at, v.review_reason, v.review_message_ar, v.review_message_en
      from public.marketplace_product_videos l
      join public.media_videos v on v.id = l.video_id
     where l.product_id = p_product_id and v.state <> 'deleted'
     order by v.id;
end;
$$;

create or replace function public.admin_marketplace_pending_videos(p_limit integer default 50)
returns table (product_id uuid, organization_id uuid, name_ar text, name_en text, pending_count bigint,
  oldest_uploaded_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if not app.has_admin_permission('marketplace_media.moderate') then
    raise exception 'mp:not_permitted' using errcode = '42501';
  end if;
  return query
    select p.id, p.seller_organization_id, p.name_ar, p.name_en, count(*), min(v.uploaded_at)
      from public.marketplace_product_videos l
      join public.media_videos v on v.id = l.video_id
      join public.marketplace_products p on p.id = l.product_id
     where v.scope = 'marketplace' and v.state = 'ready' and v.review_status = 'pending'
     group by p.id, p.seller_organization_id, p.name_ar, p.name_en
     order by min(v.uploaded_at), p.id
     limit greatest(1, least(coalesce(p_limit, 50), 200));
end;
$$;

-- Every finished video waiting for a decision, linked to a product or not, oldest first.
create function public.admin_marketplace_video_queue(p_limit integer default 50)
returns table (video_id uuid, organization_id uuid, organization_name text, title text, uploaded_at timestamptz,
  duration_seconds numeric, width integer, height integer, has_poster boolean, used_by bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if not app.has_admin_permission('marketplace_media.moderate') then
    raise exception 'mp:not_permitted' using errcode = '42501';
  end if;
  return query
    select v.id, v.seller_organization_id, o.name, v.title, v.uploaded_at, v.duration_seconds, v.width, v.height,
           v.has_poster, (select count(*) from public.marketplace_product_videos l where l.video_id = v.id)
      from public.media_videos v
      join public.organizations o on o.id = v.seller_organization_id
     where v.scope = 'marketplace' and v.state = 'ready' and v.review_status = 'pending'
     order by v.uploaded_at, v.id
     limit greatest(1, least(coalesce(p_limit, 50), 200));
end;
$$;

create or replace function public.admin_marketplace_video_review(p_video_id uuid, p_decision text, p_reason text,
  p_message_ar text, p_message_en text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v public.media_videos;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_ar text := nullif(btrim(coalesce(p_message_ar, '')), '');
  v_en text := nullif(btrim(coalesce(p_message_en, '')), '');
  v_owner uuid;
  v_org text;
  v_prod public.marketplace_products;
begin
  if (select auth.uid()) is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if not app.has_admin_permission('marketplace_media.moderate') then
    raise exception 'mp:not_permitted' using errcode = '42501';
  end if;
  if p_decision is null or p_decision not in ('approve', 'reject') then
    raise exception 'mp:decision_invalid' using errcode = '22023';
  end if;
  select * into v from public.media_videos
   where id = p_video_id and scope = 'marketplace' and state <> 'deleted' for update;
  if not found then
    raise exception 'mp:not_found' using errcode = '42501';
  end if;
  -- Only a finished video can be judged: the reviewer must be able to watch it.
  if v.state <> 'ready' then
    raise exception 'mp:video_not_ready' using errcode = '22023';
  end if;
  if p_decision = 'reject' then
    if v_reason is null then
      raise exception 'mp:reason_required' using errcode = '22023';
    end if;
    if v_ar is null or v_en is null then
      raise exception 'mp:message_required' using errcode = '22023';
    end if;
    if char_length(v_reason) > 1000 or char_length(v_ar) > 1000 or char_length(v_en) > 1000 then
      raise exception 'mp:text_too_long' using errcode = '22023';
    end if;
  end if;
  update public.media_videos
     set review_status = case p_decision when 'approve' then 'approved' else 'rejected' end,
         reviewed_at = now(), reviewed_by = (select auth.uid()),
         review_reason = case when p_decision = 'reject' then v_reason end,
         review_message_ar = case when p_decision = 'reject' then v_ar end,
         review_message_en = case when p_decision = 'reject' then v_en end
   where id = p_video_id;
  perform app.marketplace_video_event(p_video_id, null, v.seller_organization_id,
    case p_decision when 'approve' then 'approved' else 'rejected' end,
    case when p_decision = 'reject'
      then jsonb_build_object('reason', v_reason, 'message_ar', v_ar, 'message_en', v_en, 'was', v.review_status)
      else jsonb_build_object('was', v.review_status) end);

  -- The seller's managers hear about a rejection, in-app (never about an approval), through the same template and
  -- recipients as the product image review: active members with org.manage of the seller organization. The link goes
  -- to the first product that used the video; the reason is always readable in the gallery too.
  if p_decision = 'reject' then
    select p.* into v_prod from public.marketplace_product_videos l
      join public.marketplace_products p on p.id = l.product_id
     where l.video_id = p_video_id order by l.created_at limit 1;
    if found then
      select o.name into v_org from public.organizations o where o.id = v.seller_organization_id;
      for v_owner in
        select distinct m.user_id from public.memberships m
          join public.membership_capabilities c on c.membership_id = m.id and c.capability_key = 'org.manage'
         where m.organization_id = v.seller_organization_id and m.status = 'active'
      loop
        perform app.notify_from_template(
          v_owner, v.seller_organization_id, 'marketplace.product.rejected', 'marketplace_product', v_prod.id,
          '/showroom/marketplace/products/' || v_prod.id::text || '/edit',
          jsonb_build_object('showroom_name', coalesce(v_org, '')),
          jsonb_build_object('product_name', coalesce(v_prod.name_ar, v_prod.name_en), 'message', v_ar),
          jsonb_build_object('product_name', coalesce(v_prod.name_en, v_prod.name_ar), 'message', v_en));
      end loop;
    end if;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. What a buyer sees
-- ---------------------------------------------------------------------------
do $patch$
declare
  v_def text := pg_get_functiondef('public.media_edge_video(uuid,uuid,uuid,uuid,timestamptz)'::regprocedure);
  v_old constant text := $o$exists (
      select 1 from public.marketplace_products p
       where p.id = v.marketplace_product_id and p.status = 'published'
         and app.marketplace_seller_is_public(p.seller_organization_id))$o$;
  v_new constant text := $n$exists (
      select 1 from public.marketplace_product_videos l
        join public.marketplace_products p on p.id = l.product_id
       where l.video_id = v.id and p.status = 'published'
         and app.marketplace_seller_is_public(p.seller_organization_id))$n$;
begin
  if position(v_old in v_def) = 0 then
    raise exception 'media_edge_video: the buyer rule was not found';
  end if;
  execute replace(v_def, v_old, v_new);
end;
$patch$;

create or replace function public.marketplace_public_video(p_slug text)
returns table (video_id uuid, title text, duration_seconds numeric, width integer, height integer, has_poster boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select v.id, v.title, v.duration_seconds, v.width, v.height, v.has_poster
  from public.marketplace_products p
  join public.marketplace_product_videos l on l.product_id = p.id
  join public.media_videos v on v.id = l.video_id
  join public.marketplace_product_types t on t.id = p.product_type_id and t.is_active
  join public.marketplace_categories c on c.id = t.category_id and c.is_active
  where p.slug = p_slug
    and v.scope = 'marketplace' and v.state = 'ready' and v.provider = 'r2_hls' and v.review_status = 'approved'
    and p.status = 'published'
    and app.marketplace_seller_is_public(p.seller_organization_id)
  limit 1;
$$;

-- ---------------------------------------------------------------------------
-- 8. Privileges
-- ---------------------------------------------------------------------------
revoke all on function public.marketplace_gallery_video_begin(uuid, text, text, bigint) from public, anon, authenticated, service_role;
revoke all on function public.marketplace_product_video_set(uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function public.marketplace_product_video_clear(uuid) from public, anon, authenticated, service_role;
revoke all on function public.marketplace_gallery_video_list(uuid) from public, anon, authenticated, service_role;
revoke all on function public.admin_marketplace_video_queue(integer) from public, anon, authenticated, service_role;
grant execute on function public.marketplace_gallery_video_begin(uuid, text, text, bigint) to authenticated;
grant execute on function public.marketplace_product_video_set(uuid, uuid) to authenticated;
grant execute on function public.marketplace_product_video_clear(uuid) to authenticated;
grant execute on function public.marketplace_gallery_video_list(uuid) to authenticated;
grant execute on function public.admin_marketplace_video_queue(integer) to authenticated;
