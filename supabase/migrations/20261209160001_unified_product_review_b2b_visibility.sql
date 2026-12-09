-- Unified product, step 2: admin approval and B2B visibility (docs/decisions/ADR-0042-unified-product-catalog.md). Additive.
--
-- A product is created once in the seller's catalog. The admin approves or rejects it with the EXISTING product review
-- (admin_marketplace_product_review_approve / _reject: the same ticks, preset messages and owner notification as for
-- images); review_status only records the outcome, and an approved product is visible to B2B buyers automatically; the seller can hide, show or archive it afterwards (b2b_visible). Whether it is
-- also listed in the Marketplace stays the seller's own choice (status = published, unchanged).

alter table public.marketplace_products
  add column review_status text        not null default 'pending',
  add column reviewed_at   timestamptz,
  add column reviewed_by   uuid,
  add column b2b_visible   boolean     not null default true,
  add constraint ck_marketplace_products_review_status check (review_status in ('pending', 'approved', 'rejected'));
comment on column public.marketplace_products.review_status is
  'Admin approval of the product itself: pending | approved | rejected. B2B visibility requires approved.';
comment on column public.marketplace_products.b2b_visible is
  'The seller''s own switch: an approved, non-archived product is visible to B2B buyers while this is true.';

-- The audit log only accepts registered actions.
select app.audit_actions_add(array['marketplace_product.b2b_shown', 'marketplace_product.b2b_hidden']);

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

-- The existing review records its outcome. Approving leaves the product approved once no image is waiting; rejecting
-- any image sends the product back to rejected until it is approved again. Same functions, same permissions, same
-- owner notification; only the status line is new.
create or replace function pg_temp.patch_review_function_once(p_signature text, p_old text, p_new text)
returns void
language plpgsql
as $$
declare
  v_def text := pg_get_functiondef(p_signature::regprocedure);
  v_count integer;
begin
  v_count := (char_length(v_def) - char_length(replace(v_def, p_old, ''))) / char_length(p_old);
  if v_count <> 1 then
    raise exception 'review patch: % expected exactly one match, found %', p_signature, v_count;
  end if;
  execute replace(v_def, p_old, p_new);
end;
$$;

select pg_temp.patch_review_function_once(
  'public.admin_marketplace_product_review_approve(uuid)',
  'raise exception ''mp:no_pending_images'' using errcode = ''23514'';
  end if;
  return v_out;',
  'raise exception ''mp:no_pending_images'' using errcode = ''23514'';
  end if;
  update public.marketplace_products p
     set review_status = ''approved'', reviewed_at = now(), reviewed_by = v_uid
   where p.id = p_product_id
     and not exists (select 1 from public.marketplace_product_images i
                      where i.product_id = p.id and i.upload_state = ''confirmed'' and i.status = ''pending'');
  return v_out;');

select pg_temp.patch_review_function_once(
  'public.admin_marketplace_product_review_reject(uuid,uuid[],text,uuid,text,text)',
  '  -- a published product that no longer qualifies leaves the shelf',
  '  -- the product is rejected only when no live image is left; rejecting one of several images changes nothing
  update public.marketplace_products set review_status = ''rejected'', reviewed_at = now(), reviewed_by = v_uid
   where id = p.id
     and not exists (select 1 from public.marketplace_product_images x
                      where x.product_id = p.id and x.upload_state = ''confirmed'' and x.status <> ''rejected'');

  -- a published product that no longer qualifies leaves the shelf');
