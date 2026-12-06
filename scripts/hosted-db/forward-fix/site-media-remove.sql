-- Forward-fix "site-media": remove what 20261206120001_site_media.sql added and put back what it replaced.
-- NOT a down migration and NOT applied anywhere. Use only with the owner's explicit approval, on a hosted database, through the Supabase migration path
-- as a NEW migration (never the SQL Editor), and only if the migration must be undone.
-- ROLL THE FRONTEND BACK FIRST (and keep SITE_MEDIA_UPLOAD_ENABLED="false"): the library, the upload routes and /site-media/* call these functions, and SQL
-- cannot see which frontend is deployed. Unpublish and discard any page that names a /site-media/ picture first.
--
-- Puts app.site_content_check back to its 20261206090001 body (same signature, so its grants are unchanged), drops the 6 public functions, the trigger, the
-- trigger function and the table public.site_media. Bytes already in the site bucket are NOT touched (object storage is outside the database); remove them by hand.
-- SAFETY: RAISES (nothing is changed) after a later migration, while public.site_media holds ANY row (an uploaded picture is data: restore a snapshot to undo
-- that, never this file), while a site page or version names a /site-media/ picture, or once another function uses one of the functions of this plan.
-- Idempotent. Proved on a clean replay by scripts/hosted-db/site-media-scratch-proof.mjs.
begin;

do $guard$
declare
  n bigint;
begin
  select count(*) into n from supabase_migrations.schema_migrations where version > '20261206120001';
  if n <> 0 then raise exception 'site-media forward-fix refused: % later migration(s) are applied', n; end if;
  if to_regclass('public.site_media') is not null then
    execute 'select count(*) from public.site_media' into n;
    if n <> 0 then raise exception 'site-media forward-fix refused: public.site_media holds % row(s)', n; end if;
  end if;
  if to_regclass('public.site_pages') is not null then
    select count(*) into n from public.site_pages p
      left join public.site_page_versions v on v.id = p.published_version_id
     where position('/site-media/' in coalesce(v.content::text, '') || ' ' || coalesce(p.draft::text, '')) > 0;
    if n <> 0 then raise exception 'site-media forward-fix refused: % page(s) name an uploaded picture', n; end if;
  end if;
  select count(*) into n from pg_proc p where p.pronamespace in ('app'::regnamespace, 'public'::regnamespace)
    and p.proname not in ('admin_site_media_prepare', 'admin_site_media_finalize', 'admin_site_media_abandon', 'admin_site_media_list', 'admin_site_media_delete', 'site_media_public', 'site_media_guard', 'site_content_check')
    and p.prosrc ~ '\m(admin_site_media_prepare|admin_site_media_finalize|admin_site_media_abandon|admin_site_media_list|admin_site_media_delete|site_media_public|site_media_guard|site_media)\M';
  if n <> 0 then raise exception 'site-media forward-fix refused: % other function(s) use an object of this plan', n; end if;
end
$guard$;

-- app.site_content_check: the 20261206090001 body (shape check only, immutable)
create or replace function app.site_content_check(p_kind text, p_content jsonb)
returns void language plpgsql immutable set search_path = '' as $$
declare
  v_allowed text[] := case p_kind
    when 'landing' then array['hero_accordion', 'audience_cards']
    when 'audience' then array['audience_page']
    when 'marketplace_home' then array['deals_bar', 'campaign_hero', 'shortcuts', 'flash_window', 'collection_banner', 'percent_banner', 'newsletter']
    else array[]::text[] end;
  v_section jsonb;
  v_ids     text[] := array[]::text[];
  v_id      text;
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
end;
$$;
revoke all on function app.site_content_check(text, jsonb) from public, anon, authenticated, service_role;

drop function if exists public.admin_site_media_prepare(text, text);
drop function if exists public.admin_site_media_finalize(uuid, integer, text);
drop function if exists public.admin_site_media_abandon(uuid);
drop function if exists public.admin_site_media_list();
drop function if exists public.admin_site_media_delete(uuid, text);
drop function if exists public.site_media_public(uuid);
drop table if exists public.site_media;
drop function if exists app.site_media_guard();

commit;
