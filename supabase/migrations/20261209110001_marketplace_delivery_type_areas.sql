-- migration-policy: destructive-reviewed - only create-or-replace of existing functions with their SAME signatures through guarded text patches (each patch raises when the expected text is missing); no table, column, function or type is dropped
-- Delivery areas per product type: a showroom can deliver one KIND of product (wallpaper, tiles, ...) to fewer places than
-- the rest of its range.
--
-- Owner decisions (2026-12-09):
--   * The showroom keeps ONE price, duration and next-day option per place (marketplace_delivery_rates). A product type
--     only narrows WHERE it is delivered: "wallpaper to Cairo and Giza, tiles to Cairo only".
--   * A type with no setting of its own inherits the showroom's places, so nothing changes for existing showrooms.
--   * A mixed cart: the product type that is not delivered to the buyer's address blocks the delivery of that seller's
--     order (the cart and checkout say the showroom does not deliver to the address); pickup and other showrooms are not
--     affected. The buyer removes the blocked item or picks another address.
--   * Set on the existing Delivery areas screen of the showroom, as exceptions per product type.
--
--   1. marketplace_delivery_type_areas: the places a type is delivered to (rows exist = the type is narrowed).
--   2. app.marketplace_type_delivers: the one coverage rule; app.marketplace_delivery_terms_for_type: the delivery terms
--      with the status turned to not_available when the type is not delivered there.
--   3. marketplace_seller_delivery_type_areas_get / _save: the showroom reads and sets the exceptions.
--   4. The public product page and the catalog answer with the type-aware terms; the cart reports a showroom as not
--      delivering when one of its items is blocked; the checkout quote refuses such an address.

-- ---------------------------------------------------------------------------
-- 1. The exceptions
-- ---------------------------------------------------------------------------
create table public.marketplace_delivery_type_areas (
  id                     uuid        primary key default gen_random_uuid(),
  seller_organization_id uuid        not null references public.organizations (id) on delete cascade,
  product_type_id        uuid        not null references public.marketplace_product_types (id) on delete restrict,
  governorate_key        text        not null,
  -- null = the whole governorate; otherwise one area inside it
  area_key               text,
  created_at             timestamptz not null default now(),
  constraint ck_mp_delivery_type_areas_gov check (governorate_key ~ '^[a-z0-9][a-z0-9-]{0,63}$'),
  constraint ck_mp_delivery_type_areas_area check (area_key is null or area_key ~ '^[a-z0-9][a-z0-9-]{0,63}$')
);
comment on table public.marketplace_delivery_type_areas is
  'Places a showroom delivers one product type to. A type with rows here is delivered ONLY to these places (inside the places the showroom covers in marketplace_delivery_rates); a type without rows inherits the showroom places. No client write grant; written only by marketplace_seller_delivery_type_areas_save.';
create unique index ux_mp_delivery_type_areas_place
  on public.marketplace_delivery_type_areas (seller_organization_id, product_type_id, governorate_key, coalesce(area_key, ''));
create index ix_mp_delivery_type_areas_type on public.marketplace_delivery_type_areas (product_type_id);

alter table public.marketplace_delivery_type_areas enable row level security;
revoke all on public.marketplace_delivery_type_areas from public, anon, authenticated, service_role;
grant select on public.marketplace_delivery_type_areas to authenticated, service_role;
create policy mp_delivery_type_areas_select_owner on public.marketplace_delivery_type_areas
  for select to authenticated using (app.is_org_member(seller_organization_id));
create policy mp_delivery_type_areas_select_staff on public.marketplace_delivery_type_areas
  for select to authenticated using (app.is_admin_staff());

-- ---------------------------------------------------------------------------
-- 2. The coverage rule
-- ---------------------------------------------------------------------------
-- Does the showroom deliver this product type to the place? (The place itself must still be one the showroom covers: that
-- is app.marketplace_delivery_terms.) A whole-governorate row covers every area inside it.
create function app.marketplace_type_delivers(p_seller uuid, p_type uuid, p_gov text, p_area text)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.marketplace_delivery_type_areas a
                      where a.seller_organization_id = p_seller and a.product_type_id = p_type)
      or exists (select 1 from public.marketplace_delivery_type_areas a
                  where a.seller_organization_id = p_seller and a.product_type_id = p_type
                    and a.governorate_key = p_gov and (a.area_key is null or a.area_key = p_area));
$$;
revoke all on function app.marketplace_type_delivers(uuid, uuid, text, text) from public, anon, authenticated, service_role;

-- The delivery terms of the showroom for ONE product type in one place: the same answer, but not_available when the
-- showroom does not deliver that type there.
create function app.marketplace_delivery_terms_for_type(p_seller uuid, p_type uuid, p_gov text, p_area text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case
    when t ->> 'status' = 'available' and not app.marketplace_type_delivers(p_seller, p_type, p_gov, p_area)
      then (t - 'fee_egp' - 'next_day') || jsonb_build_object('status', 'not_available')
    else t end
  from (select app.marketplace_delivery_terms(p_seller, p_gov, p_area) as t) x;
$$;
revoke all on function app.marketplace_delivery_terms_for_type(uuid, uuid, text, text) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. The showroom's own exceptions
-- ---------------------------------------------------------------------------
create function public.marketplace_seller_delivery_type_areas_get(p_organization_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.marketplace_assert_seller_reader(p_organization_id);
  return jsonb_build_object('types', coalesce((
    select jsonb_agg(jsonb_build_object('product_type_key', t.key, 'places', x.places) order by t.key)
      from (select a.product_type_id,
                   jsonb_agg(jsonb_build_object('governorate_key', a.governorate_key, 'area_key', a.area_key)
                             order by a.governorate_key, (a.area_key is not null), a.area_key) as places
              from public.marketplace_delivery_type_areas a
             where a.seller_organization_id = p_organization_id
             group by a.product_type_id) x
      join public.marketplace_product_types t on t.id = x.product_type_id), '[]'::jsonb));
end;
$$;

-- Sets the places ONE product type is delivered to. A non-empty list narrows the type to those places (each must be inside
-- the places the showroom covers); null or an empty list clears the exception, so the type inherits the showroom places.
-- p_places: [ { "governorate_key", "area_key"?: null | key } ]
create function public.marketplace_seller_delivery_type_areas_save(p_organization_id uuid, p_type_key text, p_places jsonb)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_type uuid;
  e      jsonb;
  i      integer := 0;
  v_gov  text;
  v_area text;
  v_seen text[] := '{}';
  v_key  text;
begin
  perform app.marketplace_assert_seller_writer(p_organization_id);
  select t.id into v_type from public.marketplace_product_types t where t.key = p_type_key;
  if v_type is null then
    raise exception 'mp:product_type_invalid' using errcode = '22023';
  end if;
  if p_places is not null and jsonb_typeof(p_places) <> 'array' then
    raise exception 'mp:delivery_invalid' using errcode = '22023';
  end if;
  if p_places is not null and jsonb_array_length(p_places) > 2000 then
    raise exception 'mp:delivery_too_many' using errcode = '22023';
  end if;

  for e in select * from jsonb_array_elements(coalesce(p_places, '[]'::jsonb)) loop
    i := i + 1;
    if jsonb_typeof(e) <> 'object' then
      raise exception 'mp:delivery_invalid:%', i using errcode = '22023';
    end if;
    v_gov := nullif(btrim(lower(e ->> 'governorate_key')), '');
    v_area := nullif(btrim(lower(e ->> 'area_key')), '');
    if v_gov is null or not exists (select 1 from app.place_governorates g where g.key = v_gov) then
      raise exception 'mp:delivery_location_invalid:%', coalesce(v_gov, '') using errcode = '22023';
    end if;
    if v_area is not null and not exists (select 1 from app.place_cities c where c.governorate_key = v_gov and c.key = v_area) then
      raise exception 'mp:delivery_location_invalid:%/%', v_gov, v_area using errcode = '22023';
    end if;
    v_key := v_gov || '/' || coalesce(v_area, '');
    if v_key = any (v_seen) then
      raise exception 'mp:delivery_duplicate:%', v_key using errcode = '23505';
    end if;
    -- inside what the showroom covers: the whole governorate row, or (for one area) that governorate or that area
    if not exists (select 1 from public.marketplace_delivery_rates r
                    where r.seller_organization_id = p_organization_id and r.governorate_key = v_gov
                      and (r.area_key is null or (v_area is not null and r.area_key = v_area)))
       or (v_area is null and not exists (select 1 from public.marketplace_delivery_rates r
                    where r.seller_organization_id = p_organization_id and r.governorate_key = v_gov and r.area_key is null)) then
      raise exception 'mp:delivery_area_unknown:%', v_key using errcode = '22023';
    end if;
    v_seen := array_append(v_seen, v_key);
  end loop;

  delete from public.marketplace_delivery_type_areas
   where seller_organization_id = p_organization_id and product_type_id = v_type;
  insert into public.marketplace_delivery_type_areas (seller_organization_id, product_type_id, governorate_key, area_key)
  select p_organization_id, v_type, lower(btrim(x ->> 'governorate_key')), nullif(lower(btrim(x ->> 'area_key')), '')
    from jsonb_array_elements(coalesce(p_places, '[]'::jsonb)) x;
  return jsonb_build_object('saved', coalesce(jsonb_array_length(p_places), 0));
end;
$$;

revoke all on function public.marketplace_seller_delivery_type_areas_get(uuid) from public, anon, authenticated, service_role;
revoke all on function public.marketplace_seller_delivery_type_areas_save(uuid, text, jsonb) from public, anon, authenticated, service_role;
grant execute on function public.marketplace_seller_delivery_type_areas_get(uuid) to authenticated;
grant execute on function public.marketplace_seller_delivery_type_areas_save(uuid, text, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Where it takes effect (guarded text patches of the live definitions)
-- ---------------------------------------------------------------------------
create function pg_temp.patch_delivery_type_function_once(p_regproc text, p_old text, p_new text)
returns void language plpgsql as $$
declare v_def text := pg_get_functiondef(p_regproc::regprocedure); v_out text;
begin
  if (length(v_def) - length(replace(v_def, p_old, ''))) <> length(p_old) then
    raise exception 'patch of %: the expected text was not found exactly once', p_regproc;
  end if;
  v_out := replace(v_def, p_old, p_new);
  execute v_out;
end;
$$;

do $do$
begin
  -- the catalog: a product shows the delivery terms of ITS type
  perform pg_temp.patch_delivery_type_function_once(
    'public.marketplace_public_browse(text, text, text, text, integer, integer, numeric, numeric, jsonb, boolean, integer, text, text, text)',
    'app.marketplace_delivery_terms(p.seller_organization_id, pr.gov, pr.area) as terms',
    'app.marketplace_delivery_terms_for_type(p.seller_organization_id, p.product_type_id, pr.gov, pr.area) as terms');
  -- the product page
  perform pg_temp.patch_delivery_type_function_once(
    'public.marketplace_public_delivery(text, text, text, text)',
    'app.marketplace_delivery_terms(v_p.seller_organization_id, v_gov, v_area)',
    'app.marketplace_delivery_terms_for_type(v_p.seller_organization_id, v_p.product_type_id, v_gov, v_area)');
  -- the cart: a showroom does not deliver to the place when one of its items is blocked there
  perform pg_temp.patch_delivery_type_function_once(
    'public.marketplace_public_cart(jsonb, text, text)',
    'where dr.seller_organization_id = s.seller_id and dr.governorate_key = v_gov and dr.fee_egp is not null',
    'where dr.seller_organization_id = s.seller_id and dr.governorate_key = v_gov and dr.fee_egp is not null
                     and not exists (select 1 from resolved rr join public.marketplace_products rp on rp.id = rr.product_id
                                      where rr.seller_id = s.seller_id and rr.variant_id is not null
                                        and not app.marketplace_type_delivers(s.seller_id, rp.product_type_id, v_gov, v_area))');
  -- the checkout quote: the same refusal for the chosen address
  perform pg_temp.patch_delivery_type_function_once(
    'app.marketplace_checkout_quote(uuid, jsonb, text, uuid, text, text)',
    'if v_terms ->> ''status'' <> ''available'' or not coalesce((v_terms ->> ''configured'')::boolean, false) then',
    'if v_terms ->> ''status'' <> ''available'' or not coalesce((v_terms ->> ''configured'')::boolean, false)
         or exists (select 1 from jsonb_array_elements(v_rows) bx join public.marketplace_products bp on bp.id = (bx ->> ''product_id'')::uuid
                     where not app.marketplace_type_delivers(v_seller, bp.product_type_id, a.governorate_key, a.area_key)) then');
end;
$do$;
