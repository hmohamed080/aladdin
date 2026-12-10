-- Unified product, step 6: the B2B catalog screens read the unified product (ADR-0042). Additive.
--
--   b2b_catalog_page          one page of the products visible to the caller in B2B (approved, shown, audience-matched,
--                             live supplier), with search, a Marketplace category, one supplier, and the total.
--   b2b_catalog_product_get   one product for its detail page: names, supplier, type and category, attributes, the
--                             sellable variants (SKU + unit + attributes) and the image keys. No price, no stock: a B2B
--                             quantity is asked in the RFQ.
-- Both go through app.marketplace_product_b2b_visible_to_viewer, so hiding, archiving, an audience change or a suspended
-- supplier removes a product from them on the next call.

create or replace function public.b2b_catalog_page(
  p_org_id uuid default null, p_query text default null, p_category text default null, p_supplier uuid default null,
  p_limit integer default 24, p_offset integer default 0, p_saved_only boolean default false, p_ids uuid[] default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_aud    text := app.viewer_product_audience(p_org_id);
  v_limit  integer := least(greatest(coalesce(p_limit, 24), 1), 100);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  v_q      text := nullif(lower(btrim(coalesce(p_query, ''))), '');
  v_result jsonb;
begin
  if v_aud is null or (p_org_id is not null and not app.is_org_member(p_org_id)) then
    return jsonb_build_object('total', 0, 'items', '[]'::jsonb);
  end if;
  with base as (
    select p.id, p.seller_organization_id, ss.created_at as saved_at, p.name_ar, p.name_en, p.brand, p.external_ref, p.created_at,
           o.name as supplier_name, coalesce(o.is_verified, true) as supplier_verified, o.slug as supplier_slug,
           t.key as type_key, t.name_ar as type_name_ar, t.name_en as type_name_en,
           c.key as category_key, c.name_ar as category_name_ar, c.name_en as category_name_en,
           (select x.object_key from public.marketplace_product_images x
             where x.product_id = p.id and x.upload_state = 'confirmed' and x.status = 'verified' and x.content_valid is true
             order by (x.variant_id is not null), (not x.is_primary), x.sort_order limit 1) as cover_key
      from public.marketplace_products p
      join public.marketplace_product_types t on t.id = p.product_type_id
      join public.marketplace_categories c on c.id = t.category_id
      join public.organizations o on o.id = p.seller_organization_id and o.deleted_at is null
                                  and o.status = 'active'::public.org_status
      left join public.marketplace_saved_products ss on ss.marketplace_product_id = p.id and ss.organization_id = p_org_id
     where app.marketplace_product_b2b_visible_to_viewer(p.id, p_org_id)
       and (p_org_id is null or p.seller_organization_id <> p_org_id or coalesce(p_saved_only, false))   -- the browser's own products are not in its catalog
       and (not coalesce(p_saved_only, false) or ss.marketplace_product_id is not null)
       and (p_ids is null or p.id = any (p_ids))
       and (coalesce(p_category, '') = '' or c.key = p_category)
       and (p_supplier is null or p.seller_organization_id = p_supplier)
       and (v_q is null or position(v_q in lower(p.name_ar)) > 0 or position(v_q in lower(p.name_en)) > 0
            or position(v_q in lower(coalesce(p.brand, ''))) > 0 or position(v_q in lower(coalesce(p.external_ref, ''))) > 0
            or position(v_q in lower(o.name)) > 0)
  ),
  page as (select b.* from base b order by case when coalesce(p_saved_only, false) then b.saved_at else b.created_at end desc, b.id limit v_limit offset v_offset)
  select jsonb_build_object(
    'total', (select count(*) from base),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', s.id, 'organization_id', s.seller_organization_id, 'name_ar', s.name_ar, 'name_en', s.name_en,
               'brand', s.brand, 'code', s.external_ref, 'supplier_name', s.supplier_name,
               'supplier_verified', s.supplier_verified, 'supplier_slug', s.supplier_slug,
               'type_key', s.type_key, 'type_name_ar', s.type_name_ar, 'type_name_en', s.type_name_en,
               'category_key', s.category_key, 'category_name_ar', s.category_name_ar, 'category_name_en', s.category_name_en,
               'cover_key', s.cover_key) order by case when coalesce(p_saved_only, false) then s.saved_at else s.created_at end desc, s.id)
      from page s), '[]'::jsonb))
  into v_result;
  return v_result;
end;
$$;
revoke all on function public.b2b_catalog_page(uuid, text, text, uuid, integer, integer, boolean, uuid[]) from public, anon;
grant execute on function public.b2b_catalog_page(uuid, text, text, uuid, integer, integer, boolean, uuid[]) to authenticated;

create or replace function public.b2b_catalog_product_get(p_org_id uuid default null, p_product_id uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_aud text := app.viewer_product_audience(p_org_id);
  v_result jsonb;
begin
  if v_aud is null or not app.marketplace_product_b2b_visible_to_viewer(p_product_id, p_org_id) then
    return null;
  end if;
  select jsonb_build_object(
    'id', p.id, 'organization_id', p.seller_organization_id,
    'name_ar', p.name_ar, 'name_en', p.name_en, 'description_ar', p.description_ar, 'description_en', p.description_en,
    'brand', p.brand, 'code', p.external_ref,
    'supplier_name', o.name, 'supplier_verified', coalesce(o.is_verified, true), 'supplier_slug', o.slug,
    'type_key', t.key, 'type_name_ar', t.name_ar, 'type_name_en', t.name_en,
    'category_key', c.key, 'category_name_ar', c.name_ar, 'category_name_en', c.name_en,
    'attributes', coalesce((
      select jsonb_agg(jsonb_build_object('key', x.key, 'name_ar', x.name_ar, 'name_en', x.name_en, 'value', x.val) order by x.key)
      from (
        select d.key, d.name_ar, d.name_en,
               case when d.data_type = 'multi_option'
                    then jsonb_agg(o2.key order by o2.sort_order)
                    else (array_agg(app.marketplace_attribute_json(d.data_type, o2.key, av.value_number, av.value_boolean, av.value_text)))[1]
               end as val
          from public.marketplace_product_attribute_values av
          join public.marketplace_attribute_definitions d on d.id = av.attribute_id
          left join public.marketplace_attribute_options o2 on o2.id = av.option_id
         where av.product_id = p.id
         group by d.key, d.name_ar, d.name_en, d.data_type) x), '[]'::jsonb),
    'variants', coalesce((
      select jsonb_agg(jsonb_build_object('id', pv.id, 'sku', pv.sku, 'selling_unit', pv.selling_unit) order by pv.created_at, pv.sku)
        from public.marketplace_product_variants pv where pv.product_id = p.id and pv.status = 'active'), '[]'::jsonb))
    into v_result
    from public.marketplace_products p
    join public.marketplace_product_types t on t.id = p.product_type_id
    join public.marketplace_categories c on c.id = t.category_id
    join public.organizations o on o.id = p.seller_organization_id and o.deleted_at is null and o.status = 'active'::public.org_status
   where p.id = p_product_id;
  return v_result;
end;
$$;
revoke all on function public.b2b_catalog_product_get(uuid, uuid) from public, anon;
grant execute on function public.b2b_catalog_product_get(uuid, uuid) to authenticated;
