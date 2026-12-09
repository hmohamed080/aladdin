-- Product warranty (docs/decisions/ADR-0039-product-page-pickup-address-and-warranty.md). Additive only.
--
-- A showroom may state a product's warranty: a number of months, or 0 for "no warranty". No row = the showroom has said
-- nothing, and the product page says nothing (silence is never shown as "no warranty").

create table public.marketplace_product_warranties (
  product_id uuid        primary key references public.marketplace_products (id) on delete cascade,
  months     smallint    not null,
  updated_by uuid,
  updated_at timestamptz not null default now(),
  constraint ck_marketplace_product_warranty_months check (months between 0 and 120)
);
alter table public.marketplace_product_warranties enable row level security;
revoke all on public.marketplace_product_warranties from anon, authenticated;
comment on table public.marketplace_product_warranties is
  'The warranty a showroom states for a product, in months (0 = no warranty; no row = not stated). RLS on, no policy and no grant: access only through the SECURITY DEFINER functions.';

-- null months removes the statement.
create or replace function public.marketplace_seller_warranty_set(p_product_id uuid, p_months integer)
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
  if p_months is null then
    delete from public.marketplace_product_warranties where product_id = p_product_id;
  elsif p_months between 0 and 120 then
    insert into public.marketplace_product_warranties (product_id, months, updated_by)
    values (p_product_id, p_months, (select auth.uid()))
    on conflict (product_id) do update set months = excluded.months, updated_by = excluded.updated_by, updated_at = now();
  else
    raise exception 'mp:warranty_invalid' using errcode = '22023';
  end if;
  return jsonb_build_object('product_id', p_product_id, 'months', p_months);
end;
$$;

create or replace function public.marketplace_seller_warranty_get(p_product_id uuid)
returns integer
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
  return (select months from public.marketplace_product_warranties where product_id = p_product_id);
end;
$$;

-- What the public shop shows: only for a publicly listed product.
create or replace function public.marketplace_public_warranty(p_slug text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select w.months::integer
  from public.marketplace_product_warranties w
  join public.marketplace_products p on p.id = w.product_id
  join public.marketplace_product_types t on t.id = p.product_type_id and t.is_active
  join public.marketplace_categories c on c.id = t.category_id and c.is_active
  where p.slug = p_slug
    and app.marketplace_is_open()
    and p.status = 'published'
    and app.marketplace_seller_is_public(p.seller_organization_id)
    and app.marketplace_product_is_listed(p.id);
$$;

revoke all on function
  public.marketplace_seller_warranty_set(uuid, integer),
  public.marketplace_seller_warranty_get(uuid),
  public.marketplace_public_warranty(text)
  from public, anon, authenticated, service_role;
grant execute on function
  public.marketplace_seller_warranty_set(uuid, integer),
  public.marketplace_seller_warranty_get(uuid)
  to authenticated;
grant execute on function public.marketplace_public_warranty(text) to anon, authenticated;
