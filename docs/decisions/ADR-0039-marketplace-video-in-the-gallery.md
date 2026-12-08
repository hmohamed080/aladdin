# ADR-0039 — Marketplace video in the gallery: the gallery owns it, products use it (slice 3b)

- Status: Accepted (owner answers, 2026-12-08). Code, tests and a migration; **nothing applied to any hosted database.**
- Builds on: ADR-0036 (one video in five slots, buyer player), ADR-0034/0035 (gallery files shared by products).

## Decisions

1. **The gallery owns the video.** A Marketplace video (`media_videos`, scope `marketplace`) belongs to the seller organization, not to a product: `marketplace_product_id` and `slot` are null. It stays until it is deleted from the gallery, and deleting it removes it from every product that used it. No extra storage: one file, many products.
2. **Products use it through a link.** `marketplace_product_videos` has one row per product (so a product still has one video, inside its five media slots) and many products per video. Existing videos were copied into it by the migration.
3. **One review per file (owner: the admin review stays).** A buyer sees a video only after an admin approved it, once, wherever it is used; a rename sends it back to review. The reviewer queue (`admin_marketplace_video_queue`) lists videos, with the number of products using each. The old product-keyed readers still work through the link.
4. **Buyer delivery.** `media_edge_video` and `marketplace_public_video` admit an approved ready video that is linked to a **published product of a public seller**, so it plays as soon as any product that uses it is live.
5. **Entry points.** The gallery's Video tab uploads without a product (`marketplace_gallery_video_begin`); the product page picks a gallery video (`marketplace_product_video_set`) or uploads a new one, which joins the gallery and is used on that product in one step (`video_upload_begin('marketplace', product, …)` keeps its signature). Taking it off a product (`marketplace_product_video_clear`) keeps it in the gallery.
6. **One guard for the five slots.** `app.marketplace_media_slots_guard` now counts a product's images and its linked videos (released ones take no slot); it runs on the image insert and on the link insert. The old trigger on `media_videos` is dropped.

## Not verified

pgTAP (191: shape A7, the B/C/D adjustments and the new section G) and the three replaced functions run only in CI; the replaced `video_upload_begin` and `media_edge_video` are produced by a guarded patch of the live definition, which raises if the expected text is missing. No browser check of the Video tab, the product section or the reviewer page; the permission contract was derived by hand. The hosted gate plan (`scripts/hosted-db`) is not updated for this migration (deferred by the owner).

## Rejection notice

A rejected video notifies the seller's managers through the first product that used it; a video used by no product shows its rejection message in the gallery only.
