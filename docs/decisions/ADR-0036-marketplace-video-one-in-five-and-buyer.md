# ADR-0036 — Marketplace product video: one in five slots, and the buyer player (slice 3a)

- Status: Accepted (owner answers, 2026-12-08). Code, tests and a migration; **nothing applied to any hosted database.**
- Builds on: `20261123160002_marketplace_product_video.sql` (video on the HLS pipeline, admin review), ADR-0034, ADR-0035.

## Decisions

1. **Keeps the admin review (owner).** A buyer sees a video only after an admin approved it; a rename sends it back to review (existing rule).
2. **One video, inside five media slots (owner).** A product has five media in all: five images, or four images and one video. `app.marketplace_video_free_slot` offers slot 1 only (the old "up to 3 videos" rule is retired for new uploads; existing rows are untouched).
3. **One guard for all entry points.** `app.marketplace_media_slots_guard` (BEFORE INSERT trigger on `marketplace_product_images` and on `media_videos` for the Marketplace scope) refuses a new live row when the product already holds five live media (images not rejected or deleting, videos not deleted), raising `mp:too_many_images`. It also closes a gap: the gallery attach had only the 30-row bound.
4. **Buyer delivery.** `media_edge_video` treats an approved Marketplace video of a published product of a public seller (`app.marketplace_seller_is_public`, so the open switch counts) as public: the media Worker serves it without a ticket. `marketplace_public_video(slug)` (service role only) gives the product page the video to show; the page renders it with the existing HLS player.
5. **Seller UI.** The video upload form is hidden once the product has a video; the copy says one video, one of five slots.

## Deferred (slice 3b)

Video in the gallery (a Video tab, one stored video shared by several products, owned by the gallery). Today a video belongs to the product it was uploaded for; sharing needs the video decoupled from a single product (link table, review that follows the file, delete warning). Also: admin gallery count, product link with copy button, per-type delivery areas, the merge of the two product systems, hosted apply.

## Not verified

pgTAP (191 changed, new checks E5a–E5g) and the replaced edge function run only in CI; no browser check of the player or the product page; the permission contract was derived by hand.
