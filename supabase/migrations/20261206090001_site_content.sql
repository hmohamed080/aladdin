-- Site content: admin-managed pages (docs/database/site-content.md; owner approval 2026-12-05, phases 1-2).
--
-- WHAT: the editable content of the public pages (landing, audience pages, Marketplace home) with one draft and
-- numbered, immutable published versions per page.
--
-- THIS MIGRATION PUBLISHES NOTHING. A page without a published version keeps the design shipped in the application,
-- so applying it changes no page.
--
-- THE GATE is the database: every write is a SECURITY DEFINER function that checks the admin permission and the shape
-- of the content. The application validates each field (lib/site-content) before saving and again before rendering.
--
-- PERMISSIONS (new):
--   site_content.view    Administrator and higher
--   site_content.manage  Super Admin
-- Publishing, unpublishing, restoring and discarding append a site_page_events row; actors carry no foreign key because
-- audit outlives accounts.

-- ---------------------------------------------------------------------------
-- 1. Permissions
-- ---------------------------------------------------------------------------
insert into public.admin_permissions (key, resource, action, description, sort_order) values
  ('site_content.view', 'site_content', 'view',
   'See the editable public pages, their drafts and their published versions (Administrator and higher).', 84),
  ('site_content.manage', 'site_content', 'manage',
   'Edit, publish, restore and unpublish the content of the public pages (Super Admin only).', 85)
on conflict (key) do nothing;

insert into public.admin_role_permissions (role_id, permission_key, is_locked)
select r.id, p.key, true
  from public.admin_roles r
 cross join (values ('site_content.view'), ('site_content.manage')) as p(key)
 where r.key = 'super_admin'
on conflict (role_id, permission_key) do nothing;

insert into public.admin_role_permissions (role_id, permission_key, is_locked)
select r.id, 'site_content.view', true
  from public.admin_roles r
 where r.key = 'administrator'
on conflict (role_id, permission_key) do nothing;

-- ---------------------------------------------------------------------------
-- 2. Tables
-- ---------------------------------------------------------------------------
create table public.site_pages (
  key                  text        primary key,
  kind                 text        not null,
  draft                jsonb,
  draft_version        integer     not null default 0,
  draft_updated_at     timestamptz,
  draft_updated_by     uuid,
  published_version_id bigint,
  constraint site_pages_key_ck check (key ~ '^[a-z][a-z0-9_-]*(:[a-z][a-z0-9-]*)?$' and char_length(key) <= 60),
  constraint site_pages_kind_ck check (kind in ('landing', 'audience', 'marketplace_home'))
);
comment on table public.site_pages is
  'One row per editable public page. published_version_id null means the page shows the design shipped in the application.';

create table public.site_page_versions (
  id           bigint generated always as identity primary key,
  page_key     text        not null references public.site_pages (key) on delete restrict,
  number       integer     not null,
  content      jsonb       not null,
  published_at timestamptz not null default now(),
  published_by uuid        not null,
  constraint site_page_versions_number_uq unique (page_key, number),
  constraint site_page_versions_id_page_uq unique (id, page_key),
  constraint site_page_versions_number_ck check (number >= 1)
);
comment on table public.site_page_versions is 'Immutable published versions of a page.';

-- composite: a page can only point at a version of itself
alter table public.site_pages
  add constraint site_pages_published_fk foreign key (published_version_id, key)
  references public.site_page_versions (id, page_key) on delete restrict;

create table public.site_page_events (
  id             bigint generated always as identity primary key,
  at             timestamptz not null default now(),
  page_key       text        not null,
  action         text        not null check (action in ('publish', 'unpublish', 'restore', 'discard')),
  version_number integer,
  actor_id       uuid        not null,
  reason         text        not null check (char_length(btrim(reason)) between 3 and 500)
);
comment on table public.site_page_events is
  'Append-only history of page changes. Actor carries no foreign key: audit outlives accounts.';
create index site_page_events_page_idx on public.site_page_events (page_key, id desc);

create or replace function app.site_content_append_only()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception '% is append-only', tg_table_name using errcode = '23514';
end;
$$;
revoke all on function app.site_content_append_only() from public, anon, authenticated, service_role;
create trigger site_page_versions_append_only
  before update or delete on public.site_page_versions
  for each row execute function app.site_content_append_only();
create trigger site_page_events_append_only
  before update or delete on public.site_page_events
  for each row execute function app.site_content_append_only();

alter table public.site_pages         enable row level security;
alter table public.site_page_versions enable row level security;
alter table public.site_page_events   enable row level security;
revoke all on public.site_pages         from public, anon, authenticated, service_role;
revoke all on public.site_page_versions from public, anon, authenticated, service_role;
revoke all on public.site_page_events   from public, anon, authenticated, service_role;
-- all three: RLS on, no grant, no policy. Access is through the functions below.

insert into public.site_pages (key, kind) values
  ('marketplace_home', 'marketplace_home'),
  ('landing', 'landing'),
  ('audience:individuals', 'audience'),
  ('audience:companies', 'audience'),
  ('audience:showrooms', 'audience'),
  ('audience:designers-engineers', 'audience'),
  ('audience:professionals', 'audience');

-- ---------------------------------------------------------------------------
-- 3. Internal helpers
-- ---------------------------------------------------------------------------
-- Shape only: schema 1, a bounded list of sections with unique ids and a section type allowed on this kind of page.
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

create or replace function app.site_content_require(p_manage boolean)
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare
  v_actor uuid := (select auth.uid());
begin
  if v_actor is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if p_manage then
    if not app.has_admin_permission('site_content.manage') then
      raise exception 'permission site_content.manage is required' using errcode = '42501';
    end if;
  elsif not (app.has_admin_permission('site_content.view') or app.has_admin_permission('site_content.manage')) then
    raise exception 'permission site_content.view is required' using errcode = '42501';
  end if;
  return v_actor;
end;
$$;
revoke all on function app.site_content_require(boolean) from public, anon, authenticated, service_role;

-- Locks the page and refuses a write based on an outdated draft.
create or replace function app.site_page_lock(p_key text, p_expected integer)
returns public.site_pages language plpgsql security definer set search_path = '' as $$
declare
  p public.site_pages%rowtype;
begin
  select * into p from public.site_pages where key = p_key for update;
  if not found then
    raise exception 'unknown page' using errcode = '22023';
  end if;
  if p_expected is distinct from p.draft_version then
    raise exception 'stale draft' using errcode = '22023';
  end if;
  return p;
end;
$$;
revoke all on function app.site_page_lock(text, integer) from public, anon, authenticated, service_role;

create or replace function app.site_content_reason(p_reason text)
returns text language plpgsql immutable set search_path = '' as $$
begin
  if p_reason is null or char_length(btrim(p_reason)) not between 3 and 500 then
    raise exception 'a reason of 3-500 characters is required' using errcode = '22023';
  end if;
  return btrim(p_reason);
end;
$$;
revoke all on function app.site_content_reason(text) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. Public read
-- ---------------------------------------------------------------------------
create or replace function public.site_published_page(p_key text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('number', v.number, 'content', v.content)
    from public.site_pages p
    join public.site_page_versions v on v.id = p.published_version_id
   where p.key = p_key;
$$;
revoke all on function public.site_published_page(text) from public, anon, authenticated, service_role;
grant execute on function public.site_published_page(text) to anon, authenticated;
comment on function public.site_published_page(text) is
  'The published content of a public page, or null when the page shows the shipped design. Published content is public.';

-- ---------------------------------------------------------------------------
-- 5. Admin RPCs
-- ---------------------------------------------------------------------------
create or replace function public.admin_site_pages()
returns table (key text, kind text, has_draft boolean, draft_version integer, draft_updated_at timestamptz,
               published_number integer, published_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.site_content_require(false);
  return query
    select p.key, p.kind, p.draft is not null, p.draft_version, p.draft_updated_at, v.number, v.published_at
      from public.site_pages p
      left join public.site_page_versions v on v.id = p.published_version_id
     order by (p.kind <> 'marketplace_home'), (p.kind <> 'landing'), p.key;
end;
$$;
revoke all on function public.admin_site_pages() from public, anon, authenticated, service_role;
grant execute on function public.admin_site_pages() to authenticated;

create or replace function public.admin_site_page(p_key text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  p public.site_pages%rowtype;
begin
  perform app.site_content_require(false);
  select * into p from public.site_pages s where s.key = p_key;
  if not found then
    raise exception 'unknown page' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'key', p.key, 'kind', p.kind, 'draft', p.draft, 'draft_version', p.draft_version, 'draft_updated_at', p.draft_updated_at,
    'published', (select jsonb_build_object('number', v.number, 'content', v.content, 'published_at', v.published_at)
                    from public.site_page_versions v where v.id = p.published_version_id),
    'versions', coalesce((select jsonb_agg(jsonb_build_object('number', x.number, 'published_at', x.published_at) order by x.number desc)
                            from (select v.number, v.published_at from public.site_page_versions v
                                   where v.page_key = p.key order by v.number desc limit 50) x), '[]'::jsonb),
    'events', coalesce((select jsonb_agg(jsonb_build_object('at', y.at, 'action', y.action, 'version_number', y.version_number, 'reason', y.reason) order by y.id desc)
                          from (select e.id, e.at, e.action, e.version_number, e.reason from public.site_page_events e
                                 where e.page_key = p.key order by e.id desc limit 50) y), '[]'::jsonb));
end;
$$;
revoke all on function public.admin_site_page(text) from public, anon, authenticated, service_role;
grant execute on function public.admin_site_page(text) to authenticated;

create or replace function public.admin_site_page_save_draft(p_key text, p_content jsonb, p_expected_draft_version integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := app.site_content_require(true);
  p       public.site_pages%rowtype;
begin
  p := app.site_page_lock(p_key, p_expected_draft_version);
  perform app.site_content_check(p.kind, p_content);
  update public.site_pages s
     set draft = p_content, draft_version = s.draft_version + 1, draft_updated_at = now(), draft_updated_by = v_actor
   where s.key = p_key;
  return p.draft_version + 1;
end;
$$;
revoke all on function public.admin_site_page_save_draft(text, jsonb, integer) from public, anon, authenticated, service_role;
grant execute on function public.admin_site_page_save_draft(text, jsonb, integer) to authenticated;

create or replace function public.admin_site_page_discard_draft(p_key text, p_expected_draft_version integer, p_reason text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_actor  uuid := app.site_content_require(true);
  v_reason text := app.site_content_reason(p_reason);
  p        public.site_pages%rowtype;
begin
  p := app.site_page_lock(p_key, p_expected_draft_version);
  if p.draft is null then
    return p.draft_version;
  end if;
  update public.site_pages s
     set draft = null, draft_version = s.draft_version + 1, draft_updated_at = now(), draft_updated_by = v_actor
   where s.key = p_key;
  insert into public.site_page_events (page_key, action, actor_id, reason) values (p_key, 'discard', v_actor, v_reason);
  return p.draft_version + 1;
end;
$$;
revoke all on function public.admin_site_page_discard_draft(text, integer, text) from public, anon, authenticated, service_role;
grant execute on function public.admin_site_page_discard_draft(text, integer, text) to authenticated;

create or replace function public.admin_site_page_publish(p_key text, p_expected_draft_version integer, p_reason text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_actor  uuid := app.site_content_require(true);
  v_reason text := app.site_content_reason(p_reason);
  p        public.site_pages%rowtype;
  v_number integer;
  v_id     bigint;
begin
  p := app.site_page_lock(p_key, p_expected_draft_version);
  if p.draft is null then
    raise exception 'there is no draft to publish' using errcode = '22023';
  end if;
  perform app.site_content_check(p.kind, p.draft);
  select coalesce(max(v.number), 0) + 1 into v_number from public.site_page_versions v where v.page_key = p_key;
  insert into public.site_page_versions (page_key, number, content, published_by)
  values (p_key, v_number, p.draft, v_actor) returning id into v_id;
  update public.site_pages s
     set published_version_id = v_id, draft = null, draft_version = s.draft_version + 1, draft_updated_at = now(), draft_updated_by = v_actor
   where s.key = p_key;
  insert into public.site_page_events (page_key, action, version_number, actor_id, reason)
  values (p_key, 'publish', v_number, v_actor, v_reason);
  return v_number;
end;
$$;
revoke all on function public.admin_site_page_publish(text, integer, text) from public, anon, authenticated, service_role;
grant execute on function public.admin_site_page_publish(text, integer, text) to authenticated;

create or replace function public.admin_site_page_restore(p_key text, p_number integer, p_expected_draft_version integer, p_reason text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_actor   uuid := app.site_content_require(true);
  v_reason  text := app.site_content_reason(p_reason);
  p         public.site_pages%rowtype;
  v_content jsonb;
begin
  p := app.site_page_lock(p_key, p_expected_draft_version);
  select v.content into v_content from public.site_page_versions v where v.page_key = p_key and v.number = p_number;
  if not found then
    raise exception 'unknown version' using errcode = '22023';
  end if;
  update public.site_pages s
     set draft = v_content, draft_version = s.draft_version + 1, draft_updated_at = now(), draft_updated_by = v_actor
   where s.key = p_key;
  insert into public.site_page_events (page_key, action, version_number, actor_id, reason)
  values (p_key, 'restore', p_number, v_actor, v_reason);
  return p.draft_version + 1;
end;
$$;
revoke all on function public.admin_site_page_restore(text, integer, integer, text) from public, anon, authenticated, service_role;
grant execute on function public.admin_site_page_restore(text, integer, integer, text) to authenticated;

create or replace function public.admin_site_page_unpublish(p_key text, p_reason text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_actor  uuid := app.site_content_require(true);
  v_reason text := app.site_content_reason(p_reason);
  v_number integer;
  v_id     bigint;
begin
  select s.published_version_id into v_id from public.site_pages s where s.key = p_key for update;
  if not found then
    raise exception 'unknown page' using errcode = '22023';
  end if;
  if v_id is null then
    return false;
  end if;
  select v.number into v_number from public.site_page_versions v where v.id = v_id;
  update public.site_pages s set published_version_id = null where s.key = p_key;
  insert into public.site_page_events (page_key, action, version_number, actor_id, reason)
  values (p_key, 'unpublish', v_number, v_actor, v_reason);
  return true;
end;
$$;
revoke all on function public.admin_site_page_unpublish(text, text) from public, anon, authenticated, service_role;
grant execute on function public.admin_site_page_unpublish(text, text) to authenticated;
