# Legacy product removal list (ADR-0042) - FOR OWNER APPROVAL

Status: **proposal, nothing is deleted.** Prepared 2026-12-09 on `feat/unified-product-b2b-catalog` (PR #387). Row counts on Acceptance/Production were NOT read (no hosted access in this session); every database item below needs a count check before its migration is written.

Rule: a legacy item goes only when (1) nothing reads or writes it, (2) its data is migrated or the owner says it is disposable, (3) it ships in its own PR, after the unified PRs (#384, #385, #387) are merged and applied.

## A. Frontend code - removable after #387 merges (no data involved)

Each file's remaining importers must be re-checked with `grep` in the removal PR; the list below is from a loose search and may over-include.

| Item | Why it is now dead |
|---|---|
| `features/commerce/catalog-product-detail.tsx` | No importer left; `/b2b/catalog/[id]` and the showroom detail use `UnifiedProductDetail`. |
| `features/commerce/catalog-grid.tsx`, `features/commerce/saved-grid.tsx` | Legacy grids; `/b2b/catalog` and `/b2b/saved` use `UnifiedCatalogResults`. Check the engineer/showroom legacy paths first. |
| `features/showroom-shell/catalog/catalog-results.tsx`, `catalog-data.ts`, `server/actions/catalog-feed.ts`, `server/actions/saved-feed.ts` | Legacy showroom/B2B feed; replaced by `unified-catalog-*` and `b2b-unified-feed`. `home.tsx` still imports `catalog-data` - move that first. |
| `server/queries/commerce.ts`: `listCatalog`, `listSavedProductsPage`, `savedCategoryCounts`, `savedProductIds`, `getCatalogProduct` | Still used by `b2b/rfqs/[rfqId]`, the RFQ-new fallback, the engineer request fallback and search. Remove only after those paths stop falling back to legacy. |
| `catalog-params.ts` legacy category parsing | Already free-form key; confirm nothing imports the old canonical list for catalog filtering. |

## B. Must STAY (independent publishers and history)

| Item | Reason |
|---|---|
| `products`, `product_images`, `product_prices`, `product_audiences`, `product_image_grants`, `media_videos` (product videos) | Independent publishers (no organization) keep them until the user-owner PR (owner decision 2026-12-09). |
| `product_offers`, `product_offer_items.product_id` side, `product_offer_audiences` | Legacy offers of independents. |
| `rfq_items.product_id`, `quotation` / order lines referencing `products` | Historical RFQs, quotes and orders point at legacy products; deleting breaks history. They can only be dropped after an archive/migration decision. |
| Publisher model (`app.*publisher*`, `products_enforce_publisher`) | Still the ownership model of legacy products. |

## C. Needs an owner decision before any removal

1. **Organization-owned legacy products that were never migrated.** A migration copied them to `marketplace_products`? Not done in this series (unified products are entered once in "My products"). Decide: ask each seller to re-enter, or run a one-shot copy, or keep them read-only.
2. **`saved_products` (legacy shortlist)** - its unified twin is `saved_marketplace_products`. Decide: migrate saved rows for products that were re-entered, or drop them.
3. **Legacy offers of organizations** - they reference legacy products. Decide: let them expire naturally, convert, or delete.
4. **Legacy RFQ-new fallback and engineer request fallback** - remove once (1) is decided.
5. **`b2b_catalog_products` / old B2B catalog RPCs** (`catalog_products`, `listCatalog` backing views) - removable after A and C1.

## D. Proposed order

1. Merge #384, #385, #387; apply migrations to Acceptance in one shot; verify in the browser.
2. Count legacy rows per table on Acceptance, then Production (read-only queries), and fill section C with real numbers.
3. PR "legacy frontend removal" (section A) - code only, reversible.
4. PR "user-owner for independent publishers" (separate decision), then retire section B tables in a later, owner-approved migration.

Nothing in this list is approved until the owner marks it here.
