# ADR-0039: Product page — public pickup address and product warranty

**Status:** Accepted (owner decisions, 2026-12-08)

## Purpose

Record two things the Marketplace product page now tells any visitor that it did not before.

## Current decision

1. **Pickup address is public.** While a showroom offers pickup, `marketplace_public_delivery` returns its street address (`pickup_address`) to any visitor of a published product, not only to a buyer who has ordered. The address is that of the branch behind the pickup location, else the showroom's oldest active branch with an address. No phone or other contact is published. (Migration `20261208170001`.)
2. **Warranty is the showroom's statement.** A product may carry a warranty of 0 to 120 months (`marketplace_product_warranties`, migration `20261208180001`). 0 means "no warranty". No row means not stated, and the page says nothing about warranty. It is visible as soon as the product is published; it has no separate admin review, like the product PDF (ADR-0035).

## Rationale

Buyers want to know where to collect and what is covered before they buy. Showing "no warranty" for a product whose showroom said nothing would be a claim nobody made.

## Scope

The product page and the showroom's product form.

## What is deferred

Warranty terms text, warranty on order documents and invoices, and admin moderation of warranty statements.

## Consequences

A showroom's address becomes visible without an order as soon as it switches pickup on. A warranty statement can be changed at any time; orders do not snapshot it.

## Related files

- `supabase/migrations/20261208170001_marketplace_public_pickup_address.sql`
- `supabase/migrations/20261208180001_marketplace_product_warranty.sql`
- `frontend/src/features/marketplace/live/live-product.tsx`
- `frontend/src/features/marketplace/seller/product-warranty-section.tsx`
