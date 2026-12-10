-- Unified product, step 4: one product form for every business (docs/decisions/ADR-0042-unified-product-catalog.md). Additive.
--
-- The unified "My products" form writes a marketplace_products row. Three things stopped that from working for a business that
-- is not (yet) a Marketplace seller:
--   1. every write demanded an approved Marketplace seller account - but a product is now entered once, for B2B first, and
--      "list in the Marketplace" is a later, separate step;
--   2. the variant price was mandatory - a B2B product has no price (quantity is asked in the RFQ);
--   3. the "who may see it in B2B" audience (a classification B2B buyers use) existed only on the legacy products table.
-- This migration fixes those three, and makes every buyer-facing B2B read honour the audience.
-- The Marketplace is unchanged: publishing still needs an approved seller and a priced variant (publication blockers).

-- ---------------------------------------------------------------------------
-- 1. Catalog writes need an active organization, not a Marketplace seller account
-- ---------------------------------------------------------------------------
create or replace function app.marketplace_catalog_org_ok(p_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.organizations o
                  where o.id = p_organization_id and o.deleted_at is null and o.status = 'active'::public.org_status)
     -- a Marketplace seller the platform suspended or revoked stays frozen (a pending account may still edit its catalog)
     and not exists (select 1 from public.marketplace_seller_accounts a
                      where a.organization_id = p_organization_id and a.status in ('suspended', 'revoked'));
$$;
revoke execute on function app.marketplace_catalog_org_ok(uuid) from public, anon, authenticated, service_role;

create or replace function app.marketplace_assert_catalog_writer(p_org uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'mp:auth_required' using errcode = '42501';
  end if;
  if p_org is null or not app.marketplace_can_manage_catalog(p_org) then
    raise exception 'mp:not_permitted' using errcode = '42501';
  end if;
  if not app.marketplace_catalog_org_ok(p_org) then
    raise exception 'mp:seller_not_enabled' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;
revoke execute on function app.marketplace_assert_catalog_writer(uuid) from public, anon, authenticated, service_role;

-- Guarded text patch: replace a call in a function's current definition (at least one occurrence, else the migration stops).
create or replace function pg_temp.patch_catalog_write_function(p_name text, p_schema text, p_old text, p_new text)
returns void
language plpgsql
as $$
declare
  r record;
  v_def text;
  v_count integer;
begin
  for r in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = p_schema and p.proname = p_name loop
    v_def := pg_get_functiondef(r.oid);
    v_count := (char_length(v_def) - char_length(replace(v_def, p_old, ''))) / char_length(p_old);
    if v_count < 1 then
      raise exception 'catalog write patch: %.% does not contain %', p_schema, p_name, p_old;
    end if;
    execute replace(v_def, p_old, p_new);
  end loop;
end;
$$;

-- The content writes of the product form: product, images, files, PDF, warranty, units, stock, gallery.
select pg_temp.patch_catalog_write_function(f, 'public', 'app.marketplace_assert_seller_writer(', 'app.marketplace_assert_catalog_writer(')
  from unnest(array[
    'marketplace_seller_product_save', 'marketplace_seller_image_attach', 'marketplace_seller_image_confirm_upload',
    'marketplace_seller_image_remove', 'marketplace_seller_image_remove_finalize',
    'marketplace_seller_image_replace_request_upload', 'marketplace_seller_image_request_upload',
    'marketplace_seller_image_set_name', 'marketplace_seller_images_update',
    'marketplace_seller_pdf_set', 'marketplace_seller_pdf_clear', 'marketplace_seller_warranty_set',
    'marketplace_seller_units_set', 'marketplace_seller_stock_adjust', 'marketplace_seller_default_location',
    'marketplace_gallery_file_confirm_upload', 'marketplace_gallery_file_key', 'marketplace_gallery_file_remove',
    'marketplace_gallery_file_remove_finalize', 'marketplace_gallery_file_request_upload',
    'marketplace_gallery_file_set_name']) as f;

-- Uploading and finishing the removal of those files: the same rule.
select pg_temp.patch_catalog_write_function('marketplace_media_can_upload', 'app', 'app.marketplace_seller_is_enabled(', 'app.marketplace_catalog_org_ok(');

-- ---------------------------------------------------------------------------
-- 2. The variant price becomes optional (required only to publish in the Marketplace)
-- ---------------------------------------------------------------------------
alter table public.marketplace_product_variants alter column price_egp drop not null;
alter table public.marketplace_product_variants drop constraint ck_marketplace_variants_price;
alter table public.marketplace_product_variants
  add constraint ck_marketplace_variants_price check (price_egp is null or price_egp > 0);

-- A product that is already published keeps a priced active variant: a price cannot be removed from a live listing.
create or replace function app.marketplace_variant_price_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.price_egp is null and new.status = 'active'
     and exists (select 1 from public.marketplace_products p where p.id = new.product_id and p.status = 'published') then
    raise exception 'mp:price_invalid:%', new.sku using errcode = '22023';
  end if;
  return new;
end;
$$;
revoke execute on function app.marketplace_variant_price_guard() from public, anon, authenticated, service_role;
create trigger trg_marketplace_variant_price_guard
  before insert or update of price_egp, status on public.marketplace_product_variants
  for each row execute function app.marketplace_variant_price_guard();

select pg_temp.patch_catalog_write_function('marketplace_seller_product_save', 'public',
  $old$      if (e ->> 'price_egp') is null or (e ->> 'price_egp') !~ '^[0-9]{1,10}(\.[0-9]{1,2})?$' then
        raise exception 'mp:price_invalid:%', v_sku using errcode = '22023';
      end if;
      v_price := (e ->> 'price_egp')::numeric;
      if v_price <= 0 then
        raise exception 'mp:price_invalid:%', v_sku using errcode = '22023';
      end if;$old$,
  $new$      if nullif(btrim(coalesce(e ->> 'price_egp', '')), '') is null then
        v_price := null;
      else
        if (e ->> 'price_egp') !~ '^[0-9]{1,10}(\.[0-9]{1,2})?$' then
          raise exception 'mp:price_invalid:%', v_sku using errcode = '22023';
        end if;
        v_price := (e ->> 'price_egp')::numeric;
        if v_price <= 0 then
          raise exception 'mp:price_invalid:%', v_sku using errcode = '22023';
        end if;
      end if;$new$);

-- ---------------------------------------------------------------------------
-- 3. The B2B audience on the unified product
-- ---------------------------------------------------------------------------
create table public.marketplace_product_audiences (
  product_id uuid        not null references public.marketplace_products (id) on delete cascade,
  audience   text        not null references public.product_audience_types (code),
  created_at timestamptz not null default now(),
  primary key (product_id, audience)
);
create index ix_marketplace_product_audiences_audience on public.marketplace_product_audiences (audience, product_id);
comment on table public.marketplace_product_audiences is
  'Which B2B audiences a unified product is shown to (the same eight audience codes as the legacy product audiences). Owner-readable; written only by marketplace_seller_product_audiences_set. Buyer-facing reads go through app.marketplace_product_b2b_visible_to_viewer.';
alter table public.marketplace_product_audiences enable row level security;
create policy marketplace_product_audiences_select_own on public.marketplace_product_audiences
  for select to authenticated
  using (exists (select 1 from public.marketplace_products p where p.id = product_id and app.is_org_member(p.seller_organization_id)));
revoke all on public.marketplace_product_audiences from public, anon, authenticated, service_role;
grant select on public.marketplace_product_audiences to authenticated;

create or replace function public.marketplace_seller_product_audiences_set(p_product_id uuid, p_audiences text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
  v_status text;
  v_set text[];
begin
  select seller_organization_id, status into v_org, v_status
    from public.marketplace_products where id = p_product_id for update;
  if v_org is null then
    raise exception 'mp:not_found' using errcode = '42501';
  end if;
  perform app.marketplace_assert_catalog_writer(v_org);
  if v_status = 'archived' then
    raise exception 'mp:archived' using errcode = '23514';
  end if;
  select coalesce(array_agg(distinct a order by a), '{}') into v_set from unnest(coalesce(p_audiences, '{}')) a;
  if exists (select 1 from unnest(v_set) a where a not in (select code from public.product_audience_types)) then
    raise exception 'mp:audience_invalid' using errcode = '22023';
  end if;
  delete from public.marketplace_product_audiences where product_id = p_product_id and audience <> all (v_set);
  insert into public.marketplace_product_audiences (product_id, audience)
  select p_product_id, a from unnest(v_set) a on conflict do nothing;
  perform app.record_audit_event('product.audiences_set', 'marketplace_product', p_product_id, v_org,
    jsonb_build_object('audiences', to_jsonb(v_set)));
end;
$$;
revoke all on function public.marketplace_seller_product_audiences_set(uuid, text[]) from public, anon;
grant execute on function public.marketplace_seller_product_audiences_set(uuid, text[]) to authenticated;

-- The audiences of the caller across every context they hold: their persona and each active organization.
create or replace function app.marketplace_viewer_audiences()
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(distinct a) filter (where a is not null), '{}')
    from (
      select app.persona_product_audience(u.primary_account_type::text) as a
        from public.users u where u.id = (select auth.uid())
      union all
      select app.org_product_audience(m.organization_id)
        from public.memberships m
       where m.user_id = (select auth.uid()) and m.status = 'active'
    ) s;
$$;
revoke execute on function app.marketplace_viewer_audiences() from public, anon, authenticated, service_role;

-- B2B visibility FOR A VIEWER: visible to B2B at all, and the viewer is the owner or in one of the product's audiences.
-- With a workspace the audience is that organization's; without one, any context the viewer holds.
create or replace function app.marketplace_product_b2b_visible_to_viewer(p_product_id uuid, p_viewer_org uuid default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app.marketplace_product_b2b_visible(p_product_id)
    and exists (
      select 1 from public.marketplace_products p
       where p.id = p_product_id
         and (case when p_viewer_org is not null then p.seller_organization_id = p_viewer_org
                   else app.is_org_member(p.seller_organization_id) end
              or exists (select 1 from public.marketplace_product_audiences a
                          where a.product_id = p.id
                            and a.audience = any (case when p_viewer_org is not null
                                                       then array[app.org_product_audience(p_viewer_org)]
                                                       else app.marketplace_viewer_audiences() end))));
$$;
revoke execute on function app.marketplace_product_b2b_visible_to_viewer(uuid, uuid) from public, anon, authenticated, service_role;

-- The buyer-facing B2B reads honour the audience (guarded patches of the step 2 and step 3 definitions).
select pg_temp.patch_catalog_write_function('add_rfq_item', 'public',
  'and app.marketplace_product_b2b_visible(id)', 'and app.marketplace_product_b2b_visible_to_viewer(id, v_r.requester_org_id)');
select pg_temp.patch_catalog_write_function('b2b_catalog_products', 'public',
  'where app.marketplace_product_b2b_visible(p.id)', 'where app.marketplace_product_b2b_visible_to_viewer(p.id, p_org_id)');
select pg_temp.patch_catalog_write_function('save_marketplace_product', 'public',
  'app.marketplace_product_b2b_visible(p.id)', 'app.marketplace_product_b2b_visible_to_viewer(p.id, p_organization_id)');
select pg_temp.patch_catalog_write_function('saved_marketplace_products_for', 'public',
  'app.marketplace_product_b2b_visible(p.id)', 'app.marketplace_product_b2b_visible_to_viewer(p.id, p_organization_id)');
select pg_temp.patch_catalog_write_function('marketplace_b2b_image_visible', 'app',
  'app.marketplace_product_b2b_visible(p.id)', 'app.marketplace_product_b2b_visible_to_viewer(p.id)');
select pg_temp.patch_catalog_write_function('b2b_product_images', 'public',
  'app.marketplace_product_b2b_visible(p.id)', 'app.marketplace_product_b2b_visible_to_viewer(p.id)');

-- ---------------------------------------------------------------------------
-- The unified product belongs to ANY live business (supplier, manufacturer, importer, showroom ...): only LISTING in the
-- Marketplace stays showroom-only (seller_is_enabled -> eligible showroom; publication blockers). Guarded text patch.
-- ---------------------------------------------------------------------------
do $patch$
declare
  v_def text := pg_get_functiondef('app.marketplace_product_guard()'::regprocedure);
  v_new text;
begin
  v_new := replace(v_def,
    $o$if v_type is distinct from 'showroom_dealer' or v_deleted is not null then
      raise exception 'a marketplace seller must be a live showroom organization' using errcode = '23514';$o$,
    $n$if v_type is null or v_deleted is not null then
      raise exception 'a product must belong to a live organization' using errcode = '23514';$n$);
  if v_new = v_def then
    raise exception 'product guard organization patch failed';
  end if;
  execute v_new;
end
$patch$;
