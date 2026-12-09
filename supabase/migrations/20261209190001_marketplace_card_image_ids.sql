-- Market cards can flip through a product's photos (the card shows the cover and, on hover, the next photos).
-- Additive: `marketplace_public_browse` keeps its signature, grants and every old result key; each card gains
-- `image_ids`, the ids of up to 5 photos with the cover FIRST (so `image_id` stays image_ids[0]). The ids are the same kind
-- of id the media route already serves for the cover, under the same gates (verified + confirmed image, active variant,
-- published product); nothing new becomes readable. Without media verification the list is empty, like `image_id` is null.

create or replace function app.marketplace_product_card_images(p_product_id uuid)
returns uuid[]
language sql
stable
set search_path = ''
as $$
  select coalesce(array_agg(s.id order by s.rn), '{}'::uuid[])
  from (
    select i.id,
           row_number() over (order by (i.variant_id is not null), (not i.is_primary), i.sort_order, i.created_at) as rn
    from public.marketplace_product_images i
    left join public.marketplace_product_variants v on v.id = i.variant_id
    where i.product_id = p_product_id and i.status = 'verified' and i.upload_state = 'confirmed'
      and (i.variant_id is null or v.status = 'active')
  ) s
  where s.rn <= 5;
$$;
revoke execute on function app.marketplace_product_card_images(uuid) from public, anon, authenticated, service_role;

create or replace function public.marketplace_public_browse(
  p_category text default null, p_type text default null, p_query text default null,
  p_sort text default 'newest', p_limit integer default 24, p_offset integer default 0,
  p_price_min numeric default null, p_price_max numeric default null, p_attrs jsonb default null,
  p_free_shipping boolean default false, p_max_days integer default null,
  p_governorate text default null, p_area text default null, p_seller text default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with params as (
    select least(greatest(coalesce(p_limit, 24), 1), 60) as lim,
           greatest(coalesce(p_offset, 0), 0) as off,
           nullif(lower(btrim(coalesce(p_query, ''))), '') as q,
           app.marketplace_media_verification_ready() as media,
           app.marketplace_is_open() as is_open,
           case when jsonb_typeof(p_attrs) = 'object' then p_attrs else '{}'::jsonb end as attrs,
           nullif(lower(btrim(p_governorate)), '') as gov,
           nullif(lower(btrim(p_area)), '') as area,
           nullif(lower(btrim(p_seller)), '') as seller
  ),
  base as (
    select p.id, p.slug, p.name_ar, p.name_en, p.brand, p.published_at,
           t.key as type_key, t.name_ar as type_name_ar, t.name_en as type_name_en,
           c.key as category_key, c.name_ar as category_name_ar, c.name_en as category_name_en,
           o.name as seller_name, o.slug as seller_slug, (o.business_verified_at is not null) as official,
           (select min(v.price_egp) from public.marketplace_product_variants v where v.product_id = p.id and v.status = 'active') as from_price,
           d.terms
    from public.marketplace_products p
    join public.marketplace_product_types t on t.id = p.product_type_id and t.is_active
    join public.marketplace_categories c on c.id = t.category_id and c.is_active
    join public.organizations o on o.id = p.seller_organization_id
    cross join params pr
    cross join lateral (select app.marketplace_delivery_terms(p.seller_organization_id, pr.gov, pr.area) as terms) d
    where pr.is_open
      and p.status = 'published'
      and app.marketplace_seller_is_public(p.seller_organization_id)
      and app.marketplace_product_is_listed(p.id)
      and (pr.seller is null or o.slug = pr.seller)
      and (coalesce(p_category, '') = '' or c.key = p_category)
      and (coalesce(p_type, '') = '' or t.key = p_type)
      and (pr.q is null
           or position(pr.q in lower(p.name_en)) > 0 or position(pr.q in lower(p.name_ar)) > 0
           or position(pr.q in lower(coalesce(p.brand, ''))) > 0
           or exists (select 1 from public.marketplace_product_variants v
                      where v.product_id = p.id and v.status = 'active' and position(pr.q in lower(v.sku)) > 0))
      and (p_price_min is null and p_price_max is null
           or exists (select 1 from public.marketplace_product_variants v
                      where v.product_id = p.id and v.status = 'active'
                        and (p_price_min is null or v.price_egp >= p_price_min)
                        and (p_price_max is null or v.price_egp <= p_price_max)))
      and not exists (
        select 1 from jsonb_each(pr.attrs) f
        where jsonb_typeof(f.value) = 'array' and jsonb_array_length(f.value) > 0
          and not exists (
            select 1 from public.marketplace_product_attribute_values av
            join public.marketplace_attribute_definitions d2 on d2.id = av.attribute_id and d2.key = f.key
            join public.marketplace_attribute_options op on op.id = av.option_id
            where av.product_id = p.id and f.value ? op.key)
          and not exists (
            select 1 from public.marketplace_product_variants v
            join public.marketplace_variant_attribute_values vv on vv.variant_id = v.id
            join public.marketplace_attribute_definitions d2 on d2.id = vv.attribute_id and d2.key = f.key
            join public.marketplace_attribute_options op on op.id = vv.option_id
            where v.product_id = p.id and v.status = 'active' and f.value ? op.key))
  ),
  scored as (
    select b.*, app.marketplace_free_shipping(b.id, b.terms, b.from_price) as free
    from base b
  ),
  filtered as (
    select s.* from scored s
    where (not coalesce(p_free_shipping, false) or s.free)
      and (p_max_days is null or ((s.terms ->> 'min_days') is not null and (s.terms ->> 'min_days')::integer <= p_max_days))
  ),
  page as (
    select b.*,
           row_number() over (order by
             case when p_sort = 'price_asc' then b.from_price end asc nulls last,
             case when p_sort = 'price_desc' then b.from_price end desc nulls last,
             b.published_at desc, b.slug) as ord
    from filtered b
    order by ord
    limit (select lim from params) offset (select off from params)
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'limit', (select lim from params), 'offset', (select off from params),
    'open', (select is_open from params),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
               'slug', x.slug, 'name_ar', x.name_ar, 'name_en', x.name_en, 'brand', x.brand,
               'product_type_key', x.type_key, 'product_type_name_ar', x.type_name_ar, 'product_type_name_en', x.type_name_en,
               'category_key', x.category_key, 'category_name_ar', x.category_name_ar, 'category_name_en', x.category_name_en,
               'seller_name', x.seller_name, 'seller_slug', x.seller_slug, 'seller_official', x.official,
               'from_price_egp', x.from_price,
               'in_stock', true,
               'stock_left', app.marketplace_public_stock_left(x.id),
               'variant_count', (select count(*) from public.marketplace_product_variants v where v.product_id = x.id and v.status = 'active'),
               'cart_sku', (select min(v.sku) from public.marketplace_product_variants v
                            where v.product_id = x.id and v.status = 'active' having count(*) = 1),
               'colors', coalesce((select jsonb_agg(distinct op.swatch_hex)
                                   from public.marketplace_product_variants v
                                   join public.marketplace_variant_attribute_values vv on vv.variant_id = v.id
                                   join public.marketplace_attribute_definitions d on d.id = vv.attribute_id and d.key = 'color'
                                   join public.marketplace_attribute_options op on op.id = vv.option_id
                                   where v.product_id = x.id and v.status = 'active' and op.swatch_hex is not null), '[]'::jsonb),
               'published_at', x.published_at,
               'free_shipping', x.free,
               'delivery', jsonb_build_object(
                 'status', x.terms ->> 'status', 'configured', (x.terms ->> 'configured')::boolean,
                 'min_days', (x.terms ->> 'min_days')::integer, 'max_days', (x.terms ->> 'max_days')::integer,
                 'fee_egp', (x.terms ->> 'fee_egp')::numeric, 'pickup_available', (x.terms ->> 'pickup_available')::boolean),
               'image_id', case when (select media from params) then app.marketplace_product_cover_image(x.id) end,
               'image_ids', case when (select media from params) then to_jsonb(app.marketplace_product_card_images(x.id)) else '[]'::jsonb end)
             order by x.ord)
      from page x), '[]'::jsonb));
$$;
