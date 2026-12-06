-- Site media: pictures an Admin uploads for the page builder (docs/decisions/ADR-0033-site-media-upload.md).
--
-- WHAT: one table that records each uploaded picture (the bytes live in the site R2 bucket, never in the database), six
-- functions to reserve, confirm, abandon, list and delete a picture, one public read for the delivery route, and a stricter
-- page check: a page may only point at an uploaded picture that is ready.
--
-- THIS MIGRATION CHANGES NO PAGE. Nothing references an uploaded picture until an Admin chooses one and publishes.
--
-- THE GATE is the database: every write is a SECURITY DEFINER function that checks `site_content.manage` again (the
-- application checks first). A picture used by a draft or a published page cannot be deleted. Rows are never hard-deleted
-- once ready: a deleted picture keeps its row, with who deleted it and why.
--
-- ADR-0032 (uploads): a failed upload gives its place back at once (admin_site_media_abandon) and an abandoned one stops
-- counting after one hour, decided here and not by a cleanup job. Site media has its own small cap (count and bytes)
-- because only a Super Admin can upload; it does not use the per-user quota of media_storage_reserve.

-- ---------------------------------------------------------------------------
-- 1. Table
-- ---------------------------------------------------------------------------
create table public.site_media (
  id            uuid        primary key,
  storage_key   text        not null,
  content_type  text        not null,
  size_bytes    integer,
  sha256        text,
  label         text,
  status        text        not null default 'pending',
  uploaded_by   uuid        not null,
  created_at    timestamptz not null default now(),
  ready_at      timestamptz,
  deleted_at    timestamptz,
  deleted_by    uuid,
  delete_reason text,
  constraint site_media_key_uq unique (storage_key),
  constraint site_media_type_ck check (content_type in ('image/png', 'image/jpeg', 'image/webp')),
  constraint site_media_status_ck check (status in ('pending', 'ready', 'deleted')),
  -- the key is built from the id and the type, so one cannot point at another object
  constraint site_media_key_ck check (
    storage_key = 'site/shared/' || id::text || '/original.' ||
      case content_type when 'image/png' then 'png' when 'image/jpeg' then 'jpg' else 'webp' end),
  constraint site_media_size_ck check (size_bytes is null or size_bytes between 1 and 5242880),
  constraint site_media_sha_ck check (sha256 is null or sha256 ~ '^[0-9a-f]{64}$'),
  constraint site_media_label_ck check (label is null or char_length(label) between 1 and 80),
  constraint site_media_facts_ck check (status = 'pending' or (size_bytes is not null and sha256 is not null)),
  constraint site_media_deleted_ck check ((status = 'deleted') = (deleted_at is not null and deleted_by is not null
    and delete_reason is not null))
);
comment on table public.site_media is
  'Pictures uploaded from Admin for the public pages. Bytes are in the site R2 bucket under storage_key. RLS on, no grant, no policy: access only through the admin_site_media_* and site_media_public functions.';
create index site_media_status_idx on public.site_media (status, created_at desc);

create or replace function app.site_media_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.status <> 'pending' then
      raise exception 'a recorded picture is never deleted; mark it deleted' using errcode = '23514';
    end if;
    return old;
  end if;
  if new.id <> old.id or new.storage_key <> old.storage_key or new.content_type <> old.content_type
     or new.uploaded_by <> old.uploaded_by or new.created_at <> old.created_at then
    raise exception 'the identity of a picture cannot change' using errcode = '23514';
  end if;
  if old.status = 'deleted' or (old.status = 'ready' and new.status = 'pending') then
    raise exception 'invalid picture status change' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function app.site_media_guard() from public, anon, authenticated, service_role;
create trigger site_media_guard before update or delete on public.site_media
  for each row execute function app.site_media_guard();

alter table public.site_media enable row level security;
revoke all on public.site_media from public, anon, authenticated, service_role;
-- RLS on, no grant, no policy. Access is through the functions below.

-- ---------------------------------------------------------------------------
-- 2. The page check also guards pictures: only a ready uploaded picture may be referenced
-- ---------------------------------------------------------------------------
-- Same body as 20261206090001 plus the picture loop. It was immutable; reading and locking site_media makes it volatile (FOR SHARE is not allowed otherwise). A shared lock on
-- the picture row makes a save or a publish wait for a concurrent delete of that picture (which takes the row lock).
create or replace function app.site_content_check(p_kind text, p_content jsonb)
returns void language plpgsql set search_path = '' as $$
declare
  v_allowed text[] := case p_kind
    when 'landing' then array['hero_accordion', 'audience_cards']
    when 'audience' then array['audience_page']
    when 'marketplace_home' then array['deals_bar', 'campaign_hero', 'shortcuts', 'flash_window', 'collection_banner', 'percent_banner', 'newsletter']
    else array[]::text[] end;
  v_section jsonb;
  v_ids     text[] := array[]::text[];
  v_id      text;
  v_pic     text;
begin
  if p_content is null or jsonb_typeof(p_content) <> 'object' or p_content -> 'schema' is distinct from to_jsonb(1)
     or jsonb_typeof(p_content -> 'sections') is distinct from 'array' then
    raise exception 'invalid page content' using errcode = '22023';
  end if;
  if length(p_content::text) > 200000 or jsonb_array_length(p_content -> 'sections') > 40 then
    raise exception 'page content is too large' using errcode = '22023';
  end if;
  for v_section in select value from jsonb_array_elements(p_content -> 'sections') loop
    if jsonb_typeof(v_section) <> 'object' or jsonb_typeof(v_section -> 'id') is distinct from 'string'
       or jsonb_typeof(v_section -> 'data') is distinct from 'object' then
      raise exception 'invalid page section' using errcode = '22023';
    end if;
    v_id := v_section ->> 'id';
    if v_id !~ '^[a-z0-9_-]{1,40}$' or v_id = any (v_ids) then
      raise exception 'invalid or duplicate section id' using errcode = '22023';
    end if;
    v_ids := v_ids || v_id;
    if not coalesce((v_section -> 'data' ->> 'type') = any (v_allowed), false) then
      raise exception 'section type is not allowed on this page' using errcode = '22023';
    end if;
  end loop;
  for v_pic in select distinct m[1] from regexp_matches(p_content::text, '/site-media/([0-9a-f-]{36})\.(?:png|jpg|webp)', 'g') as m loop
    perform 1 from public.site_media s where s.id::text = v_pic and s.status = 'ready' for share;
    if not found then
      raise exception 'a picture used on the page is not available' using errcode = '22023';
    end if;
  end loop;
end;
$$;
revoke all on function app.site_content_check(text, jsonb) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Admin functions
-- ---------------------------------------------------------------------------
-- Reserves a place and returns the id and the key. Counts ready pictures and pending ones younger than an hour.
create or replace function public.admin_site_media_prepare(p_content_type text, p_label text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := app.site_content_require(true);
  v_id    uuid := gen_random_uuid();
  v_label text := nullif(btrim(p_label), '');
  v_count integer;
  v_bytes bigint;
  v_key   text;
begin
  if p_content_type is null or p_content_type not in ('image/png', 'image/jpeg', 'image/webp') then
    raise exception 'unsupported picture type' using errcode = '22023';
  end if;
  if v_label is not null and char_length(v_label) > 80 then
    raise exception 'the name is too long' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('site_media_cap'));
  select count(*), coalesce(sum(coalesce(s.size_bytes, 5242880)), 0) into v_count, v_bytes
    from public.site_media s
   where s.status = 'ready' or (s.status = 'pending' and s.created_at > now() - interval '1 hour');
  if v_count >= 300 or v_bytes >= 524288000 then
    raise exception 'the picture library is full' using errcode = '54000';
  end if;
  v_key := 'site/shared/' || v_id::text || '/original.' ||
    case p_content_type when 'image/png' then 'png' when 'image/jpeg' then 'jpg' else 'webp' end;
  insert into public.site_media (id, storage_key, content_type, label, uploaded_by)
  values (v_id, v_key, p_content_type, v_label, v_actor);
  return jsonb_build_object('id', v_id, 'storage_key', v_key);
end;
$$;
revoke all on function public.admin_site_media_prepare(text, text) from public, anon, authenticated, service_role;
grant execute on function public.admin_site_media_prepare(text, text) to authenticated;

-- The bytes are stored and verified: the picture becomes ready.
create or replace function public.admin_site_media_finalize(p_id uuid, p_size integer, p_sha256 text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform app.site_content_require(true);
  update public.site_media s
     set status = 'ready', size_bytes = p_size, sha256 = p_sha256, ready_at = now()
   where s.id = p_id and s.status = 'pending';
  if not found then
    raise exception 'unknown or finished picture' using errcode = '22023';
  end if;
  return true;
end;
$$;
revoke all on function public.admin_site_media_finalize(uuid, integer, text) from public, anon, authenticated, service_role;
grant execute on function public.admin_site_media_finalize(uuid, integer, text) to authenticated;

-- A failed or refused upload gives its place back at once (ADR-0032).
create or replace function public.admin_site_media_abandon(p_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform app.site_content_require(true);
  delete from public.site_media s where s.id = p_id and s.status = 'pending';
  return found;
end;
$$;
revoke all on function public.admin_site_media_abandon(uuid) from public, anon, authenticated, service_role;
grant execute on function public.admin_site_media_abandon(uuid) to authenticated;

-- Ready pictures, newest first, with whether a draft or a published page uses each one.
create or replace function public.admin_site_media_list()
returns table (id uuid, content_type text, size_bytes integer, label text, created_at timestamptz, in_use boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.site_content_require(false);
  return query
    select s.id, s.content_type, s.size_bytes, s.label, s.created_at,
           exists (select 1
                     from public.site_pages p
                     left join public.site_page_versions v on v.id = p.published_version_id
                    where position('/site-media/' || s.id::text in coalesce(v.content::text, '') || ' ' || coalesce(p.draft::text, '')) > 0)
      from public.site_media s
     where s.status = 'ready'
     order by s.created_at desc, s.id
     limit 500;
end;
$$;
revoke all on function public.admin_site_media_list() from public, anon, authenticated, service_role;
grant execute on function public.admin_site_media_list() to authenticated;

-- Marks a picture deleted and returns its key so the caller can remove the bytes. A picture used by a draft or by a
-- published page is refused.
create or replace function public.admin_site_media_delete(p_id uuid, p_reason text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_actor  uuid := app.site_content_require(true);
  v_reason text := app.site_content_reason(p_reason);
  m        public.site_media%rowtype;
begin
  select * into m from public.site_media s where s.id = p_id and s.status = 'ready' for update;
  if not found then
    raise exception 'unknown picture' using errcode = '22023';
  end if;
  if exists (select 1
               from public.site_pages p
               left join public.site_page_versions v on v.id = p.published_version_id
              where position('/site-media/' || m.id::text in coalesce(v.content::text, '') || ' ' || coalesce(p.draft::text, '')) > 0) then
    raise exception 'the picture is used by a page' using errcode = '23503';
  end if;
  update public.site_media s
     set status = 'deleted', deleted_at = now(), deleted_by = v_actor, delete_reason = v_reason
   where s.id = p_id;
  return m.storage_key;
end;
$$;
revoke all on function public.admin_site_media_delete(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.admin_site_media_delete(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Public read (the delivery route)
-- ---------------------------------------------------------------------------
create or replace function public.site_media_public(p_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('storage_key', s.storage_key, 'content_type', s.content_type)
    from public.site_media s
   where s.id = p_id and s.status = 'ready';
$$;
revoke all on function public.site_media_public(uuid) from public, anon, authenticated, service_role;
grant execute on function public.site_media_public(uuid) to anon, authenticated;
comment on function public.site_media_public(uuid) is
  'Where a ready uploaded picture lives. Site pictures are public once a page shows them; the id is a random uuid.';
