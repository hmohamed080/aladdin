-- migration-policy: destructive-reviewed - adds one column to marketplace_products, fills it for every existing row in the same transaction and only then sets it NOT NULL (an insert trigger fills it for every later row, so the still-promoted application, which never names the column, keeps working); nothing is dropped or renamed.
-- Marketplace product link: a short public code per product (owner request 2026-12-07/08).
--
-- A product gets an automatic, unique, never-changing code ("AL-7K3Q9") the moment it is created. The product link a seller
-- copies is  https://<site>/market/products/<product type>/<code>  (when the catalogue grows a deeper tree, its keys sit
-- between "products" and the code; the code alone identifies the product, the path in front of it is only for people).
-- The older link /market/products/<slug> keeps working.
--
--   * public.marketplace_products.public_code: backfilled for every existing product, then NOT NULL, unique, fixed shape,
--     immutable. Letters and digits without the look-alikes (no 0 O 1 I): 32 symbols, five places.
--   * marketplace_seller_product_link(product): the code and the type path, for the seller's managers.
--   * marketplace_public_product_by_code(code): slug and path of a published product of a public seller (service role
--     only; the page reads it with the backend credential and then renders the normal product page).

-- ---------------------------------------------------------------------------
-- 1. The code
-- ---------------------------------------------------------------------------
create function app.marketplace_new_product_code()
returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  v_alphabet constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  v_code text;
begin
  loop
    v_code := 'AL-' || (select string_agg(substr(v_alphabet, 1 + floor(random() * 32)::int, 1), '')
                          from generate_series(1, 5));
    exit when not exists (select 1 from public.marketplace_products where public_code = v_code);
  end loop;
  return v_code;
end;
$$;
revoke all on function app.marketplace_new_product_code() from public, anon, authenticated, service_role;

alter table public.marketplace_products add column public_code text;

do $$
declare r record;
begin
  for r in select id from public.marketplace_products where public_code is null loop
    update public.marketplace_products set public_code = app.marketplace_new_product_code() where id = r.id;
  end loop;
end $$;

alter table public.marketplace_products
  alter column public_code set not null,
  alter column public_code set default app.marketplace_new_product_code(),
  add constraint ck_marketplace_products_public_code check (public_code ~ '^AL-[2-9A-HJ-NP-Z]{5}$');
create unique index ux_marketplace_products_public_code on public.marketplace_products (public_code);
comment on column public.marketplace_products.public_code is
  'Automatic, unique, immutable public code of the product (AL-XXXXX); the last part of the product link.';

create function app.marketplace_product_code_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    -- a code is always generated here; a value supplied by the caller is ignored
    new.public_code := app.marketplace_new_product_code();
  elsif new.public_code is distinct from old.public_code then
    raise exception 'the public code of a product never changes' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function app.marketplace_product_code_guard() from public, anon, authenticated, service_role;

create trigger trg_marketplace_products_public_code
  before insert or update of public_code on public.marketplace_products
  for each row execute function app.marketplace_product_code_guard();

-- ---------------------------------------------------------------------------
-- 2. The seller reads the link parts
-- ---------------------------------------------------------------------------
create function public.marketplace_seller_product_link(p_product_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org  uuid;
  v_code text;
  v_type text;
begin
  select p.seller_organization_id, p.public_code, t.key
    into v_org, v_code, v_type
    from public.marketplace_products p
    join public.marketplace_product_types t on t.id = p.product_type_id
   where p.id = p_product_id;
  if v_org is null or not app.marketplace_can_manage_catalog(v_org) then
    raise exception 'mp:not_found' using errcode = '42501';
  end if;
  return jsonb_build_object('code', v_code, 'path', jsonb_build_array(v_type));
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. What the public link resolves to
-- ---------------------------------------------------------------------------
create function public.marketplace_public_product_by_code(p_code text)
returns table (slug text, path text[])
language sql
stable
security definer
set search_path = ''
as $$
  select p.slug, array[t.key]
  from public.marketplace_products p
  join public.marketplace_product_types t on t.id = p.product_type_id and t.is_active
  join public.marketplace_categories c on c.id = t.category_id and c.is_active
  where p.public_code = upper(p_code)
    and p.status = 'published'
    and app.marketplace_seller_is_public(p.seller_organization_id);
$$;

revoke all on function public.marketplace_seller_product_link(uuid), public.marketplace_public_product_by_code(text)
  from public, anon, authenticated, service_role;
grant execute on function public.marketplace_seller_product_link(uuid) to authenticated;
grant execute on function public.marketplace_public_product_by_code(text) to service_role;
