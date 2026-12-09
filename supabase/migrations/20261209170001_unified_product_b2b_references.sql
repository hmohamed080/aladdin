-- Unified product, step 2: the B2B side reads the unified product (docs/decisions/ADR-0042-unified-product-catalog.md). Additive.
--
--   * b2b_catalog_products: the products B2B buyers see (approved, visible, not archived, seller organization live).
--   * rfq_items.marketplace_product_id + add_rfq_item: a request for quotation can name a unified product (the legacy
--     product_id stays for the independent publishers' products that are not folded in yet).
--   * marketplace_saved_products + save/unsave/list: the shortlist for unified products.
-- No price appears on any of this: B2B pages show products and the quantity a buyer asks for, never a price.

-- ---------------------------------------------------------------------------
-- 1. RFQ items may name a unified product
-- ---------------------------------------------------------------------------
alter table public.rfq_items
  add column marketplace_product_id uuid,
  add constraint ck_rfq_items_one_product check (product_id is null or marketplace_product_id is null);
comment on column public.rfq_items.marketplace_product_id is
  'The unified product this line asks for. A soft reference with no foreign key (the marketplace tables are never referenced from the B2B tables, test 122 K3); the snapshot columns keep the history. Mutually exclusive with the legacy product_id.';
create index ix_rfq_items_marketplace_product on public.rfq_items (marketplace_product_id) where marketplace_product_id is not null;

-- A line's unit comes from the product's first active variant, mapped to the unit list RFQs already use.
create or replace function app.marketplace_product_rfq_unit(p_product_id uuid)
returns public.product_unit
language sql
stable
set search_path = ''
as $$
  select case v.selling_unit
           when 'roll' then 'roll'
           when 'board' then 'sheet'
           when 'linear_meter' then 'linear_meter'
           when 'square_meter' then 'square_meter'
           when 'pack' then 'pack'
           else 'piece' end::public.product_unit
  from (select 1) d
  left join lateral (select pv.selling_unit from public.marketplace_product_variants pv
                      where pv.product_id = p_product_id and pv.status = 'active'
                      order by pv.created_at, pv.id limit 1) v on true;
$$;
revoke execute on function app.marketplace_product_rfq_unit(uuid) from public, anon, authenticated, service_role;

-- add_rfq_item: the legacy rule first, then the unified product of the RFQ's supplier. Same signature and grants.
create or replace function public.add_rfq_item(
  p_rfq_id     uuid,
  p_product_id uuid,
  p_quantity   numeric,
  p_note       text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_r public.rfqs; v_prod public.products; v_mp public.marketplace_products; v_id uuid;
begin
  select * into v_r from public.rfqs where id = p_rfq_id for update;
  if not found then raise exception 'RFQ not found'; end if;
  perform app.assert_can_edit_rfq_draft(v_r);
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'quantity must be positive' using errcode = '22023';
  end if;
  -- The product must be a PUBLISHED product OF THE RFQ'S SUPPLIER ORG (legacy), or a unified product of it that B2B can see.
  select * into v_prod from public.products
    where id = p_product_id and organization_id = v_r.supplier_org_id
      and status = 'published' and deleted_at is null;
  if found then
    -- the audience rule of the legacy path (20261015090018): the requesting workspace must be allowed to see it
    if not app.product_visible_to(v_prod.id, v_r.requester_org_id, app.org_product_audience(v_r.requester_org_id)) then
      raise exception 'product is not a published product of the supplier organization' using errcode = '22023';
    end if;
    insert into public.rfq_items (rfq_id, product_id, product_name, unit, quantity, note)
    values (p_rfq_id, v_prod.id, v_prod.name, v_prod.unit, p_quantity, p_note)
    returning id into v_id;
    return v_id;
  end if;
  select * into v_mp from public.marketplace_products
    where id = p_product_id and seller_organization_id = v_r.supplier_org_id
      and app.marketplace_product_b2b_visible(id)
      and exists (select 1 from public.organizations o
                   where o.id = seller_organization_id and o.deleted_at is null and o.status = 'active'::public.org_status);
  if not found then
    raise exception 'product is not a published product of the supplier organization' using errcode = '22023';
  end if;
  insert into public.rfq_items (rfq_id, marketplace_product_id, product_name, unit, quantity, note)
  values (p_rfq_id, v_mp.id, left(coalesce(nullif(btrim(v_mp.name_ar), ''), v_mp.name_en), 160),
          app.marketplace_product_rfq_unit(v_mp.id), p_quantity, p_note)
  returning id into v_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. The B2B catalog reader
-- ---------------------------------------------------------------------------
create or replace function public.b2b_catalog_products(p_org_id uuid default null)
returns table (
  id uuid, organization_id uuid, supplier_name text, supplier_verified boolean, supplier_slug text,
  product_type_key text, name_ar text, name_en text, brand text, description_ar text, description_en text,
  code text, published_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare v_aud text := app.viewer_product_audience(p_org_id);
begin
  if v_aud is null then return; end if;
  return query
  select p.id, p.seller_organization_id, o.name, coalesce(o.is_verified, true), o.slug,
         t.key, p.name_ar, p.name_en, p.brand, p.description_ar, p.description_en,
         p.external_ref, p.created_at
    from public.marketplace_products p
    join public.marketplace_product_types t on t.id = p.product_type_id
    join public.organizations o on o.id = p.seller_organization_id and o.deleted_at is null
   where app.marketplace_product_b2b_visible(p.id)
     and o.status = 'active'::public.org_status
   order by p.created_at desc, p.id;
end;
$$;
revoke all on function public.b2b_catalog_products(uuid) from public, anon;
grant execute on function public.b2b_catalog_products(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. The shortlist
-- ---------------------------------------------------------------------------
create table public.marketplace_saved_products (
  organization_id        uuid        not null references public.organizations (id) on delete cascade,
  marketplace_product_id uuid        not null references public.marketplace_products (id) on delete cascade,
  saved_by               uuid        not null references public.users (id) on delete cascade,
  note                   text,
  created_at             timestamptz not null default now(),
  primary key (organization_id, marketplace_product_id),
  constraint ck_marketplace_saved_products_note_len check (note is null or char_length(note) <= 500)
);
comment on table public.marketplace_saved_products is
  'Organization-owned shortlist of unified products a buying team intends to request quotes for. A bookmark only. Written through save_marketplace_product / unsave_marketplace_product.';
create index ix_marketplace_saved_products_org_created on public.marketplace_saved_products (organization_id, created_at desc);
create index ix_marketplace_saved_products_saved_by on public.marketplace_saved_products (saved_by);

alter table public.marketplace_saved_products enable row level security;
create policy marketplace_saved_products_select_own_org on public.marketplace_saved_products
  for select to authenticated using (app.is_org_member(organization_id));
revoke all on public.marketplace_saved_products from public, anon, authenticated, service_role;
grant select on public.marketplace_saved_products to authenticated;

create or replace function public.save_marketplace_product(p_organization_id uuid, p_product_id uuid, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_org_member(p_organization_id) then
    raise exception 'not a member of this organization' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.marketplace_products p
      join public.organizations o on o.id = p.seller_organization_id and o.deleted_at is null
                                  and o.status = 'active'::public.org_status
     where p.id = p_product_id and app.marketplace_product_b2b_visible(p.id)) then
    raise exception 'product not found' using errcode = 'P0002';
  end if;
  insert into public.marketplace_saved_products (organization_id, marketplace_product_id, saved_by, note)
  values (p_organization_id, p_product_id, (select auth.uid()), nullif(btrim(coalesce(p_note, '')), ''))
  on conflict (organization_id, marketplace_product_id) do update
    set note = excluded.note, saved_by = excluded.saved_by;
end;
$$;
revoke execute on function public.save_marketplace_product(uuid, uuid, text) from public, anon;
grant execute on function public.save_marketplace_product(uuid, uuid, text) to authenticated;

create or replace function public.unsave_marketplace_product(p_organization_id uuid, p_product_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_org_member(p_organization_id) then
    raise exception 'not a member of this organization' using errcode = '42501';
  end if;
  delete from public.marketplace_saved_products
   where organization_id = p_organization_id and marketplace_product_id = p_product_id;
end;
$$;
revoke execute on function public.unsave_marketplace_product(uuid, uuid) from public, anon;
grant execute on function public.unsave_marketplace_product(uuid, uuid) to authenticated;

-- The shortlist, newest first. A product that stopped being visible to B2B, or whose seller is no longer active, drops out of the list (the row stays).
create or replace function public.saved_marketplace_products_for(p_organization_id uuid)
returns table (
  id uuid, organization_id uuid, supplier_name text, product_type_key text, name_ar text, name_en text,
  brand text, note text, saved_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app.is_org_member(p_organization_id) then
    raise exception 'not a member of this organization' using errcode = '42501';
  end if;
  return query
  select p.id, p.seller_organization_id, o.name, t.key, p.name_ar, p.name_en, p.brand, s.note, s.created_at
    from public.marketplace_saved_products s
    join public.marketplace_products p on p.id = s.marketplace_product_id
    join public.marketplace_product_types t on t.id = p.product_type_id
    join public.organizations o on o.id = p.seller_organization_id and o.deleted_at is null
                                and o.status = 'active'::public.org_status
   where s.organization_id = p_organization_id and app.marketplace_product_b2b_visible(p.id)
   order by s.created_at desc, p.id;
end;
$$;
revoke execute on function public.saved_marketplace_products_for(uuid) from public, anon;
grant execute on function public.saved_marketplace_products_for(uuid) to authenticated;
