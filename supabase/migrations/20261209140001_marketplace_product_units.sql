-- Units of measurement fields (docs/decisions/ADR-0040-product-measurement-units.md). Additive only.
--
-- Measurements stay stored in the canonical unit of their kind (mm, g, ml). This records, per product, the unit the
-- showroom typed each field in, so the product page can show the same one. No row = the page's own default.

create table public.marketplace_product_units (
  product_id uuid        primary key references public.marketplace_products (id) on delete cascade,
  units      jsonb       not null,
  updated_by uuid,
  updated_at timestamptz not null default now(),
  constraint ck_marketplace_product_units_object check (jsonb_typeof(units) = 'object')
);
alter table public.marketplace_product_units enable row level security;
revoke all on public.marketplace_product_units from anon, authenticated;
comment on table public.marketplace_product_units is
  'The unit a showroom chose for each measurement field of a product, as {attribute key: unit code}. RLS on, no policy and no grant: access only through the SECURITY DEFINER functions.';

-- An empty object removes the choice.
create or replace function public.marketplace_seller_units_set(p_product_id uuid, p_units jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  select seller_organization_id into v_org from public.marketplace_products where id = p_product_id;
  if v_org is null then
    raise exception 'mp:not_found' using errcode = '42501';
  end if;
  perform app.marketplace_assert_seller_writer(v_org);
  if p_units is null or jsonb_typeof(p_units) <> 'object' then
    raise exception 'mp:unit_invalid' using errcode = '22023';
  end if;
  -- every key is a measurement field, and its unit is one of that field's kind
  if exists (
    select 1
    from jsonb_each_text(p_units) u
    left join public.marketplace_attribute_definitions d on d.key = u.key and d.data_type = 'measurement'
    where d.id is null or not coalesce(u.value = any (case d.unit_kind
        when 'length' then array['cm', 'm', 'in', 'ft']
        when 'weight' then array['kg', 'lb', 'l']
        else array['ml', 'l', 'gal'] end), false)
  ) then
    raise exception 'mp:unit_invalid' using errcode = '22023';
  end if;
  if p_units = '{}'::jsonb then
    delete from public.marketplace_product_units where product_id = p_product_id;
  else
    insert into public.marketplace_product_units (product_id, units, updated_by)
    values (p_product_id, p_units, (select auth.uid()))
    on conflict (product_id) do update set units = excluded.units, updated_by = excluded.updated_by, updated_at = now();
  end if;
  return jsonb_build_object('product_id', p_product_id, 'units', p_units);
end;
$$;

create or replace function public.marketplace_seller_units_get(p_product_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  select seller_organization_id into v_org from public.marketplace_products where id = p_product_id;
  if v_org is null or not app.marketplace_can_manage_catalog(v_org) then
    raise exception 'mp:not_found' using errcode = '42501';
  end if;
  return coalesce((select units from public.marketplace_product_units where product_id = p_product_id), '{}'::jsonb);
end;
$$;

-- What the public shop reads: only for a publicly listed product.
create or replace function public.marketplace_public_units(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select u.units
  from public.marketplace_product_units u
  join public.marketplace_products p on p.id = u.product_id
  join public.marketplace_product_types t on t.id = p.product_type_id and t.is_active
  join public.marketplace_categories c on c.id = t.category_id and c.is_active
  where p.slug = p_slug
    and app.marketplace_is_open()
    and p.status = 'published'
    and app.marketplace_seller_is_public(p.seller_organization_id)
    and app.marketplace_product_is_listed(p.id);
$$;

revoke all on function
  public.marketplace_seller_units_set(uuid, jsonb),
  public.marketplace_seller_units_get(uuid),
  public.marketplace_public_units(text)
  from public, anon, authenticated, service_role;
grant execute on function
  public.marketplace_seller_units_set(uuid, jsonb),
  public.marketplace_seller_units_get(uuid)
  to authenticated;
grant execute on function public.marketplace_public_units(text) to anon, authenticated;
