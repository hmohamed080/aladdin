-- Product ratings and reviews (owner decisions 2026-12-09): only a buyer whose order of the product was DELIVERED can rate it
-- (1-5 stars, optional title and comment, one review per buyer and product, editable); a review is published at once and an
-- admin can hide it afterwards. Additive: a new table with no client write grant, four RPCs, and `marketplace_public_browse`
-- (same signature, grants and old keys) gains `rating_avg` / `rating_count` on every card (null / 0 when nothing is published).
--
--   marketplace_public_reviews(slug, limit, offset)  anon + authenticated  summary (average, count, 1-5 distribution) and a page of
--                                                    published reviews of a product that is public right now
--   marketplace_review_pending(order_id)             authenticated          delivered products of the caller's own orders not yet reviewed
--   marketplace_review_submit(slug, rating, title, body)  authenticated     creates or updates the caller's review (delivered buyers only)
--   admin_marketplace_review_set_hidden(id, hidden, reason)  authenticated  hide / show (permission marketplace_media.moderate)

create table public.marketplace_product_reviews (
  id             uuid        primary key default gen_random_uuid(),
  product_id     uuid        not null references public.marketplace_products(id) on delete cascade,
  order_id       uuid        not null references public.marketplace_orders(id) on delete restrict,
  buyer_user_id  uuid        not null references public.users(id) on delete restrict,
  rating         smallint    not null,
  title          text,
  body           text,
  status         text        not null default 'published',
  hidden_reason  text,
  hidden_by      uuid        references public.users(id) on delete set null,
  hidden_at      timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint ck_mp_reviews_rating check (rating between 1 and 5),
  constraint ck_mp_reviews_title check (title is null or char_length(title) <= 120),
  constraint ck_mp_reviews_body check (body is null or char_length(body) <= 2000),
  constraint ck_mp_reviews_status check (status in ('published', 'hidden')),
  constraint uq_mp_reviews_buyer_product unique (buyer_user_id, product_id)
);
comment on table public.marketplace_product_reviews is 'One star rating (+ optional text) per delivered buyer and product. No client write grant: every write is a SECURITY DEFINER RPC.';
create index ix_mp_reviews_product on public.marketplace_product_reviews (product_id, status, created_at desc);

alter table public.marketplace_product_reviews enable row level security;
revoke all on public.marketplace_product_reviews from public, anon, authenticated, service_role;
grant select on public.marketplace_product_reviews to authenticated;
create policy mp_reviews_select_owner on public.marketplace_product_reviews
  for select to authenticated using (buyer_user_id = (select auth.uid()));

-- A product the public can see right now (the same gates as the browse read).
create or replace function app.marketplace_product_is_public(p_product_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select app.marketplace_is_open()
    and exists (select 1 from public.marketplace_products p
                where p.id = p_product_id and p.status = 'published'
                  and app.marketplace_seller_is_public(p.seller_organization_id)
                  and app.marketplace_product_is_listed(p.id));
$$;
revoke execute on function app.marketplace_product_is_public(uuid) from public, anon, authenticated, service_role;

create or replace function public.marketplace_public_reviews(p_slug text, p_limit integer default 10, p_offset integer default 0)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with prod as (
    select p.id from public.marketplace_products p
    where p.slug = p_slug and app.marketplace_product_is_public(p.id)
  ),
  pub as (
    select r.* from public.marketplace_product_reviews r join prod on prod.id = r.product_id where r.status = 'published'
  )
  select case when not exists (select 1 from prod) then null else jsonb_build_object(
    'average', (select round(avg(rating)::numeric, 1) from pub),
    'count', (select count(*) from pub),
    'distribution', jsonb_build_object(
      '1', (select count(*) from pub where rating = 1), '2', (select count(*) from pub where rating = 2),
      '3', (select count(*) from pub where rating = 3), '4', (select count(*) from pub where rating = 4),
      '5', (select count(*) from pub where rating = 5)),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', x.id, 'rating', x.rating, 'title', x.title, 'body', x.body, 'created_at', x.created_at,
               'buyer', coalesce(nullif(split_part(btrim(o.buyer_name), ' ', 1), ''), '-'), 'verified', true)
             order by x.created_at desc, x.id)
      from (select * from pub order by created_at desc, id
            limit least(greatest(coalesce(p_limit, 10), 1), 50) offset greatest(coalesce(p_offset, 0), 0)) x
      join public.marketplace_orders o on o.id = x.order_id), '[]'::jsonb)) end;
$$;
revoke all on function public.marketplace_public_reviews(text, integer, integer) from public, anon, authenticated, service_role;
grant execute on function public.marketplace_public_reviews(text, integer, integer) to anon, authenticated;
comment on function public.marketplace_public_reviews(text, integer, integer) is
  'Published reviews of a product that is public now: average, count, 1-5 distribution and one page (newest first). Null when the product is not public. The reviewer is shown by first name only.';

create or replace function public.marketplace_review_pending(p_order_id uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'authentication required' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'order_id', q.order_id, 'order_number', q.order_number, 'slug', q.slug,
             'name_ar', q.name_ar, 'name_en', q.name_en, 'image_id', q.image_id) order by q.delivered_at desc, q.slug)
    from (
      select distinct on (p.id) o.id as order_id, o.order_number, o.delivered_at, p.id as product_id, p.slug, p.name_ar, p.name_en,
             app.marketplace_product_cover_image(p.id) as image_id
      from public.marketplace_orders o
      join public.marketplace_order_items i on i.order_id = o.id
      join public.marketplace_products p on p.id = i.product_id
      where o.buyer_user_id = v_uid and o.status = 'delivered'
        and (p_order_id is null or o.id = p_order_id)
        and not exists (select 1 from public.marketplace_product_reviews r where r.buyer_user_id = v_uid and r.product_id = p.id)
      order by p.id, o.delivered_at desc nulls last
      limit 20) q), '[]'::jsonb);
end;
$$;
revoke all on function public.marketplace_review_pending(uuid) from public, anon, authenticated, service_role;
grant execute on function public.marketplace_review_pending(uuid) to authenticated;
comment on function public.marketplace_review_pending(uuid) is
  'Products of the caller''s own DELIVERED orders that the caller has not reviewed yet (all, or those of one order). Skipping is client-side: nothing is stored until a review is submitted.';

create or replace function public.marketplace_review_submit(p_slug text, p_rating integer, p_title text default null, p_body text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_product uuid;
  v_order uuid;
  v_title text := nullif(btrim(coalesce(p_title, '')), '');
  v_body text := nullif(btrim(coalesce(p_body, '')), '');
  v_id uuid;
  v_status text;
begin
  if v_uid is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'mp:rating_invalid' using errcode = '22023'; end if;
  if v_title is not null and char_length(v_title) > 120 then raise exception 'mp:review_title_too_long' using errcode = '22023'; end if;
  if v_body is not null and char_length(v_body) > 2000 then raise exception 'mp:review_body_too_long' using errcode = '22023'; end if;
  select p.id into v_product from public.marketplace_products p where p.slug = p_slug;
  if v_product is null then raise exception 'mp:product_not_found' using errcode = 'P0002'; end if;
  select o.id into v_order
  from public.marketplace_orders o join public.marketplace_order_items i on i.order_id = o.id
  where o.buyer_user_id = v_uid and o.status = 'delivered' and i.product_id = v_product
  order by o.delivered_at desc nulls last limit 1;
  if v_order is null then raise exception 'mp:review_not_allowed' using errcode = '42501'; end if;
  insert into public.marketplace_product_reviews (product_id, order_id, buyer_user_id, rating, title, body)
  values (v_product, v_order, v_uid, p_rating, v_title, v_body)
  on conflict (buyer_user_id, product_id) do update
    set rating = excluded.rating, title = excluded.title, body = excluded.body, updated_at = now()
  returning id, status into v_id, v_status;
  return jsonb_build_object('id', v_id, 'status', v_status);
end;
$$;
revoke all on function public.marketplace_review_submit(text, integer, text, text) from public, anon, authenticated, service_role;
grant execute on function public.marketplace_review_submit(text, integer, text, text) to authenticated;
comment on function public.marketplace_review_submit(text, integer, text, text) is
  'Creates or updates the caller''s review of a product they received (a delivered order). Published at once; an admin can hide it.';

create or replace function public.admin_marketplace_review_set_hidden(p_review_id uuid, p_hidden boolean, p_reason text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_status text := case when p_hidden then 'hidden' else 'published' end;
begin
  v_uid := app.marketplace_assert_admin_permission('marketplace_media.moderate');
  update public.marketplace_product_reviews
     set status = v_status, updated_at = now(),
         hidden_reason = case when p_hidden then nullif(btrim(coalesce(p_reason, '')), '') end,
         hidden_by = case when p_hidden then v_uid end, hidden_at = case when p_hidden then now() end
   where id = p_review_id;
  if not found then raise exception 'mp:review_not_found' using errcode = 'P0002'; end if;
  return jsonb_build_object('id', p_review_id, 'status', v_status);
end;
$$;
revoke all on function public.admin_marketplace_review_set_hidden(uuid, boolean, text) from public, anon, authenticated, service_role;
grant execute on function public.admin_marketplace_review_set_hidden(uuid, boolean, text) to authenticated;
comment on function public.admin_marketplace_review_set_hidden(uuid, boolean, text) is
  'Hides or shows a review (admin permission marketplace_media.moderate). The reason is kept with the review.';

-- The browse read, same as before plus rating_avg / rating_count on each card.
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
               'image_ids', case when (select media from params) then to_jsonb(app.marketplace_product_card_images(x.id)) else '[]'::jsonb end,
               'rating_avg', (select round(avg(r.rating)::numeric, 1) from public.marketplace_product_reviews r
                              where r.product_id = x.id and r.status = 'published'),
               'rating_count', (select count(*) from public.marketplace_product_reviews r
                                where r.product_id = x.id and r.status = 'published'))
             order by x.ord)
      from page x), '[]'::jsonb));
$$;
