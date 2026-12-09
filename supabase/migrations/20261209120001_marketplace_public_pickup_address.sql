-- migration-policy: destructive-reviewed - one create-or-replace of public.marketplace_public_delivery with its SAME signature and grants; the answer only gains the key pickup_address. No table, column, constraint, type or row changes.
-- The product page shows where to collect from.
--
-- Owner decision (2026-12-08): the showroom's street address is shown to ANY visitor of a product page, not only to a
-- buyer who has ordered. It is published only when the showroom offers pickup, and only for a publicly visible product.
-- No phone or other contact is published. The product page reads the terms of the product type (20261209110001); the cards and cart read app.marketplace_delivery_terms, which is
-- unchanged and carries no address.

create or replace function public.marketplace_public_delivery(
  p_slug text, p_governorate text default null, p_area text default null, p_sku text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_p     public.marketplace_products;
  v_gov   text := nullif(btrim(lower(p_governorate)), '');
  v_area  text := nullif(btrim(lower(p_area)), '');
  v_price numeric;
  v_terms jsonb;
  v_flag  boolean;
  v_free  boolean;
  v_address text;
begin
  if p_slug is null or p_slug !~ '^[a-z0-9-]{1,120}$' or not app.marketplace_is_open() then
    return null;
  end if;
  select p.* into v_p
  from public.marketplace_products p
  join public.marketplace_product_types tt on tt.id = p.product_type_id and tt.is_active
  join public.marketplace_categories cc on cc.id = tt.category_id and cc.is_active
  where p.slug = p_slug and p.status = 'published'
    and app.marketplace_seller_is_public(p.seller_organization_id)
    and app.marketplace_product_is_listed(p.id);
  if not found then
    return null;
  end if;
  select v.price_egp into v_price
  from public.marketplace_product_variants v
  where v.product_id = v_p.id and v.status = 'active' and (p_sku is null or v.sku = p_sku)
  order by v.price_egp limit 1;
  v_terms := app.marketplace_delivery_terms_for_type(v_p.seller_organization_id, v_p.product_type_id, v_gov, v_area);
  if (v_terms ->> 'pickup_available')::boolean then
    v_address := coalesce(
      -- the branch behind a pickup location (the main location first)
      (select coalesce(nullif(btrim(b.address_ar), ''), nullif(btrim(b.address_en), ''))
         from public.marketplace_stock_locations sl
         join public.branches b on b.id = sl.branch_id and b.is_active and b.deleted_at is null
        where sl.organization_id = v_p.seller_organization_id and sl.is_active and sl.supports_pickup
        order by (sl.key = 'main') desc, sl.created_at limit 1),
      -- otherwise the showroom's oldest active branch that has an address (the invoice's rule)
      (select coalesce(nullif(btrim(b.address_ar), ''), nullif(btrim(b.address_en), ''))
         from public.branches b
        where b.organization_id = v_p.seller_organization_id and b.is_active and b.deleted_at is null
          and coalesce(nullif(btrim(b.address_ar), ''), nullif(btrim(b.address_en), '')) is not null
        order by b.created_at, b.id limit 1));
  end if;
  v_flag := app.marketplace_product_ships_free(v_p.id);
  v_free := app.marketplace_free_shipping(v_p.id, v_terms, v_price);
  return v_terms || jsonb_build_object(
    'free_shipping', v_free,
    'free_reason', case when not v_free then null
                        when v_flag then 'product'
                        when coalesce((v_terms ->> 'fee_egp')::numeric = 0, false) or coalesce((v_terms ->> 'fee_max_egp')::numeric = 0, false) then 'free_delivery'
                        else 'threshold' end,
    'product_free', v_flag,
    'pickup_address', v_address);
end;
$$;
