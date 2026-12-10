-- READ-ONLY row counts for the legacy product removal list (docs/operations/legacy-product-removal-list.md).
-- Run in the Supabase SQL editor on Acceptance first, then Production, and send back the result grid.
-- It only SELECTs: no insert/update/delete, no DDL, no function calls with side effects.
-- "org" = rows owned by an organization (the ones the owner decided to delete or have re-entered);
-- "independent" = rows with no organization (they STAY until the user-owner PR).

select * from (

  -- products ---------------------------------------------------------------
  select 1 as ord, 'products' as area, 'org-owned, all'              as item, count(*) as rows from public.products where organization_id is not null
  union all select 2, 'products', 'org-owned, published',           count(*) from public.products where organization_id is not null and status = 'published' and deleted_at is null
  union all select 3, 'products', 'org-owned, draft/other, not deleted', count(*) from public.products where organization_id is not null and status <> 'published' and deleted_at is null
  union all select 4, 'products', 'org-owned, soft-deleted',        count(*) from public.products where organization_id is not null and deleted_at is not null
  union all select 5, 'products', 'independent (no organization)',  count(*) from public.products where organization_id is null
  union all select 6, 'products', 'distinct organizations with legacy products', count(distinct organization_id) from public.products where organization_id is not null
  union all select 7, 'products', 'unified products (marketplace_products), for comparison', count(*) from public.marketplace_products

  -- product children (rows hang off org-owned products) --------------------
  union all select 10, 'children', 'product_images (org products)',    count(*) from public.product_images i join public.products p on p.id = i.product_id where p.organization_id is not null
  union all select 11, 'children', 'product_prices (org products)',    count(*) from public.product_prices x join public.products p on p.id = x.product_id where p.organization_id is not null
  union all select 12, 'children', 'product_audiences (org products)', count(*) from public.product_audiences a join public.products p on p.id = a.product_id where p.organization_id is not null
  union all select 13, 'children', 'media_videos (org products)',     count(*) from public.media_videos v join public.products p on p.id = v.product_id where p.organization_id is not null

  -- saved shortlist (decision: delete) -------------------------------------
  union all select 20, 'saved', 'saved_products (legacy shortlist)',               count(*) from public.saved_products
  union all select 21, 'saved', 'saved_marketplace_products (unified twin)',       count(*) from public.saved_marketplace_products

  -- offers (decision: delete the organizations' offers) --------------------
  union all select 30, 'offers', 'product_offers, org-owned, all',        count(*) from public.product_offers where organization_id is not null
  union all select 31, 'offers', 'product_offers, org-owned, published',  count(*) from public.product_offers where organization_id is not null and status = 'published'
  union all select 32, 'offers', 'product_offers, independent',           count(*) from public.product_offers where organization_id is null
  union all select 33, 'offers', 'offer items on legacy products (org offers)', count(*) from public.product_offer_items i join public.product_offers o on o.id = i.offer_id where o.organization_id is not null and i.product_id is not null
  union all select 34, 'offers', 'offer items on unified products',       count(*) from public.product_offer_items where marketplace_product_id is not null

  -- history that points at legacy products (stays; product_id is set null on delete) ----
  union all select 40, 'history', 'rfq_items with a legacy product_id (org products)', count(*) from public.rfq_items r join public.products p on p.id = r.product_id where p.organization_id is not null
  union all select 41, 'history', 'rfq_items with a unified marketplace_product_id',   count(*) from public.rfq_items where marketplace_product_id is not null

) t
order by ord;
