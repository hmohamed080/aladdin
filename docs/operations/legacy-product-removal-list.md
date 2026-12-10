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
| `rfq_items.product_id`, `quotation` / order lines referencing `products` | Historical RFQs, quotes and orders point at legacy products. `rfq_items.product_id` is `on delete set null` and snapshots name/unit, so RFQ history survives a product delete; quotation and order lines must be checked the same way before any delete. Row counts: `docs/operations/legacy-product-counts.sql` (read-only). |
| Publisher model (`app.*publisher*`, `products_enforce_publisher`) | Still the ownership model of legacy products. |

## C. Owner decisions (2026-12-09)

1. **Organization-owned legacy products never migrated: the seller re-enters them** in "My products" (no copy script). Once sellers have had time to do so, the legacy rows of ORGANIZATION-owned products are removable (independent publishers' rows are not - section B).
2. **`saved_products` (legacy shortlist): DELETE** (table rows; the unified twin `saved_marketplace_products` replaces it).
3. **Legacy offers of ORGANIZATIONS: DELETE** (`product_offers` + items + audiences of organization publishers; independents' offers stay - section B).
4. Follow-ups that now unblock: remove the legacy RFQ-new fallback, the engineer request fallback and the legacy RFQ detail path (section A) once the rows in 1 are gone.
5. `b2b_catalog_products` / old B2B catalog RPCs: removable after A and C1.

Before any of these deletions ships: the migration must (a) show per-table row counts on Acceptance/Production in its PR, (b) restrict deletes to organization-owned rows (`organization_id is not null`), (c) be irreversible, so it needs a fresh owner confirmation with those counts, and a backup/export noted in the PR. Historical RFQ items, quotations and orders that point at legacy products are NOT covered by these decisions and stay (section B).

## D. Proposed order

1. Merge #384, #385, #387; apply migrations to Acceptance in one shot; verify in the browser.
2. Count legacy rows per table on Acceptance, then Production (read-only queries), and fill section C with real numbers.
3. PR "legacy frontend removal" (section A) - code only, reversible.
4. PR "user-owner for independent publishers" (separate decision), then retire section B tables in a later, owner-approved migration.

Approved so far: section C items 1-3 (as decisions; the deletions themselves still need counts and a final confirmation).
