# ADR-0042: One product catalog for B2B and the Marketplace

**Status:** Accepted (owner decisions, 2026-12-09). Step 1 of the merge only: the database foundation. The screens, the B2B readers and the removal of the old catalog are later steps.

## Purpose

A showroom has two product systems today: the B2B catalog (`public.products`, used by quotation requests, offers and saved products) and the Marketplace (`marketplace_products`). The owner wants one product, entered once and reused, like the gallery.

## Current decision

1. **One product.** `marketplace_products` is the product. The legacy `public.products` and what hangs off it are folded into it in later steps and then removed (no data is carried over: the old rows are test data).
2. **Admin approval, then B2B automatically.** A new product is `pending`. A moderator approves or rejects it with the EXISTING product review (the same tick and cross, preset messages and owner notification used for images); `review_status` only records the outcome: approving leaves it approved once no image is waiting, rejecting the last live image sets it to rejected until it is approved again; rejecting one of several images changes nothing. An approved product is visible to B2B buyers with no further step. The seller can hide, show or archive it afterwards (`b2b_visible`, `marketplace_seller_b2b_visibility_set`). "Visible to B2B" has one definition: `app.marketplace_product_b2b_visible`.
3. **The Marketplace is a choice.** Listing a product in the Marketplace stays the existing publish step, picked by the seller from products already in the catalog. Price, the quantity shown and delivery belong to that listing. B2B pages show no price.
4. **Warehouses separate the quantities.** Each stock location has `channel_use`: `b2b`, `b2c` or `both` (existing rows: `both`). The Marketplace counts and reserves only `b2c` and `both` stock (`app.marketplace_variant_available` and both checkout paths). Each active branch gets a location on first use, and the seller can add more (`marketplace_seller_locations_list`, `marketplace_seller_location_save`). A location holding stock cannot be switched off.
5. **One classification.** The product's type comes from the Marketplace product types. The legacy `product_categories` goes away with the legacy table.

## Rationale

One entry for the seller, one place to correct a product, and stock that cannot be sold twice because each channel draws from its own locations.

## Scope

Migrations `20261209150001` and `20261209160001` and their contracts. Existing Marketplace behaviour is unchanged: current products are approved if published, locations are `both`.

## Step 2 (migration `20261209170001`)

The B2B side reads the unified product: `b2b_catalog_products` (approved, visible, not archived, live seller), `rfq_items.marketplace_product_id` with `add_rfq_item` accepting a unified product of the RFQ's supplier, and a shortlist for unified products (`marketplace_saved_products`, save/unsave/list). Legacy readers and references stay for the independent publishers (owner decision 2026-12-09: independent publishers are deferred and keep their tables). No price appears anywhere on this side. Images of B2B-only products are not served to buyers yet.

## Step 3 (migration `20261209180001`)

Images of B2B-visible products. A third, narrower door on the PRIVATE read path: a signed-in buyer reads a verified image of a product that B2B can see (`app.marketplace_b2b_image_visible`, added to `app.marketplace_media_can_read` by a guarded patch), and `b2b_product_images` lists them. The public door is unchanged: an anonymous visitor still sees only what the Marketplace publishes. Hiding or archiving a product, or suspending its seller, closes the door on the next request.

## Step 4 (migration `20261209190001`)

One product form for every business. Catalog writes (product, images, files, PDF, warranty, units, stock, gallery, media upload) need an active organization with catalog permission, not an approved Marketplace seller: the Marketplace still needs the seller account and a priced variant to PUBLISH. The variant price is optional (a B2B product has none); a published product cannot lose its price. The B2B audience ("who may see it", the classification B2B buyers use) lives on the unified product (`marketplace_product_audiences`, `marketplace_seller_product_audiences_set`) and every buyer-facing B2B read honours it through `app.marketplace_product_b2b_visible_to_viewer`: the catalog reader, RFQ items, the shortlist and the image door. A product with no audience is visible to its own team only.

## What is deferred

Offers (their items will name the unified product; owner decision), the frontend pages for the new readers; the unified "My products" form and the pick-from-catalog screen; the warehouse screen; requiring `approved` before a Marketplace listing; the audience ("who may see it") model on the unified product; dropping the legacy tables and screens (separate PR, needs the owner's approval of what is removed).
