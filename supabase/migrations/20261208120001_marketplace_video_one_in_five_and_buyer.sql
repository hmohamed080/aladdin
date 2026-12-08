-- migration-policy: destructive-reviewed - only create-or-replace of existing functions with their SAME signatures (the new bodies are supersets for every caller: the edge decision gains one more case, the free-slot helper offers one slot instead of three) plus one new trigger on each of two tables; no table, column, constraint, type or signature is dropped, and every existing row stays valid (the new trigger looks only at rows inserted afterwards).
-- Marketplace product video: ONE video inside the five media slots, and the buyer can watch it once an admin approved it.
--
-- Owner decisions (2026-12-08): the video keeps its admin review (a buyer sees it only after approval); a product has
-- five media slots in all: five images, or four images and one video (one video only, so the old "up to 3 videos" rule of
-- 20261123160002 becomes "at most 1"); a video of a product is watched by buyers on the product page.
--
--   1. app.marketplace_video_free_slot offers slot 1 only (new videos; existing rows are untouched).
--   2. app.marketplace_media_slots_guard: a BEFORE INSERT trigger on the product images and on the Marketplace videos
--      refuses a new LIVE row when the product already holds five live media in all (images + videos; released media
--      such as failed, rejected, deleted or abandoned ones take no slot). It is the single
--      rule behind the image upload, the gallery attach and the video upload.
--   3. media_edge_video: the media Worker may serve an approved Marketplace video of a published product of a public
--      seller to anyone (the same "public" answer as a published portfolio video, no ticket needed).
--   4. marketplace_public_video(slug): the video the product page shows (service role only).

-- ---------------------------------------------------------------------------
-- 1. One video slot
-- ---------------------------------------------------------------------------
create or replace function app.marketplace_video_free_slot(p_product_id uuid)
returns smallint language sql stable security definer set search_path = '' as $$
  select s::smallint from generate_series(1, 1) s
   where not exists (select 1 from public.media_videos v
                      where v.marketplace_product_id = p_product_id and v.scope = 'marketplace'
                        and v.state <> 'deleted')
   order by s limit 1;
$$;
revoke all on function app.marketplace_video_free_slot(uuid) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Five live media in all
-- ---------------------------------------------------------------------------
create function app.marketplace_media_slots_guard()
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
    v_product := new.product_id;
  else
    if new.scope::text <> 'marketplace' or new.state::text = 'deleted' then
      return new;
    end if;
    v_product := new.marketplace_product_id;
  end if;
  -- serialise concurrent uploads of one product
  perform 1 from public.marketplace_products where id = v_product for update;
  -- Released media take no slot (ADR-0032): a withdrawn or rejected image, an image whose upload window passed, a
  -- deleted, failed or rejected video, a video whose upload was abandoned.
  select (select count(*) from public.marketplace_product_images i
           where i.product_id = v_product and i.status <> 'rejected' and i.upload_state <> 'deleting'
             and not (i.upload_state = 'awaiting_upload' and i.created_at <= now() - app.upload_abandon_after()))
       + (select count(*) from public.media_videos v
           where v.scope = 'marketplace' and v.marketplace_product_id = v_product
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

create trigger trg_marketplace_product_images_slots
  before insert on public.marketplace_product_images
  for each row execute function app.marketplace_media_slots_guard();
create trigger trg_media_videos_marketplace_slots
  before insert on public.media_videos
  for each row when (new.scope::text = 'marketplace')
  execute function app.marketplace_media_slots_guard();

-- ---------------------------------------------------------------------------
-- 3. The media Worker's decision: an approved Marketplace video is public
-- ---------------------------------------------------------------------------
create or replace function public.media_edge_video(p_video uuid, p_viewer uuid, p_session uuid,
  p_workspace uuid, p_expires_at timestamptz)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_claims text := current_setting('request.jwt.claims', true);
  v_sub text := current_setting('request.jwt.claim.sub', true);
  v_role text := current_setting('request.jwt.claim.role', true);
  v public.media_videos;
  v_public boolean;
  v_allowed boolean := false;
begin
  if p_video is null then return null; end if;
  select * into v from public.media_videos where id = p_video and state = 'ready' and provider = 'r2_hls';
  if not found then return null; end if;
  v_public := (v.scope = 'portfolio' and v.visibility = 'public' and exists (
    select 1 from public.profiles p join public.profile_public_directory d on d.id = p.id
     where p.user_id = v.owner_user_id))
    or (v.scope = 'marketplace' and v.review_status = 'approved' and exists (
      select 1 from public.marketplace_products p
       where p.id = v.marketplace_product_id and p.status = 'published'
         and app.marketplace_seller_is_public(p.seller_organization_id)));
  if p_viewer is null then
    v_allowed := v_public;
  else
    if p_session is null or p_expires_at is null or p_expires_at < now() - interval '5 seconds'
      or p_expires_at > now() + interval '4 hours 5 seconds' then
      return null;
    end if;
    if not app.account_is_active(p_viewer) then return null; end if;
    perform set_config('request.jwt.claim.sub', p_viewer::text, true);
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', p_viewer, 'role', 'authenticated',
      'session_id', p_session)::text, true);
    if app.jwt_session_is_live() then
      v_allowed := v_public or case v.scope
        when 'portfolio' then v.owner_user_id = p_viewer
        when 'marketplace' then app.marketplace_video_manager(v.seller_organization_id)
          or app.has_admin_permission('marketplace_media.moderate')
        else app.is_publisher_member(v.publisher_id)
          or (app.product_is_public(v.product_id) and app.product_image_viewable(v.product_id, p_workspace)) end;
    end if;
    perform set_config('request.jwt.claims', coalesce(v_claims, ''), true);
    perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true);
    perform set_config('request.jwt.claim.role', coalesce(v_role, ''), true);
  end if;
  if not coalesce(v_allowed, false) then return null; end if;
  return jsonb_build_object('prefix', 'video/' || v.id || '/' || v.revision || '/',
    'revision', v.revision, 'renditions', to_jsonb(v.renditions), 'poster', v.has_poster,
    'public', v_public);
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. What the product page shows
-- ---------------------------------------------------------------------------
create function public.marketplace_public_video(p_slug text)
returns table (video_id uuid, title text, duration_seconds numeric, width integer, height integer, has_poster boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select v.id, v.title, v.duration_seconds, v.width, v.height, v.has_poster
  from public.media_videos v
  join public.marketplace_products p on p.id = v.marketplace_product_id
  join public.marketplace_product_types t on t.id = p.product_type_id and t.is_active
  join public.marketplace_categories c on c.id = t.category_id and c.is_active
  where p.slug = p_slug
    and v.scope = 'marketplace' and v.state = 'ready' and v.provider = 'r2_hls' and v.review_status = 'approved'
    and p.status = 'published'
    and app.marketplace_seller_is_public(p.seller_organization_id)
  order by v.slot, v.id
  limit 1;
$$;
revoke all on function public.marketplace_public_video(text) from public, anon, authenticated, service_role;
grant execute on function public.marketplace_public_video(text) to service_role;
