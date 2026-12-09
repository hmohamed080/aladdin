-- Unified product, step 1: warehouses get a channel (docs/decisions/ADR-0042-unified-product-catalog.md). Additive.
--
-- A stock location (the existing marketplace_stock_locations: a showroom branch or a warehouse) now says which
-- channel its stock is for: 'b2b' (request-for-quotation pages, no price), 'b2c' (the Marketplace) or 'both'.
-- Existing rows become 'both', so nothing changes for sellers that already sell.
--   * The Marketplace only counts and reserves stock from 'b2c' / 'both' locations.
--   * One location per active branch is created on first use, and a seller can add more.

alter table public.marketplace_stock_locations
  add column channel_use text not null default 'both',
  add constraint ck_marketplace_stock_locations_channel_use check (channel_use in ('b2b', 'b2c', 'both'));
comment on column public.marketplace_stock_locations.channel_use is
  'Which channel this location''s stock is for: b2b (quotation requests), b2c (Marketplace) or both. The Marketplace counts and reserves only b2c / both.';

-- Units a variant can be sold from in the Marketplace: available stock over its ACTIVE b2c / both locations.
create or replace function app.marketplace_variant_available(p_variant_id uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(l.available), 0)::integer
  from public.marketplace_inventory_levels l
  join public.marketplace_stock_locations loc on loc.id = l.location_id and loc.is_active and loc.channel_use in ('b2c', 'both')
  where l.variant_id = p_variant_id;
$$;

-- The two checkout paths pick the location a line is reserved from: only b2c / both locations.
create or replace function pg_temp.patch_channel_function_once(p_signature text, p_old text, p_new text)
returns void
language plpgsql
as $$
declare
  v_def text := pg_get_functiondef(p_signature::regprocedure);
  v_count integer;
begin
  v_count := (char_length(v_def) - char_length(replace(v_def, p_old, ''))) / char_length(p_old);
  if v_count <> 1 then
    raise exception 'channel patch: % expected exactly one match, found %', p_signature, v_count;
  end if;
  execute replace(v_def, p_old, p_new);
end;
$$;

select pg_temp.patch_channel_function_once(
  'public.marketplace_checkout_confirm(uuid,text,text,text)',
  'join public.marketplace_stock_locations sl on sl.id = lv.location_id and sl.is_active
     where lv.variant_id = (ln ->> ''variant_id'')::uuid',
  'join public.marketplace_stock_locations sl on sl.id = lv.location_id and sl.is_active and sl.channel_use in (''b2c'', ''both'')
     where lv.variant_id = (ln ->> ''variant_id'')::uuid');

select pg_temp.patch_channel_function_once(
  'public.marketplace_checkout_place(jsonb,jsonb,jsonb,text)',
  'join public.marketplace_stock_locations sl on sl.id = lv.location_id and sl.is_active
      where lv.variant_id = ln.variant_id',
  'join public.marketplace_stock_locations sl on sl.id = lv.location_id and sl.is_active and sl.channel_use in (''b2c'', ''both'')
      where lv.variant_id = ln.variant_id');

-- Low / out-of-stock notifications follow the same scope: only b2c / both stock moves the Marketplace balance.
select pg_temp.patch_channel_function_once(
  'app.marketplace_stock_notify()',
  'where l.id = new.location_id and l.is_active)',
  'where l.id = new.location_id and l.is_active and l.channel_use in (''b2c'', ''both''))');

select pg_temp.patch_channel_function_once(
  'app.marketplace_stock_notify()',
  'join public.marketplace_stock_locations sl on sl.id = l.location_id and sl.is_active
   where v.product_id = v_product;',
  'join public.marketplace_stock_locations sl on sl.id = l.location_id and sl.is_active and sl.channel_use in (''b2c'', ''both'')
   where v.product_id = v_product;');

-- The seller's warehouses. One per active branch is created the first time the list is read (a branch is never
-- altered); a seller with no branch and no location gets a 'main' one.
create or replace function public.marketplace_seller_locations_list(p_organization_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'mp:auth_required' using errcode = '42501';
  end if;
  if p_organization_id is null or not app.marketplace_can_manage_catalog(p_organization_id) then
    raise exception 'mp:not_permitted' using errcode = '42501';
  end if;

  insert into public.marketplace_stock_locations (organization_id, branch_id, key, name_ar, name_en, kind)
  select b.organization_id, b.id, 'branch_' || replace(b.id::text, '-', ''), left(b.name, 120), left(b.name, 120), 'showroom'
  from public.branches b
  where b.organization_id = p_organization_id and b.is_active and b.deleted_at is null
    and not exists (select 1 from public.marketplace_stock_locations l where l.branch_id = b.id)
  on conflict (organization_id, key) do nothing;

  if not exists (select 1 from public.marketplace_stock_locations where organization_id = p_organization_id) then
    insert into public.marketplace_stock_locations (organization_id, key, name_ar, name_en, kind)
    values (p_organization_id, 'main', 'المخزن الرئيسي', 'Main stock', 'warehouse')
    on conflict (organization_id, key) do nothing;
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', l.id, 'branch_id', l.branch_id, 'name_ar', l.name_ar, 'name_en', l.name_en, 'kind', l.kind,
             'channel_use', l.channel_use, 'is_active', l.is_active,
             'on_hand', coalesce((select sum(v.on_hand) from public.marketplace_inventory_levels v where v.location_id = l.id), 0))
           order by (l.key = 'main') desc, l.created_at, l.id)
    from public.marketplace_stock_locations l
    where l.organization_id = p_organization_id), '[]'::jsonb);
end;
$$;
revoke execute on function public.marketplace_seller_locations_list(uuid) from public, anon;
grant execute on function public.marketplace_seller_locations_list(uuid) to authenticated;

-- Create (p_location_id null) or edit a warehouse. A location that holds stock cannot be switched off.
create or replace function public.marketplace_seller_location_save(
  p_organization_id uuid,
  p_location_id uuid,
  p_name_ar text,
  p_name_en text,
  p_kind text,
  p_channel_use text,
  p_is_active boolean
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_loc public.marketplace_stock_locations;
begin
  if (select auth.uid()) is null then
    raise exception 'mp:auth_required' using errcode = '42501';
  end if;
  if p_organization_id is null or not app.marketplace_can_manage_catalog(p_organization_id) then
    raise exception 'mp:not_permitted' using errcode = '42501';
  end if;
  if p_name_ar is null or char_length(btrim(p_name_ar)) not between 1 and 120
     or p_name_en is null or char_length(btrim(p_name_en)) not between 1 and 120
     or p_kind not in ('showroom', 'warehouse') or p_channel_use not in ('b2b', 'b2c', 'both') then
    raise exception 'mp:location_invalid' using errcode = '22023';
  end if;

  if p_location_id is null then
    insert into public.marketplace_stock_locations (organization_id, key, name_ar, name_en, kind, channel_use, is_active)
    values (p_organization_id, 'wh_' || left(replace(gen_random_uuid()::text, '-', ''), 12),
            btrim(p_name_ar), btrim(p_name_en), p_kind, p_channel_use, coalesce(p_is_active, true))
    returning * into v_loc;
  else
    select * into v_loc from public.marketplace_stock_locations
     where id = p_location_id and organization_id = p_organization_id for update;
    if not found then
      raise exception 'mp:location_invalid' using errcode = '42501';
    end if;
    if coalesce(p_is_active, true) = false and exists (
         select 1 from public.marketplace_inventory_levels l where l.location_id = p_location_id and l.on_hand > 0) then
      raise exception 'mp:location_has_stock' using errcode = '23514';
    end if;
    update public.marketplace_stock_locations
       set name_ar = btrim(p_name_ar), name_en = btrim(p_name_en), kind = p_kind,
           channel_use = p_channel_use, is_active = coalesce(p_is_active, true)
     where id = p_location_id
     returning * into v_loc;
  end if;
  return jsonb_build_object('id', v_loc.id, 'name_ar', v_loc.name_ar, 'name_en', v_loc.name_en, 'kind', v_loc.kind,
                            'channel_use', v_loc.channel_use, 'is_active', v_loc.is_active);
end;
$$;
revoke execute on function public.marketplace_seller_location_save(uuid, uuid, text, text, text, text, boolean) from public, anon;
grant execute on function public.marketplace_seller_location_save(uuid, uuid, text, text, text, text, boolean) to authenticated;
