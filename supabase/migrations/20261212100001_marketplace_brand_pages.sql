-- migration-policy: destructive-reviewed - the application calls marketplace_public_browse by argument name and the new p_brands argument defaults to null, so the already promoted build resolves to the new signature
-- Marketplace: brand pages, /market/<brand>[/<brand>...] (Noon style).
--
-- A brand is the free-text `brand` a seller typed on the product. Its address is its slug: lower case, every run of
-- characters other than a-z and 0-9 becomes one hyphen, hyphens at the ends are dropped. "Mark", "mark " and "MARK" are
-- one brand, `mark`. A brand with no a-z or 0-9 in it (Arabic only) has no slug: it is shown as text and cannot be filtered.
--
--   * app.marketplace_brand_slug(text)   the one definition of the slug (the application mirrors it in lib/marketplace/brand-slug.ts)
--   * marketplace_public_browse(...)     gains p_brands text[]: a product matches when its brand slug is any of them. The 14-argument
--                                        form is dropped (two overloads would make short calls ambiguous); the new argument defaults to null.
--   * marketplace_public_facets(...)     gains 'brands': [{key, name, count}] over the products in scope (the chosen type).
-- Nothing else changes: the same publication rules (open switch, public seller, listed product) apply.
create or replace function app.marketplace_brand_slug(p_brand text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(btrim(regexp_replace(lower(btrim(coalesce(p_brand, ''))), '[^a-z0-9]+', '-', 'g'), '-'), '');
$$;
revoke all on function app.marketplace_brand_slug(text) from public, anon, authenticated, service_role;

-- One browse function only. A second, shorter overload would make every call that leaves out the trailing arguments
-- ambiguous, so the 14-argument form is dropped; catalog_page and the application call the 15-argument form (the new
-- trailing argument has a default, so an old call is unchanged).
drop function public.marketplace_public_browse(text, text, text, text, integer, integer, numeric, numeric, jsonb, boolean, integer, text, text, text);

create or replace function public.marketplace_public_browse(
  p_category text default null, p_type text default null, p_query text default null,
  p_sort text default 'newest', p_limit integer default 24, p_offset integer default 0,
  p_price_min numeric default null, p_price_max numeric default null, p_attrs jsonb default null,
  p_free_shipping boolean default false, p_max_days integer default null,
  p_governorate text default null, p_area text default null, p_seller text default null, p_brands text[] default null)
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
      and (coalesce(cardinality(p_brands), 0) = 0 or app.marketplace_brand_slug(p.brand) = any (p_brands))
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
               'image_ids', case when (select media from params) then to_jsonb(app.marketplace_product_card_images(x.id)) else '[]'::jsonb end,
               'rating_avg', (select round(avg(r.rating)::numeric, 1) from public.marketplace_product_reviews r
                              where r.product_id = x.id and r.status = 'published'),
               'rating_count', (select count(*) from public.marketplace_product_reviews r
                                where r.product_id = x.id and r.status = 'published'))
             order by x.ord)
      from page x), '[]'::jsonb));
$$;

create or replace function public.marketplace_public_facets(p_type text default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with visible as (
    select p.id, t.id as type_id, t.key as type_key
    from public.marketplace_products p
    join public.marketplace_product_types t on t.id = p.product_type_id and t.is_active
    join public.marketplace_categories c on c.id = t.category_id and c.is_active
    where app.marketplace_is_open()
      and p.status = 'published'
      and app.marketplace_seller_is_public(p.seller_organization_id)
      and app.marketplace_product_is_listed(p.id)
  ),
  scoped as (
    select * from visible where coalesce(p_type, '') = '' or type_key = p_type
  ),
  vals as (
    select s.id as product_id, av.attribute_id, av.option_id
    from scoped s join public.marketplace_product_attribute_values av on av.product_id = s.id
    where av.option_id is not null
    union
    select s.id, vv.attribute_id, vv.option_id
    from scoped s
    join public.marketplace_product_variants v on v.product_id = s.id and v.status = 'active'
    join public.marketplace_variant_attribute_values vv on vv.variant_id = v.id
    where vv.option_id is not null
  ),
  filter_attrs as (
    select d.id, d.key, coalesce(ta.name_ar_override, d.name_ar) as name_ar, coalesce(ta.name_en_override, d.name_en) as name_en,
           ta.sort_order
    from public.marketplace_product_types t
    join public.marketplace_product_type_attributes ta on ta.product_type_id = t.id and ta.is_active and ta.is_filterable
    join public.marketplace_attribute_definitions d on d.id = ta.attribute_id and d.is_active
      and d.data_type in ('option', 'multi_option')
    where coalesce(p_type, '') <> '' and t.key = p_type and t.is_active
    union all
    select d.id, d.key, d.name_ar, d.name_en, 0
    from public.marketplace_attribute_definitions d
    where coalesce(p_type, '') = '' and d.key = 'color' and d.is_active
  )
  select jsonb_build_object(
    'open', app.marketplace_is_open(),
    'categories', coalesce((
      select jsonb_agg(jsonb_build_object(
               'key', c.key, 'name_ar', c.name_ar, 'name_en', c.name_en,
               'count', (select count(*) from visible vi join public.marketplace_product_types t2 on t2.id = vi.type_id where t2.category_id = c.id),
               'types', coalesce((select jsonb_agg(jsonb_build_object('key', t2.key, 'name_ar', t2.name_ar, 'name_en', t2.name_en,
                                                                     'count', (select count(*) from visible vi where vi.type_id = t2.id))
                                                  order by t2.sort_order)
                                  from public.marketplace_product_types t2 where t2.category_id = c.id and t2.is_active), '[]'::jsonb))
             order by c.sort_order)
      from public.marketplace_categories c
      where c.is_active and exists (select 1 from public.marketplace_product_types t where t.category_id = c.id and t.is_active)), '[]'::jsonb),
    'brands', coalesce((
      select jsonb_agg(jsonb_build_object('key', g.slug, 'name', g.name, 'count', g.cnt) order by lower(g.name), g.slug)
      from (select app.marketplace_brand_slug(p.brand) as slug, min(btrim(p.brand)) as name, count(*) as cnt
            from scoped s join public.marketplace_products p on p.id = s.id
            where app.marketplace_brand_slug(p.brand) is not null
            group by app.marketplace_brand_slug(p.brand)) g), '[]'::jsonb),
    'price', (select jsonb_build_object('min', min(v.price_egp), 'max', max(v.price_egp))
              from scoped s join public.marketplace_product_variants v on v.product_id = s.id and v.status = 'active'),
    'filters', coalesce((
      select jsonb_agg(jsonb_build_object(
               'key', fa.key, 'name_ar', fa.name_ar, 'name_en', fa.name_en,
               'options', (select jsonb_agg(jsonb_build_object('key', op.key, 'name_ar', op.name_ar, 'name_en', op.name_en,
                                                               'swatch_hex', op.swatch_hex, 'count', n.cnt)
                                            order by op.sort_order, op.key)
                           from (select vals.option_id, count(distinct vals.product_id) as cnt from vals
                                 where vals.attribute_id = fa.id group by vals.option_id) n
                           join public.marketplace_attribute_options op on op.id = n.option_id and op.is_active))
             order by fa.sort_order, fa.key)
      from filter_attrs fa
      where exists (select 1 from vals where vals.attribute_id = fa.id)), '[]'::jsonb));
$$;

revoke all on function
  public.marketplace_public_browse(text, text, text, text, integer, integer, numeric, numeric, jsonb, boolean, integer, text, text, text, text[]),
  public.marketplace_public_facets(text)
  from public, anon, authenticated, service_role;
grant execute on function
  public.marketplace_public_browse(text, text, text, text, integer, integer, numeric, numeric, jsonb, boolean, integer, text, text, text, text[]),
  public.marketplace_public_facets(text)
  to anon, authenticated;
