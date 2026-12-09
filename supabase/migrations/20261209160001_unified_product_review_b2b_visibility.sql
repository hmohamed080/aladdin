-- Unified product, step 2: admin approval and B2B visibility (docs/decisions/ADR-0042-unified-product-catalog.md). Additive.
--
-- A product is created once in the seller's catalog. An admin approves it (review_status), and an approved product is
-- visible to B2B buyers automatically; the seller can hide, show or archive it afterwards (b2b_visible). Whether it is
-- also listed in the Marketplace stays the seller's own choice (status = published, unchanged).

alter table public.marketplace_products
  add column review_status text        not null default 'pending',
  add column review_note   text,
  add column reviewed_at   timestamptz,
  add column reviewed_by   uuid,
  add column b2b_visible   boolean     not null default true,
  add constraint ck_marketplace_products_review_status check (review_status in ('pending', 'approved', 'rejected')),
  add constraint ck_marketplace_products_review_note check (review_note is null or char_length(review_note) <= 500);
comment on column public.marketplace_products.review_status is
  'Admin approval of the product itself: pending | approved | rejected. B2B visibility requires approved.';
comment on column public.marketplace_products.b2b_visible is
  'The seller''s own switch: an approved, non-archived product is visible to B2B buyers while this is true.';

-- The audit log only accepts registered actions.
select app.audit_actions_add(array[
  'marketplace_product.approved', 'marketplace_product.rejected',
  'marketplace_product.b2b_shown', 'marketplace_product.b2b_hidden']);

-- Already published products were accepted before this existed.
update public.marketplace_products set review_status = 'approved', reviewed_at = now() where status = 'published';

create index ix_marketplace_products_review on public.marketplace_products (review_status, updated_at desc);

-- One definition of "visible to B2B buyers".
create or replace function app.marketplace_product_b2b_visible(p_product_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.marketplace_products p
    where p.id = p_product_id and p.review_status = 'approved' and p.b2b_visible and p.status <> 'archived');
$$;
revoke execute on function app.marketplace_product_b2b_visible(uuid) from public, anon, authenticated, service_role;

-- The seller shows or hides an approved product for B2B buyers.
create or replace function public.marketplace_seller_b2b_visibility_set(p_product_id uuid, p_visible boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'mp:auth_required' using errcode = '42501';
  end if;
  if p_visible is null then
    raise exception 'mp:b2b_visibility_invalid' using errcode = '22023';
  end if;
  select seller_organization_id into v_org from public.marketplace_products where id = p_product_id for update;
  if v_org is null or not app.marketplace_can_manage_catalog(v_org) then
    raise exception 'mp:not_permitted' using errcode = '42501';
  end if;
  update public.marketplace_products set b2b_visible = p_visible where id = p_product_id;
  perform app.record_audit_event(
    case when p_visible then 'marketplace_product.b2b_shown' else 'marketplace_product.b2b_hidden' end,
    'marketplace_product', p_product_id, v_org, '{}'::jsonb);
  return jsonb_build_object('product_id', p_product_id, 'b2b_visible', p_visible,
                            'visible_to_b2b', app.marketplace_product_b2b_visible(p_product_id));
end;
$$;
revoke execute on function public.marketplace_seller_b2b_visibility_set(uuid, boolean) from public, anon;
grant execute on function public.marketplace_seller_b2b_visibility_set(uuid, boolean) to authenticated;

-- Admin decision on a product. The decision can be changed later (approve a rejected one, reject an approved one).
create or replace function public.admin_marketplace_product_decide(p_product_id uuid, p_approved boolean, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_org uuid;
begin
  v_uid := app.marketplace_assert_admin_permission('marketplace_media.moderate');
  if p_approved is null then
    raise exception 'mp:review_invalid' using errcode = '22023';
  end if;
  if not p_approved and (p_note is null or char_length(btrim(p_note)) not between 1 and 500) then
    raise exception 'mp:review_note_required' using errcode = '22023';
  end if;
  select seller_organization_id into v_org from public.marketplace_products where id = p_product_id for update;
  if v_org is null then
    raise exception 'mp:not_found' using errcode = '42501';
  end if;
  update public.marketplace_products
     set review_status = case when p_approved then 'approved' else 'rejected' end,
         review_note = case when p_approved then null else btrim(p_note) end,
         reviewed_at = now(), reviewed_by = v_uid
   where id = p_product_id;
  perform app.record_audit_event(
    case when p_approved then 'marketplace_product.approved' else 'marketplace_product.rejected' end,
    'marketplace_product', p_product_id, v_org, '{}'::jsonb);
  return jsonb_build_object('product_id', p_product_id,
                            'review_status', case when p_approved then 'approved' else 'rejected' end);
end;
$$;
revoke execute on function public.admin_marketplace_product_decide(uuid, boolean, text) from public, anon;
grant execute on function public.admin_marketplace_product_decide(uuid, boolean, text) to authenticated;
