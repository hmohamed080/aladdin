-- Subscription plans: the catalogue behind the public /plans page (docs/database/subscription-plans.md; owner approval
-- 2026-12-19).
--
-- WHAT: plans, feature groups, features and each plan's value for each feature; the page texts; numbered, immutable
-- published versions; an event history.
--
-- THIS MIGRATION PUBLISHES NOTHING. It seeds a draft only, so /plans shows "coming soon" until a Super Admin publishes.
-- It assigns no organization to a plan and enforces no limit.
--
-- ONE DOCUMENT: the Admin saves, a publish snapshots, a restore writes back and the public page renders the same JSON
-- shape. The tables are its relational form, so ids survive a save and a later organization link has something to point at.
--
-- THE GATE is the database: every write is a SECURITY DEFINER function that checks the admin permission and the shape.
--
-- PERMISSIONS (new):
--   plans.view    Administrator and higher
--   plans.manage  Super Admin

-- ---------------------------------------------------------------------------
-- 1. Permissions
-- ---------------------------------------------------------------------------
insert into public.admin_permissions (key, resource, action, description, sort_order) values
  ('plans.view', 'plans', 'view',
   'See the subscription plans, their draft and their published versions (Administrator and higher).', 116),
  ('plans.manage', 'plans', 'manage',
   'Edit, publish, restore and unpublish the subscription plans (Super Admin only).', 117)
on conflict (key) do nothing;

insert into public.admin_role_permissions (role_id, permission_key, is_locked)
select r.id, p.key, true
  from public.admin_roles r
 cross join (values ('plans.view'), ('plans.manage')) as p(key)
 where r.key = 'super_admin'
on conflict (role_id, permission_key) do nothing;

insert into public.admin_role_permissions (role_id, permission_key, is_locked)
select r.id, 'plans.view', true
  from public.admin_roles r
 where r.key = 'administrator'
on conflict (role_id, permission_key) do nothing;

-- ---------------------------------------------------------------------------
-- 2. Tables
-- ---------------------------------------------------------------------------
create table public.subscription_plans (
  id       uuid    primary key default gen_random_uuid(),
  key      text    not null,
  name     text    not null,
  status   text    not null,
  icon     text    not null,
  bullets  jsonb   not null default '[]'::jsonb,
  position integer not null,
  constraint subscription_plans_key_uq unique (key),
  constraint subscription_plans_key_ck check (key ~ '^[a-z][a-z0-9_]{0,39}$'),
  constraint subscription_plans_status_ck check (status in ('available', 'coming_soon', 'hidden'))
);
comment on table public.subscription_plans is 'Draft plans. key is stable and is what a later organization link refers to.';

create table public.plan_feature_groups (
  id       uuid    primary key default gen_random_uuid(),
  key      text    not null,
  title    jsonb   not null,
  icon     text    not null,
  position integer not null,
  constraint plan_feature_groups_key_uq unique (key),
  constraint plan_feature_groups_key_ck check (key ~ '^[a-z][a-z0-9_]{0,39}$')
);

create table public.plan_features (
  id       uuid    primary key default gen_random_uuid(),
  key      text    not null,
  group_id uuid    not null references public.plan_feature_groups (id) on delete cascade,
  title    jsonb   not null,
  type     text    not null,
  position integer not null,
  constraint plan_features_key_uq unique (key),
  constraint plan_features_key_ck check (key ~ '^[a-z][a-z0-9_]{0,39}$'),
  constraint plan_features_type_ck check (type in ('check', 'limit'))
);
create index plan_features_group_idx on public.plan_features (group_id);

create table public.plan_feature_values (
  feature_id  uuid    not null references public.plan_features (id) on delete cascade,
  plan_id     uuid    not null references public.subscription_plans (id) on delete cascade,
  included    boolean not null,
  limit_value integer,
  primary key (feature_id, plan_id),
  constraint plan_feature_values_limit_ck check (limit_value between 1 and 1000000)
);
comment on column public.plan_feature_values.limit_value is 'Null on an included limit feature means unlimited. Nothing enforces it yet.';
create index plan_feature_values_plan_idx on public.plan_feature_values (plan_id);

create table public.plan_page_versions (
  id           bigint generated always as identity primary key,
  number       integer     not null,
  content      jsonb       not null,
  published_at timestamptz not null default now(),
  published_by uuid        not null,
  constraint plan_page_versions_number_uq unique (number),
  constraint plan_page_versions_number_ck check (number >= 1)
);
comment on table public.plan_page_versions is 'Immutable published copies of the whole plans document.';

-- one row
create table public.plan_page_drafts (
  id                   boolean     primary key default true,
  page                 jsonb       not null,
  draft_version        integer     not null default 0,
  draft_updated_at     timestamptz,
  draft_updated_by     uuid,
  published_version_id bigint      references public.plan_page_versions (id) on delete restrict,
  constraint plan_page_drafts_single_ck check (id)
);

create table public.plan_page_events (
  id             bigint generated always as identity primary key,
  at             timestamptz not null default now(),
  action         text        not null check (action in ('publish', 'unpublish', 'restore')),
  version_number integer,
  actor_id       uuid        not null,
  reason         text        not null check (char_length(btrim(reason)) between 3 and 500)
);
comment on table public.plan_page_events is 'Append-only history. Actor carries no foreign key: audit outlives accounts.';

create trigger plan_page_versions_append_only
  before update or delete on public.plan_page_versions
  for each row execute function app.site_content_append_only();
create trigger plan_page_events_append_only
  before update or delete on public.plan_page_events
  for each row execute function app.site_content_append_only();

-- all seven: RLS on, no grant, no policy. Access is through the functions below.
alter table public.subscription_plans   enable row level security;
alter table public.plan_feature_groups  enable row level security;
alter table public.plan_features        enable row level security;
alter table public.plan_feature_values  enable row level security;
alter table public.plan_page_drafts     enable row level security;
alter table public.plan_page_versions   enable row level security;
alter table public.plan_page_events     enable row level security;
revoke all on public.subscription_plans  from public, anon, authenticated, service_role;
revoke all on public.plan_feature_groups from public, anon, authenticated, service_role;
revoke all on public.plan_features       from public, anon, authenticated, service_role;
revoke all on public.plan_feature_values from public, anon, authenticated, service_role;
revoke all on public.plan_page_drafts    from public, anon, authenticated, service_role;
revoke all on public.plan_page_versions  from public, anon, authenticated, service_role;
revoke all on public.plan_page_events    from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Internal helpers
-- ---------------------------------------------------------------------------
-- A {ar, en} text: both strings, Arabic not blank. English may be empty (the page falls back to Arabic).
create or replace function app.plans_is_text(p jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(
    jsonb_typeof(p) = 'object'
    and jsonb_typeof(p -> 'ar') = 'string' and char_length(btrim(p ->> 'ar')) > 0 and char_length(p ->> 'ar') <= 500
    and jsonb_typeof(p -> 'en') = 'string' and char_length(p ->> 'en') <= 500,
    false);
$$;
revoke all on function app.plans_is_text(jsonb) from public, anon, authenticated, service_role;

create or replace function app.plans_check(p jsonb)
returns void language plpgsql immutable set search_path = '' as $$
declare
  c_key    constant text := '^[a-z][a-z0-9_]{0,39}$';
  v_page   jsonb := p -> 'page';
  v_item   jsonb;
  v_group  jsonb;
  v_feat   jsonb;
  v_pair   record;
  v_plans  text[] := array[]::text[];
  v_groups text[] := array[]::text[];
  v_feats  text[] := array[]::text[];
  v_ok     boolean;
begin
  v_ok := coalesce(
    jsonb_typeof(p) = 'object' and p -> 'schema' = to_jsonb(1) and length(p::text) <= 500000
    and jsonb_typeof(v_page) = 'object' and jsonb_typeof(v_page -> 'faq') = 'array' and jsonb_typeof(v_page -> 'cta') = 'object'
    and jsonb_typeof(p -> 'plans') = 'array' and jsonb_typeof(p -> 'groups') = 'array', false);
  if not v_ok then
    raise exception 'invalid plans content' using errcode = '22023';
  end if;

  if not (app.plans_is_text(v_page -> 'title') and app.plans_is_text(v_page -> 'subtitle')
          and app.plans_is_text(v_page -> 'tableTitle') and app.plans_is_text(v_page -> 'faqTitle')
          and app.plans_is_text(v_page -> 'cta' -> 'title') and app.plans_is_text(v_page -> 'cta' -> 'body')
          and app.plans_is_text(v_page -> 'cta' -> 'primary') and app.plans_is_text(v_page -> 'cta' -> 'secondary'))
     or jsonb_array_length(v_page -> 'faq') > 20 or jsonb_array_length(p -> 'plans') > 6
     or jsonb_array_length(p -> 'groups') > 12 then
    raise exception 'invalid plans content' using errcode = '22023';
  end if;

  for v_item in select value from jsonb_array_elements(v_page -> 'faq') loop
    if not (app.plans_is_text(v_item -> 'q') and app.plans_is_text(v_item -> 'a')) then
      raise exception 'invalid plans content' using errcode = '22023';
    end if;
  end loop;

  for v_item in select value from jsonb_array_elements(p -> 'plans') loop
    v_ok := coalesce(
      v_item ->> 'key' ~ c_key and not (v_item ->> 'key') = any (v_plans)
      and jsonb_typeof(v_item -> 'name') = 'string' and char_length(btrim(v_item ->> 'name')) between 1 and 60
      and v_item ->> 'status' in ('available', 'coming_soon', 'hidden')
      and char_length(v_item ->> 'icon') between 1 and 40
      and jsonb_typeof(v_item -> 'bullets') = 'array', false);
    if not v_ok then
      raise exception 'invalid plans content' using errcode = '22023';
    end if;
    if jsonb_array_length(v_item -> 'bullets') > 6
       or exists (select 1 from jsonb_array_elements(v_item -> 'bullets') b where not app.plans_is_text(b.value)) then
      raise exception 'invalid plans content' using errcode = '22023';
    end if;
    v_plans := v_plans || (v_item ->> 'key');
  end loop;

  for v_group in select value from jsonb_array_elements(p -> 'groups') loop
    v_ok := coalesce(
      v_group ->> 'key' ~ c_key and not (v_group ->> 'key') = any (v_groups)
      and app.plans_is_text(v_group -> 'title')
      and char_length(v_group ->> 'icon') between 1 and 40
      and jsonb_typeof(v_group -> 'features') = 'array', false);
    if not v_ok then
      raise exception 'invalid plans content' using errcode = '22023';
    end if;
    if jsonb_array_length(v_group -> 'features') > 40 then
      raise exception 'invalid plans content' using errcode = '22023';
    end if;
    v_groups := v_groups || (v_group ->> 'key');

    for v_feat in select value from jsonb_array_elements(v_group -> 'features') loop
      v_ok := coalesce(
        v_feat ->> 'key' ~ c_key and not (v_feat ->> 'key') = any (v_feats)
        and app.plans_is_text(v_feat -> 'title')
        and v_feat ->> 'type' in ('check', 'limit')
        and jsonb_typeof(v_feat -> 'values') = 'object', false);
      if not v_ok then
        raise exception 'invalid plans content' using errcode = '22023';
      end if;
      v_feats := v_feats || (v_feat ->> 'key');

      for v_pair in select key, value from jsonb_each(v_feat -> 'values') loop
        v_ok := coalesce(
          v_pair.key = any (v_plans)
          and jsonb_typeof(v_pair.value -> 'included') = 'boolean'
          and jsonb_typeof(v_pair.value -> 'limit') in ('null', 'number'), false);
        if not v_ok then
          raise exception 'invalid plans content' using errcode = '22023';
        end if;
        if jsonb_typeof(v_pair.value -> 'limit') = 'number' then
          if (v_pair.value ->> 'limit')::numeric not between 1 and 1000000
             or (v_pair.value ->> 'limit')::numeric <> trunc((v_pair.value ->> 'limit')::numeric) then
            raise exception 'invalid plans content' using errcode = '22023';
          end if;
        end if;
      end loop;
    end loop;
  end loop;
end;
$$;
revoke all on function app.plans_check(jsonb) from public, anon, authenticated, service_role;

-- The working tables as one document.
create or replace function app.plans_document()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'schema', 1,
    'page', d.page,
    'plans', coalesce((
      select jsonb_agg(jsonb_build_object('key', p.key, 'name', p.name, 'status', p.status, 'icon', p.icon, 'bullets', p.bullets)
                       order by p.position)
        from public.subscription_plans p), '[]'::jsonb),
    'groups', coalesce((
      select jsonb_agg(jsonb_build_object('key', g.key, 'title', g.title, 'icon', g.icon, 'features', coalesce((
               select jsonb_agg(jsonb_build_object('key', f.key, 'title', f.title, 'type', f.type, 'values', coalesce((
                        select jsonb_object_agg(p.key, jsonb_build_object('included', v.included, 'limit', v.limit_value))
                          from public.plan_feature_values v
                          join public.subscription_plans p on p.id = v.plan_id
                         where v.feature_id = f.id), '{}'::jsonb)) order by f.position)
                 from public.plan_features f where f.group_id = g.id), '[]'::jsonb)) order by g.position)
        from public.plan_feature_groups g), '[]'::jsonb))
    from public.plan_page_drafts d;
$$;
revoke all on function app.plans_document() from public, anon, authenticated, service_role;

-- Writes a CHECKED document into the working tables. Rows are matched by key, so a kept plan or feature keeps its id.
create or replace function app.plans_apply(p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.subscription_plans as s (key, name, status, icon, bullets, position)
  select x.v ->> 'key', x.v ->> 'name', x.v ->> 'status', x.v ->> 'icon', x.v -> 'bullets', x.n
    from jsonb_array_elements(p -> 'plans') with ordinality x(v, n)
  on conflict (key) do update
     set name = excluded.name, status = excluded.status, icon = excluded.icon, bullets = excluded.bullets, position = excluded.position;

  insert into public.plan_feature_groups (key, title, icon, position)
  select x.v ->> 'key', x.v -> 'title', x.v ->> 'icon', x.n
    from jsonb_array_elements(p -> 'groups') with ordinality x(v, n)
  on conflict (key) do update set title = excluded.title, icon = excluded.icon, position = excluded.position;

  -- features move to their group BEFORE old groups are deleted, or the cascade would take them along
  insert into public.plan_features (key, group_id, title, type, position)
  select f.v ->> 'key', g.id, f.v -> 'title', f.v ->> 'type', f.n
    from jsonb_array_elements(p -> 'groups') x(v)
    join public.plan_feature_groups g on g.key = x.v ->> 'key'
   cross join lateral jsonb_array_elements(x.v -> 'features') with ordinality f(v, n)
  on conflict (key) do update
     set group_id = excluded.group_id, title = excluded.title, type = excluded.type, position = excluded.position;

  delete from public.plan_features t
   where not exists (select 1 from jsonb_array_elements(p -> 'groups') x(v)
                      cross join lateral jsonb_array_elements(x.v -> 'features') f(v)
                      where f.v ->> 'key' = t.key);
  delete from public.plan_feature_groups t
   where not exists (select 1 from jsonb_array_elements(p -> 'groups') x(v) where x.v ->> 'key' = t.key);
  delete from public.subscription_plans t
   where not exists (select 1 from jsonb_array_elements(p -> 'plans') x(v) where x.v ->> 'key' = t.key);

  delete from public.plan_feature_values where true;
  insert into public.plan_feature_values (feature_id, plan_id, included, limit_value)
  select t.id, s.id, (e.value ->> 'included')::boolean, (e.value ->> 'limit')::numeric::integer
    from jsonb_array_elements(p -> 'groups') x(v)
   cross join lateral jsonb_array_elements(x.v -> 'features') f(v)
   cross join lateral jsonb_each(f.v -> 'values') e
    join public.plan_features t on t.key = f.v ->> 'key'
    join public.subscription_plans s on s.key = e.key;
end;
$$;
revoke all on function app.plans_apply(jsonb) from public, anon, authenticated, service_role;

create or replace function app.plans_require(p_manage boolean)
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare
  v_actor uuid := (select auth.uid());
begin
  if v_actor is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if p_manage then
    if not app.has_admin_permission('plans.manage') then
      raise exception 'permission plans.manage is required' using errcode = '42501';
    end if;
  elsif not (app.has_admin_permission('plans.view') or app.has_admin_permission('plans.manage')) then
    raise exception 'permission plans.view is required' using errcode = '42501';
  end if;
  return v_actor;
end;
$$;
revoke all on function app.plans_require(boolean) from public, anon, authenticated, service_role;

-- Locks the draft and refuses a write based on an outdated one.
create or replace function app.plans_lock(p_expected integer)
returns public.plan_page_drafts language plpgsql security definer set search_path = '' as $$
declare
  d public.plan_page_drafts%rowtype;
begin
  select * into d from public.plan_page_drafts where id for update;
  if p_expected is distinct from d.draft_version then
    raise exception 'stale draft' using errcode = '22023';
  end if;
  return d;
end;
$$;
revoke all on function app.plans_lock(integer) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. Public read
-- ---------------------------------------------------------------------------
create or replace function public.plans_published()
returns jsonb language sql stable security definer set search_path = '' as $$
  -- the stored version stays whole (restore needs it); hidden plans are taken out of what is read
  select jsonb_build_object('number', v.number, 'content', v.content || jsonb_build_object(
    'plans', coalesce((select jsonb_agg(p.value order by p.ordinality)
                         from jsonb_array_elements(v.content -> 'plans') with ordinality p
                        where p.value ->> 'status' <> 'hidden'), '[]'::jsonb),
    'groups', coalesce((select jsonb_agg(g.value || jsonb_build_object('features', coalesce((
                                 select jsonb_agg(f.value || jsonb_build_object('values', (f.value -> 'values') - h.keys) order by f.ordinality)
                                   from jsonb_array_elements(g.value -> 'features') with ordinality f), '[]'::jsonb)) order by g.ordinality)
                          from jsonb_array_elements(v.content -> 'groups') with ordinality g), '[]'::jsonb)))
    from public.plan_page_drafts d
    join public.plan_page_versions v on v.id = d.published_version_id
   cross join lateral (select coalesce(array_agg(p.value ->> 'key'), '{}'::text[]) as keys
                         from jsonb_array_elements(v.content -> 'plans') p
                        where p.value ->> 'status' = 'hidden') h;
$$;
revoke all on function public.plans_published() from public, anon, authenticated, service_role;
grant execute on function public.plans_published() to anon, authenticated;
comment on function public.plans_published() is 'The published plans document, or null before the first publish. Published content is public, except hidden plans and their values.';

-- ---------------------------------------------------------------------------
-- 5. Admin RPCs
-- ---------------------------------------------------------------------------
create or replace function public.admin_plans()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  d public.plan_page_drafts%rowtype;
begin
  perform app.plans_require(false);
  select * into d from public.plan_page_drafts where id;
  return jsonb_build_object(
    'draft_version', d.draft_version,
    'draft', app.plans_document(),
    'published', (select jsonb_build_object('number', v.number, 'published_at', v.published_at)
                    from public.plan_page_versions v where v.id = d.published_version_id),
    'versions', coalesce((select jsonb_agg(jsonb_build_object('number', x.number, 'published_at', x.published_at) order by x.number desc)
                            from (select v.number, v.published_at from public.plan_page_versions v
                                   order by v.number desc limit 50) x), '[]'::jsonb),
    'events', coalesce((select jsonb_agg(jsonb_build_object('at', y.at, 'action', y.action, 'version_number', y.version_number, 'reason', y.reason) order by y.id desc)
                          from (select e.id, e.at, e.action, e.version_number, e.reason from public.plan_page_events e
                                 order by e.id desc limit 50) y), '[]'::jsonb));
end;
$$;
revoke all on function public.admin_plans() from public, anon, authenticated, service_role;
grant execute on function public.admin_plans() to authenticated;

create or replace function public.admin_plans_save_draft(p_content jsonb, p_expected_draft_version integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := app.plans_require(true);
  d       public.plan_page_drafts%rowtype;
begin
  d := app.plans_lock(p_expected_draft_version);
  perform app.plans_check(p_content);
  perform app.plans_apply(p_content);
  update public.plan_page_drafts
     set page = p_content -> 'page', draft_version = draft_version + 1, draft_updated_at = now(), draft_updated_by = v_actor
   where id;
  return d.draft_version + 1;
end;
$$;
revoke all on function public.admin_plans_save_draft(jsonb, integer) from public, anon, authenticated, service_role;
grant execute on function public.admin_plans_save_draft(jsonb, integer) to authenticated;

create or replace function public.admin_plans_publish(p_expected_draft_version integer, p_reason text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_actor  uuid := app.plans_require(true);
  v_reason text := app.site_content_reason(p_reason);
  v_doc    jsonb;
  v_number integer;
  v_id     bigint;
begin
  perform app.plans_lock(p_expected_draft_version);
  v_doc := app.plans_document();
  perform app.plans_check(v_doc);
  select coalesce(max(v.number), 0) + 1 into v_number from public.plan_page_versions v;
  insert into public.plan_page_versions (number, content, published_by)
  values (v_number, v_doc, v_actor) returning id into v_id;
  update public.plan_page_drafts set published_version_id = v_id where id;
  insert into public.plan_page_events (action, version_number, actor_id, reason)
  values ('publish', v_number, v_actor, v_reason);
  return v_number;
end;
$$;
revoke all on function public.admin_plans_publish(integer, text) from public, anon, authenticated, service_role;
grant execute on function public.admin_plans_publish(integer, text) to authenticated;

create or replace function public.admin_plans_restore(p_number integer, p_expected_draft_version integer, p_reason text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_actor   uuid := app.plans_require(true);
  v_reason  text := app.site_content_reason(p_reason);
  d         public.plan_page_drafts%rowtype;
  v_content jsonb;
begin
  d := app.plans_lock(p_expected_draft_version);
  select v.content into v_content from public.plan_page_versions v where v.number = p_number;
  if not found then
    raise exception 'unknown version' using errcode = '22023';
  end if;
  perform app.plans_apply(v_content);
  update public.plan_page_drafts
     set page = v_content -> 'page', draft_version = draft_version + 1, draft_updated_at = now(), draft_updated_by = v_actor
   where id;
  insert into public.plan_page_events (action, version_number, actor_id, reason)
  values ('restore', p_number, v_actor, v_reason);
  return d.draft_version + 1;
end;
$$;
revoke all on function public.admin_plans_restore(integer, integer, text) from public, anon, authenticated, service_role;
grant execute on function public.admin_plans_restore(integer, integer, text) to authenticated;

create or replace function public.admin_plans_unpublish(p_reason text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_actor  uuid := app.plans_require(true);
  v_reason text := app.site_content_reason(p_reason);
  v_id     bigint;
  v_number integer;
begin
  select d.published_version_id into v_id from public.plan_page_drafts d where d.id for update;
  if v_id is null then
    return false;
  end if;
  select v.number into v_number from public.plan_page_versions v where v.id = v_id;
  update public.plan_page_drafts set published_version_id = null where id;
  insert into public.plan_page_events (action, version_number, actor_id, reason)
  values ('unpublish', v_number, v_actor, v_reason);
  return true;
end;
$$;
revoke all on function public.admin_plans_unpublish(text) from public, anon, authenticated, service_role;
grant execute on function public.admin_plans_unpublish(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. The starting draft (nothing is published)
-- ---------------------------------------------------------------------------
insert into public.plan_page_drafts (page) values ($page$
{
  "title": {"ar": "اختر الباقة المناسبة لنشاطك", "en": "Choose the plan that fits your business"},
  "subtitle": {"ar": "خطط مرنة تناسب احتياجاتك وتساعدك على توسيع مبيعاتك والوصول لعملاء أكثر.",
               "en": "Flexible plans that fit your needs and help you grow sales and reach more customers."},
  "tableTitle": {"ar": "تفاصيل الباقات", "en": "Plan details"},
  "faqTitle": {"ar": "الأسئلة الشائعة", "en": "Frequently asked questions"},
  "faq": [
    {"q": {"ar": "هل أقدر أبدأ مجانًا؟", "en": "Can I start for free?"},
     "a": {"ar": "أيوه، باقة Aladdin Free متاحة الآن من غير أي رسوم.", "en": "Yes. Aladdin Free is available now at no cost."}},
    {"q": {"ar": "هل الباقات المدفوعة متاحة الآن؟", "en": "Are the paid plans available now?"},
     "a": {"ar": "لسه. Plus وPro وUltra هتتاح قريبًا.", "en": "Not yet. Plus, Pro and Ultra are coming soon."}},
    {"q": {"ar": "متى ستكون باقات Plus وPro وUltra متاحة؟", "en": "When will Plus, Pro and Ultra be available?"},
     "a": {"ar": "هنعلن الموعد هنا أول ما يتحدد.", "en": "We will announce the date here as soon as it is set."}},
    {"q": {"ar": "إزاي أضيف منتجاتي؟", "en": "How do I add my products?"},
     "a": {"ar": "بعد إنشاء حساب المعرض، افتح \"منتجاتي\" واضغط إضافة منتج.",
           "en": "After creating your showroom account, open \"My products\" and press Add product."}},
    {"q": {"ar": "إزاي أتواصل مع فريق الدعم؟", "en": "How do I contact support?"},
     "a": {"ar": "من صفحة \"تواصل معنا\".", "en": "From the \"Contact us\" page."}}
  ],
  "cta": {
    "title": {"ar": "ابدأ الآن مع علاء الدين", "en": "Start with Aladdin today"},
    "body": {"ar": "اعرض منتجاتك وخدماتك وابدأ رحلتك على المنصة.", "en": "Show your products and services and start your journey on the platform."},
    "primary": {"ar": "ابدأ مجانًا", "en": "Start for free"},
    "secondary": {"ar": "تواصل معنا", "en": "Contact us"}
  }
}
$page$::jsonb);

insert into public.subscription_plans (key, name, status, icon, bullets, position) values
  ('free', 'Aladdin Free', 'available', 'box',
   '[{"ar": "عرض حتى 10 منتجات", "en": "Show up to 10 products"}, {"ar": "استقبال طلبات العملاء", "en": "Receive customer orders"}]', 1),
  ('plus', 'Aladdin Plus', 'coming_soon', 'layers',
   '[{"ar": "منتجات أكثر", "en": "More products"}, {"ar": "صور متعددة وبيانات العملاء", "en": "Multiple photos and customer records"}]', 2),
  ('pro', 'Aladdin Pro', 'coming_soon', 'layers',
   '[{"ar": "تقارير المبيعات", "en": "Sales reports"}, {"ar": "الفريق والصلاحيات", "en": "Team and permissions"}]', 3),
  ('ultra', 'Aladdin Ultra', 'coming_soon', 'gem',
   '[{"ar": "أوسع إمكانيات للنمو", "en": "The widest room to grow"}, {"ar": "أدوات وإدارة متقدمة", "en": "Advanced tools and management"}]', 4);

insert into public.plan_feature_groups (key, title, icon, position) values
  ('products', '{"ar": "المنتجات", "en": "Products"}', 'box', 1),
  ('sales', '{"ar": "العملاء والمبيعات", "en": "Customers and sales"}', 'users', 2),
  ('reports', '{"ar": "التقارير", "en": "Reports"}', 'chart', 3),
  ('tools', '{"ar": "أدوات إضافية", "en": "More tools"}', 'tools', 4),
  ('payments', '{"ar": "الدفع", "en": "Payment"}', 'wallet', 5);

insert into public.plan_features (key, group_id, title, type, position)
select f.key, g.id, f.title::jsonb, f.type, f.position
  from (values
    ('product_count',    'products', '{"ar": "عدد المنتجات المعروضة", "en": "Products listed"}', 'limit', 1),
    ('product_options',  'products', '{"ar": "تفاصيل المنتجات والخيارات", "en": "Product details and options"}', 'check', 2),
    ('product_images',   'products', '{"ar": "صور متعددة لكل منتج", "en": "Multiple photos per product"}', 'check', 3),
    ('orders',           'sales',    '{"ar": "استقبال وإدارة طلبات العملاء", "en": "Receive and manage customer orders"}', 'check', 1),
    ('customers',        'sales',    '{"ar": "بيانات العملاء وسجل الطلبات", "en": "Customer records and order history"}', 'check', 2),
    ('sales_reports',    'reports',  '{"ar": "تقارير المبيعات والأداء", "en": "Sales and performance reports"}', 'check', 1),
    ('team',             'tools',    '{"ar": "إدارة الفريق والصلاحيات", "en": "Team and permissions management"}', 'check', 1),
    ('cash_on_delivery', 'payments', '{"ar": "الدفع عند الاستلام", "en": "Cash on delivery"}', 'check', 1),
    ('instapay',         'payments', '{"ar": "الدفع بـ InstaPay", "en": "Payment by InstaPay"}', 'check', 2)
  ) as f(key, group_key, title, type, position)
  join public.plan_feature_groups g on g.key = f.group_key;

-- which plans include each feature; Free and Plus list at most 10 and 1000 products
insert into public.plan_feature_values (feature_id, plan_id, included, limit_value)
select f.id, p.id, p.key = any (string_to_array(x.plans, ',')),
       case when f.key = 'product_count' then case p.key when 'free' then 10 when 'plus' then 1000 end end
  from (values
    ('product_count',    'free,plus,pro,ultra'),
    ('product_options',  'free,plus,pro,ultra'),
    ('product_images',   'plus,pro,ultra'),
    ('orders',           'free,plus,pro,ultra'),
    ('customers',        'plus,pro,ultra'),
    ('sales_reports',    'plus,pro,ultra'),
    ('team',             'pro,ultra'),
    ('cash_on_delivery', 'free,plus,pro,ultra'),
    ('instapay',         'free,plus,pro,ultra')
  ) as x(feature_key, plans)
  join public.plan_features f on f.key = x.feature_key
 cross join public.subscription_plans p;
