-- Unified product: give the products that were already published an audience (ADR-0042, owner decision 2026-12-10).
--
-- 20261210090001 made a unified product visible to other businesses only inside its audience. Products published before that
-- have no audience rows, so the B2B catalog showed none of them. They get EVERY audience; the seller can narrow it afterwards
-- in "My products".
--
-- Data only: one insert, no schema, function or grant change. A product that already has any audience is left as its seller set
-- it, so replaying this changes nothing.

insert into public.marketplace_product_audiences (product_id, audience)
select p.id, t.code
  from public.marketplace_products p
 cross join public.product_audience_types t
 where p.status = 'published'
   and not exists (select 1 from public.marketplace_product_audiences a where a.product_id = p.id)
on conflict do nothing;
