-- Unified product, step 5: the "My products" list and lifecycle for the unified product (ADR-0042). Additive.
--
--   marketplace_seller_catalog_page   one page of the organization's products for the My products screen: search, a
--                                     category, the status tab, the sort; the whole-shelf counts for the tabs.
--                                     Status tabs: active = visible to B2B buyers now; inactive = not archived but not
--                                     visible (waiting for review, rejected, or hidden by the seller); archived.
--   marketplace_seller_product_archive_set   "delete" and restore. An archived product is hidden from B2B and from the
--                                     Marketplace at once (visibility requires status <> 'archived'); the row is kept
--                                     so orders and quotes that point at it stay readable.

select app.audit_actions_add(array['marketplace_product.archived', 'marketplace_product.restored']);

create or replace function public.marketplace_seller_catalog_page(
  p_organization_id uuid, p_query text default null, p_category text default null, p_tab text default null,
  p_sort text default 'updated', p_limit integer default 24, p_offset integer default 0)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_limit  integer := least(greatest(coalesce(p_limit, 24), 1), 100);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  v_q      text := nullif(lower(btrim(coalesce(p_query, ''))), '');
  v_result jsonb;
begin
  perform app.marketplace_assert_seller_reader(p_organization_id);
  with base as (
    select p.id, p.name_ar, p.name_en, p.status, p.review_status, p.b2b_visible, p.external_ref, p.created_at, p.updated_at,
           app.marketplace_product_b2b_visible(p.id) as visible_to_b2b,
           t.key as type_key, t.name_ar as type_name_ar, t.name_en as type_name_en,
           c.key as category_key, c.name_ar as category_name_ar, c.name_en as category_name_en,
           coalesce((select array_agg(v.sku order by v.created_at, v.sku) from public.marketplace_product_variants v
                     where v.product_id = p.id and v.status = 'active'), '{}') as skus,
           (select min(v.price_egp) from public.marketplace_product_variants v where v.product_id = p.id and v.status = 'active') as from_price,
           (select x.object_key from public.marketplace_product_images x
             where x.product_id = p.id and x.upload_state = 'confirmed' and x.status <> 'rejected'
             order by (x.variant_id is not null), (not x.is_primary), x.sort_order limit 1) as cover_key
      from public.marketplace_products p
      join public.marketplace_product_types t on t.id = p.product_type_id
      join public.marketplace_categories c on c.id = t.category_id
     where p.seller_organization_id = p_organization_id
  ),
  filtered as (
    select b.* from base b
     where (coalesce(p_category, '') = '' or b.category_key = p_category)
       and (case coalesce(p_tab, '')
              when 'active' then b.visible_to_b2b
              when 'inactive' then b.status <> 'archived' and not b.visible_to_b2b
              when 'archived' then b.status = 'archived'
              else true end)
       and (v_q is null or position(v_q in lower(b.name_ar)) > 0 or position(v_q in lower(b.name_en)) > 0
            or position(v_q in lower(coalesce(b.external_ref, ''))) > 0
            or exists (select 1 from unnest(b.skus) k where position(v_q in lower(k)) > 0))
  ),
  page as (
    select f.* from filtered f
     order by (case when p_sort = 'name' then lower(f.name_en) end) asc nulls last,
              (case when p_sort = 'newest' then f.created_at else f.updated_at end) desc, f.id
     limit v_limit offset v_offset
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'limit', v_limit, 'offset', v_offset,
    'counts', (select jsonb_build_object(
                 'total', count(*),
                 'active', count(*) filter (where visible_to_b2b),
                 'inactive', count(*) filter (where status <> 'archived' and not visible_to_b2b),
                 'archived', count(*) filter (where status = 'archived')) from base),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', s.id, 'name_ar', s.name_ar, 'name_en', s.name_en, 'status', s.status,
               'review_status', s.review_status, 'b2b_visible', s.b2b_visible, 'visible_to_b2b', s.visible_to_b2b,
               'code', s.external_ref, 'skus', to_jsonb(s.skus[1:3]), 'from_price', s.from_price,
               'type_key', s.type_key, 'type_name_ar', s.type_name_ar, 'type_name_en', s.type_name_en,
               'category_key', s.category_key, 'category_name_ar', s.category_name_ar, 'category_name_en', s.category_name_en,
               'cover_key', s.cover_key, 'updated_at', s.updated_at)
             order by (case when p_sort = 'name' then lower(s.name_en) end) asc nulls last,
                      (case when p_sort = 'newest' then s.created_at else s.updated_at end) desc, s.id)
      from page s), '[]'::jsonb))
  into v_result;
  return v_result;
end;
$$;
revoke all on function public.marketplace_seller_catalog_page(uuid, text, text, text, text, integer, integer) from public, anon;
grant execute on function public.marketplace_seller_catalog_page(uuid, text, text, text, text, integer, integer) to authenticated;

create or replace function public.marketplace_seller_product_archive_set(p_product_id uuid, p_archived boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
  v_status text;
  v_new text;
begin
  if (select auth.uid()) is null then
    raise exception 'mp:auth_required' using errcode = '42501';
  end if;
  if p_archived is null then
    raise exception 'mp:archive_invalid' using errcode = '22023';
  end if;
  select seller_organization_id, status into v_org, v_status from public.marketplace_products where id = p_product_id for update;
  if v_org is null or not app.marketplace_can_manage_catalog(v_org) then
    raise exception 'mp:not_permitted' using errcode = '42501';
  end if;
  if p_archived then
    v_new := 'archived';
  elsif v_status = 'archived' then
    v_new := 'draft';   -- restored products are not listed in the Marketplace until published again
  else
    v_new := v_status;
  end if;
  if v_new <> v_status then
    update public.marketplace_products set status = v_new where id = p_product_id;
    if p_archived then
      insert into public.marketplace_product_status_events (product_id, organization_id, action, from_status, to_status, actor_user_id)
      values (p_product_id, v_org, 'archived', v_status, v_new, (select auth.uid()));
    end if;
    perform app.record_audit_event(case when p_archived then 'marketplace_product.archived' else 'marketplace_product.restored' end,
      'marketplace_product', p_product_id, v_org, '{}'::jsonb);
  end if;
  return jsonb_build_object('product_id', p_product_id, 'status', v_new,
                            'visible_to_b2b', app.marketplace_product_b2b_visible(p_product_id));
end;
$$;
revoke execute on function public.marketplace_seller_product_archive_set(uuid, boolean) from public, anon;
grant execute on function public.marketplace_seller_product_archive_set(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- The unified product belongs to ANY live business (supplier, manufacturer, importer, showroom ...): only LISTING in the
-- Marketplace stays showroom-only (seller_is_enabled -> eligible showroom; publication blockers). Guarded text patch.
-- ---------------------------------------------------------------------------
do $patch$
declare
  v_def text := pg_get_functiondef('app.marketplace_product_guard()'::regprocedure);
  v_new text;
begin
  v_new := replace(v_def,
    E'if v_type is distinct from ''showroom_dealer'' or v_deleted is not null then\n      raise exception ''a marketplace seller must be a live showroom organization'' using errcode = ''23514'';',
    E'if v_type is null or v_deleted is not null then\n      raise exception ''a product must belong to a live organization'' using errcode = ''23514'';');
  if v_new = v_def then
    raise exception 'product guard organization patch failed';
  end if;
  execute v_new;
end
$patch$;
