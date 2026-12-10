-- Unified product, step 7: package offers can contain unified products (ADR-0042). Additive and backward compatible:
-- an offer item names EITHER a legacy product (product_id) OR a unified product (marketplace_product_id, a soft reference,
-- test 122 K3). The callers keep sending {"product_id": <uuid>, "quantity": n}: the id decides which table it is. Independent
-- publishers keep their legacy products. Existing offers are untouched.
--
--   1. product_offer_items: marketplace_product_id, a surrogate key, exactly-one-product check.
--   2. validation / save / status / liveness / public json / feed search: unified products accepted and checked
--      (owner's, not archived; published offers need every unified product visible to B2B).
--   3. views own_product_offers / own_product_offer_links count and list both kinds.
-- Function patches are guarded text replacements of the live definitions: a missing text aborts the migration.

create or replace function pg_temp.patch_offer_fn(p_fn regprocedure, p_old text, p_new text)
returns void
language plpgsql
as $$
declare
  v_def text := pg_get_functiondef(p_fn);
begin
  if position(p_old in v_def) = 0 then
    raise exception 'offer patch: % does not contain %', p_fn, left(p_old, 80);
  end if;
  execute replace(v_def, p_old, p_new);
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. items
-- ---------------------------------------------------------------------------
alter table public.product_offer_items
  add column id uuid not null default gen_random_uuid(),
  add column marketplace_product_id uuid;
alter table public.product_offer_items drop constraint product_offer_items_pkey;
alter table public.product_offer_items add constraint product_offer_items_pkey primary key (id);
alter table public.product_offer_items alter column product_id drop not null;
alter table public.product_offer_items
  add constraint ck_offer_items_one_product check ((product_id is null) <> (marketplace_product_id is null));
create unique index uq_offer_items_legacy_product on public.product_offer_items (offer_id, product_id) where product_id is not null;
create unique index uq_offer_items_unified_product on public.product_offer_items (offer_id, marketplace_product_id) where marketplace_product_id is not null;
create index ix_offer_items_unified_product on public.product_offer_items (marketplace_product_id) where marketplace_product_id is not null;
comment on column public.product_offer_items.marketplace_product_id is
  'The unified product this line includes. A soft reference with no foreign key (the marketplace tables are never referenced from the B2B tables, test 122 K3).';

-- ---------------------------------------------------------------------------
-- 2a. validation: a product of the owner, legacy or unified
-- ---------------------------------------------------------------------------
select pg_temp.patch_offer_fn('app.offer_validate_package(uuid,numeric,timestamptz,timestamptz,jsonb,text[])'::regprocedure,
$old$  select count(*) into v_n from public.products p
   where p.id = any (v_seen) and p.publisher_id = p_publisher_id and p.deleted_at is null and p.archived_at is null;$old$,
$new$  select (select count(*) from public.products p
                  where p.id = any (v_seen) and p.publisher_id = p_publisher_id and p.deleted_at is null and p.archived_at is null)
         + (select count(*) from public.marketplace_products m
              join public.publishers pb on pb.id = p_publisher_id and pb.organization_id = m.seller_organization_id
             where m.id = any (v_seen) and m.status <> 'archived')
    into v_n;$new$);

-- ---------------------------------------------------------------------------
-- 2b. save (organization offers): store each item in its own column; a published offer needs its unified products visible
-- ---------------------------------------------------------------------------
select pg_temp.patch_offer_fn('public.own_offer_save(uuid,uuid,integer,text,text,numeric,numeric,timestamptz,timestamptz,jsonb,text[])'::regprocedure,
$old$  insert into public.product_offer_items (offer_id, product_id, organization_id, quantity, position)
  select v_id, (e.value ->> 'product_id')::uuid, p_org_id, (e.value ->> 'quantity')::numeric::integer, (e.ord - 1)::smallint
    from jsonb_array_elements(p_items) with ordinality as e(value, ord);$old$,
$new$  insert into public.product_offer_items (offer_id, product_id, marketplace_product_id, organization_id, quantity, position)
  select v_id,
         case when m.id is null then (e.value ->> 'product_id')::uuid end,
         m.id,
         p_org_id, (e.value ->> 'quantity')::numeric::integer, (e.ord - 1)::smallint
    from jsonb_array_elements(p_items) with ordinality as e(value, ord)
    left join public.marketplace_products m on m.id = (e.value ->> 'product_id')::uuid;$new$);

select pg_temp.patch_offer_fn('public.own_offer_save(uuid,uuid,integer,text,text,numeric,numeric,timestamptz,timestamptz,jsonb,text[])'::regprocedure,
$old$      if exists (select 1 from public.products p
                  where p.id in (select (e ->> 'product_id')::uuid from jsonb_array_elements(p_items) e)
                    and p.status <> 'published') then$old$,
$new$      if exists (select 1 from public.products p
                  where p.id in (select (e ->> 'product_id')::uuid from jsonb_array_elements(p_items) e)
                    and p.status <> 'published')
         or exists (select 1 from public.marketplace_products m
                     where m.id in (select (e ->> 'product_id')::uuid from jsonb_array_elements(p_items) e)
                       and not app.marketplace_product_b2b_visible(m.id)) then$new$);

-- ---------------------------------------------------------------------------
-- 2c. status changes: re-validate with the right ids; publishing needs unified products visible to B2B
-- ---------------------------------------------------------------------------
select pg_temp.patch_offer_fn('public.own_offer_set_status(uuid,text,integer)'::regprocedure,
$old$(select coalesce(jsonb_agg(jsonb_build_object('product_id', i.product_id, 'quantity', i.quantity)), '[]'::jsonb)$old$,
$new$(select coalesce(jsonb_agg(jsonb_build_object('product_id', coalesce(i.product_id, i.marketplace_product_id), 'quantity', i.quantity)), '[]'::jsonb)$new$);

select pg_temp.patch_offer_fn('public.own_offer_set_status(uuid,text,integer)'::regprocedure,
$old$    if exists (select 1 from public.product_offer_items i join public.products p on p.id = i.product_id
                where i.offer_id = v_o.id and p.status <> 'published') then$old$,
$new$    if exists (select 1 from public.product_offer_items i join public.products p on p.id = i.product_id
                where i.offer_id = v_o.id and p.status <> 'published')
       or exists (select 1 from public.product_offer_items i join public.marketplace_products m on m.id = i.marketplace_product_id
                where i.offer_id = v_o.id and not app.marketplace_product_b2b_visible(m.id)) then$new$);

-- ---------------------------------------------------------------------------
-- 2d. liveness: every item, legacy or unified, must be currently valid
-- ---------------------------------------------------------------------------
select pg_temp.patch_offer_fn('app.offer_is_live(uuid)'::regprocedure,
$old$       and not exists (
             select 1
               from public.product_offer_items i
               left join public.products p on p.id = i.product_id
              where i.offer_id = o.id
                and (p.id is null or p.status <> 'published' or p.deleted_at is not null or p.archived_at is not null))$old$,
$new$       and not exists (
             select 1
               from public.product_offer_items i
               left join public.products p on p.id = i.product_id
              where i.offer_id = o.id and i.product_id is not null
                and (p.id is null or p.status <> 'published' or p.deleted_at is not null or p.archived_at is not null))
       and not exists (
             select 1
               from public.product_offer_items i
              where i.offer_id = o.id and i.marketplace_product_id is not null
                and not app.marketplace_product_b2b_visible(i.marketplace_product_id))$new$);

-- ---------------------------------------------------------------------------
-- 2e. public json: the unified items follow the legacy ones (name Arabic-first, photo = the product's cover)
-- ---------------------------------------------------------------------------
select pg_temp.patch_offer_fn('app.offer_public_json(uuid)'::regprocedure,
$old$        from public.product_offer_items i
        join public.products p on p.id = i.product_id
       where i.offer_id = o.id), '[]'::jsonb))$old$,
$new$        from public.product_offer_items i
        join public.products p on p.id = i.product_id
       where i.offer_id = o.id), '[]'::jsonb)
      || coalesce((
      select jsonb_agg(jsonb_build_object(
               'product_id', m.id,
               'name', coalesce(nullif(btrim(m.name_ar), ''), m.name_en),
               'name_en', m.name_en,
               'code', m.external_ref,
               'quantity', i.quantity,
               'unit', app.marketplace_product_rfq_unit(m.id)::text,
               'brand', m.brand,
               'description', left(coalesce(nullif(btrim(m.description_ar), ''), m.description_en), 250),
               'category_code', (select c.key from public.marketplace_product_types t
                                   join public.marketplace_categories c on c.id = t.category_id where t.id = m.product_type_id),
               'category_name_ar', (select c.name_ar from public.marketplace_product_types t
                                      join public.marketplace_categories c on c.id = t.category_id where t.id = m.product_type_id),
               'category_name_en', (select c.name_en from public.marketplace_product_types t
                                      join public.marketplace_categories c on c.id = t.category_id where t.id = m.product_type_id),
               'colors', '[]'::jsonb,
               'color_items', '[]'::jsonb,
               'image_key', (select x.object_key from public.marketplace_product_images x
                              where x.product_id = m.id and x.upload_state = 'confirmed' and x.status = 'verified' and x.content_valid is true
                              order by (x.variant_id is not null), (not x.is_primary), x.sort_order limit 1),
               'image_kind', 'marketplace')
             order by i.position, m.name_ar)
        from public.product_offer_items i
        join public.marketplace_products m on m.id = i.marketplace_product_id
       where i.offer_id = o.id), '[]'::jsonb))$new$);

-- ---------------------------------------------------------------------------
-- 2f. the offers page search also matches unified product names and codes
-- ---------------------------------------------------------------------------
select pg_temp.patch_offer_fn('public.offers_feed_page(uuid,integer,integer,text,text,text,text,text,boolean)'::regprocedure,
$old$                          and (lower(p.name) like v_like escape '\' or lower(coalesce(p.sku, '')) like v_like escape '\')))$old$,
$new$                          and (lower(p.name) like v_like escape '\' or lower(coalesce(p.sku, '')) like v_like escape '\'))
            or exists (select 1 from public.product_offer_items i join public.marketplace_products m on m.id = i.marketplace_product_id
                        where i.offer_id = e.id
                          and (lower(m.name_ar) like v_like escape '\' or lower(m.name_en) like v_like escape '\'
                               or lower(coalesce(m.external_ref, '')) like v_like escape '\')))$new$);

-- The category filter matches a legacy canonical code OR a Marketplace category key.
select pg_temp.patch_offer_fn('public.offers_feed_page(uuid,integer,integer,text,text,text,text,text,boolean)'::regprocedure,
$old$                        where i.offer_id = e.id and p.category_code = p_category))$old$,
$new$                        where i.offer_id = e.id and p.category_code = p_category)
            or exists (select 1 from public.product_offer_items i
                         join public.marketplace_products m on m.id = i.marketplace_product_id
                         join public.marketplace_product_types t on t.id = m.product_type_id
                         join public.marketplace_categories c on c.id = t.category_id
                        where i.offer_id = e.id and c.key = p_category))$new$);

-- ---------------------------------------------------------------------------
-- 3. owner views (same columns, same grants)
-- ---------------------------------------------------------------------------
-- The views run as the caller, who may not execute the internal visibility helper. This definer function answers only one
-- question, and only to a member of the offer's organization: how many of its unified products are no longer visible to B2B.
create or replace function app.offer_hidden_unified_items(p_offer_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
    from public.product_offer_items i
    join public.product_offers o on o.id = i.offer_id
   where i.offer_id = p_offer_id and i.marketplace_product_id is not null
     and app.is_org_member(o.organization_id)
     and not app.marketplace_product_b2b_visible(i.marketplace_product_id);
$$;
revoke all on function app.offer_hidden_unified_items(uuid) from public, anon, service_role;
grant execute on function app.offer_hidden_unified_items(uuid) to authenticated;

create or replace view public.own_product_offers with (security_invoker = true) as
select o.id,
       o.organization_id,
       o.title,
       o.description,
       o.total_price,
       o.reference_price,
       o.currency,
       o.starts_at,
       o.ends_at,
       o.status,
       o.version,
       o.published_at,
       o.archived_at,
       o.created_by,
       o.created_at,
       o.updated_at,
       app.offer_phase(o.status, o.starts_at, o.ends_at) as phase,
       (select count(*)::integer from public.product_offer_items i where i.offer_id = o.id) as item_count,
       (select coalesce(sum(i.quantity), 0::bigint)::integer from public.product_offer_items i where i.offer_id = o.id) as total_quantity,
       ((select count(*)::integer
           from public.product_offer_items i
           left join public.products p on p.id = i.product_id
          where i.offer_id = o.id and i.product_id is not null
            and (p.id is null or p.status <> 'published'::public.product_status or p.deleted_at is not null or p.archived_at is not null))
        + app.offer_hidden_unified_items(o.id)) as invalid_item_count,
       coalesce((select array_agg(a.audience order by a.audience) from public.product_offer_audiences a where a.offer_id = o.id), '{}'::text[]) as audiences,
       lower(o.title || ' ' || coalesce((select string_agg(p.name || ' ' || coalesce(p.sku, ''), ' ')
                                           from public.product_offer_items i join public.products p on p.id = i.product_id
                                          where i.offer_id = o.id), '')
                     || ' ' || coalesce((select string_agg(m.name_ar || ' ' || m.name_en || ' ' || coalesce(m.external_ref, ''), ' ')
                                           from public.product_offer_items i join public.marketplace_products m on m.id = i.marketplace_product_id
                                          where i.offer_id = o.id), '')) as search_text,
       o.publisher_id
  from public.product_offers o;

create or replace view public.own_product_offer_links with (security_invoker = true) as
select coalesce(i.product_id, i.marketplace_product_id) as product_id, i.offer_id, i.organization_id, i.quantity,
       app.offer_phase(o.status, o.starts_at, o.ends_at) as phase
  from public.product_offer_items i
  join public.product_offers o on o.id = i.offer_id;
