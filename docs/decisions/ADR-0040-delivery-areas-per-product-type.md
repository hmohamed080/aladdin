# ADR-0040 — Delivery areas per product type

- Status: Accepted (owner answers, 2026-12-09). Code, tests and a migration; **nothing applied to any hosted database.**
- Builds on: `20261116100012` (delivery rates), `20261123120001` (delivery terms), `20261123150001` (public catalog v2), `20261125100001` (checkout quote).

## Decisions

1. **Only the places vary by type.** A showroom keeps ONE price, duration and next-day option per place (`marketplace_delivery_rates`). A product type only narrows where it is delivered ("wallpaper to Cairo and Giza, tiles to Cairo only"). A type with no setting inherits all the showroom's places, so existing showrooms see no change.
2. **Mixed cart (owner).** The product type that is not delivered to the buyer's address blocks that seller's delivery: the cart and the checkout quote say the showroom does not deliver there (the existing `delivery_not_available`). Pickup and other showrooms are not affected; the buyer removes the blocked item or changes the address.
3. **Set on the existing Delivery areas screen (owner),** in a section "Delivery areas by product type": per type, "Only to these places" with the showroom's covered places as choices. Saving with none chosen is refused; switching back clears the exception.
4. **One rule, in one place.** `app.marketplace_type_delivers(seller, type, governorate, area)`: no rows for the type = true; otherwise a row for the governorate (whole governorate covers its areas) or the exact area. `app.marketplace_delivery_terms_for_type` turns an `available` answer into `not_available`. It is applied by guarded text patches to `marketplace_public_browse` (catalog), `marketplace_public_delivery` (product page), `marketplace_public_cart` (a showroom with a blocked item reports `not_available`) and `app.marketplace_checkout_quote` (the address is refused); each patch raises when its expected text is missing.
5. **Table.** `marketplace_delivery_type_areas`, no client write grant; written only by `marketplace_seller_delivery_type_areas_save`, which requires each place to lie inside the showroom's covered places. A place the showroom later stops covering stays harmless: the showroom-level terms already say not available.

## Not verified

pgTAP 469 and the four guarded patches run only in CI; the checkout quote branch (the buyer's saved address) has no pgTAP check and no browser check; the permission contract was derived by hand. The cart shows a blocked showroom through the existing "not available" state without a per-item message.
