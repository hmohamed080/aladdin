-- Unified product, step 3: B2B buyers can see the images of products visible to B2B (docs/decisions/ADR-0042-unified-product-catalog.md). Additive.
--
-- Today a product image is readable by two doors only: the seller's own members and media moderators (private), and anyone
-- once the product is PUBLISHED in the Marketplace (public). A product that is visible to B2B but not published in the
-- Marketplace therefore had pictures nobody could see. This adds a third, narrower door on the PRIVATE path:
--   a signed-in buyer may read the image of a product that B2B can see, while it stays visible (approved, shown by the
--   seller, not archived, live seller) and the image itself is verified.
-- Nothing becomes public: the public door (marketplace_public_image_key) is untouched, so an anonymous visitor still
-- sees only what the Marketplace publishes. The media Worker and the app proxy both ask this same database rule on every
-- request, so hiding or archiving a product, or suspending its seller, takes effect at once.

-- A signed-in person who can use B2B: an active member of an organization, or a professional persona.
create or replace function app.marketplace_viewer_is_b2b_buyer()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and (exists (select 1 from public.memberships m
                  join public.organizations o on o.id = m.organization_id and o.deleted_at is null
                 where m.user_id = (select auth.uid()) and m.status = 'active')
         or app.viewer_product_audience(null) is not null);
$$;
revoke execute on function app.marketplace_viewer_is_b2b_buyer() from public, anon, authenticated, service_role;

-- Whether the caller may read this stored key as a B2B-visible product image.
create or replace function app.marketplace_b2b_image_visible(p_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app.marketplace_viewer_is_b2b_buyer()
    and exists (
      select 1
        from public.marketplace_product_images i
        join public.marketplace_products p on p.id = i.product_id
        join public.organizations o on o.id = p.seller_organization_id and o.deleted_at is null
                                    and o.status = 'active'::public.org_status
        left join public.marketplace_product_variants v on v.id = i.variant_id
       where i.object_key = p_key
         and i.status = 'verified' and i.upload_state = 'confirmed' and i.content_valid is true
         and (i.variant_id is null or v.status = 'active')
         and app.marketplace_product_b2b_visible(p.id));
$$;
revoke execute on function app.marketplace_b2b_image_visible(text) from public, anon, authenticated, service_role;

-- The private read rule gains the new door (guarded patch: the current definition plus one clause, exactly once).
create or replace function pg_temp.patch_b2b_image_function_once(p_signature text, p_old text, p_new text)
returns void
language plpgsql
as $$
declare
  v_def text := pg_get_functiondef(p_signature::regprocedure);
  v_count integer;
begin
  v_count := (char_length(v_def) - char_length(replace(v_def, p_old, ''))) / char_length(p_old);
  if v_count <> 1 then
    raise exception 'b2b image patch: % expected exactly one match, found %', p_signature, v_count;
  end if;
  execute replace(v_def, p_old, p_new);
end;
$$;

select pg_temp.patch_b2b_image_function_once(
  'app.marketplace_media_can_read(text)',
  '  or app.marketplace_complaint_admin_can_read(p_key)',
  '  or app.marketplace_b2b_image_visible(p_key)
  or app.marketplace_complaint_admin_can_read(p_key)');

-- The images of up to 100 B2B-visible products, primary first. Returns the stored key the private image URL is minted from.
create or replace function public.b2b_product_images(p_product_ids uuid[])
returns table (product_id uuid, image_id uuid, object_key text, is_primary boolean, sort_order integer, variant_id uuid)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app.marketplace_viewer_is_b2b_buyer() then
    return;
  end if;
  return query
  select i.product_id, i.id, i.object_key, i.is_primary, i.sort_order, i.variant_id
    from public.marketplace_product_images i
    join public.marketplace_products p on p.id = i.product_id
    join public.organizations o on o.id = p.seller_organization_id and o.deleted_at is null
                                and o.status = 'active'::public.org_status
    left join public.marketplace_product_variants v on v.id = i.variant_id
   where i.product_id = any (p_product_ids[1:100])
     and i.status = 'verified' and i.upload_state = 'confirmed' and i.content_valid is true
     and (i.variant_id is null or v.status = 'active')
     and app.marketplace_product_b2b_visible(p.id)
   order by i.product_id, (i.variant_id is not null), i.is_primary desc, i.sort_order, i.id;
end;
$$;
revoke all on function public.b2b_product_images(uuid[]) from public, anon;
grant execute on function public.b2b_product_images(uuid[]) to authenticated;
