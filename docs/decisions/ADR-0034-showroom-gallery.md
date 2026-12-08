# ADR-0034 — Showroom gallery (slice 1: images)

- Status: Accepted (owner request and approval, 2026-12-07). Code, tests and a migration; **nothing applied to any hosted database.**
- Builds on: ADR-0032 (uploads), `20261116100007_marketplace_image_removal_lifecycle.sql`.

## Purpose

The gallery is the showroom's library of files. A showroom uploads an image once (from a product form, or straight to the gallery) and reuses it in any of its Marketplace products. Every file shows its name, can be searched and selected, and is chosen from the product form ("Choose from the gallery") instead of being uploaded again.

## Decisions

1. **The gallery OWNS the file (owner decision, 2026-12-07).** A file lives in the gallery until the seller deletes it FROM THE GALLERY, whether it was uploaded from the gallery or from a product. Removing it from a product removes that product's row only. This replaces the earlier rule "the last product row deletes the bytes". New table `marketplace_gallery_files` (one row per stored file: organization, `object_key`, `display_name`, size, hash, `upload_state` awaiting_upload / confirmed / deleting; RLS on, no client grant). The confirm function of a product image adds its file to the gallery; the migration backfills every existing confirmed, not rejected image. Rows that no gallery file holds (legacy tests only) keep the old byte lifecycle.
2. **One stored file, several image rows (no extra storage).** Choosing a gallery file for a product inserts a `marketplace_product_images` row with the SAME `object_key` (`marketplace_seller_image_attach(product, file)`): the product keeps its own order, main image and alt text; the file counts once toward the quota (the quota is per stored key). The row keeps a verified file's review state (else `pending`) and the uploader as `created_by`. The unique index on `object_key` became unique per `(product_id, object_key)`.
3. **Bytes are deleted only when nothing holds them.** `app.marketplace_key_held(key)` = a live product row OR a live gallery file. The release trigger forgets a product row at once while the key is held; `can_delete`, `cleanup_rows` and `marketplace_media_retire` consult it; a per-key advisory lock serialises removals and attaches. `marketplace_seller_image_remove` returns an empty key for a forgotten row so the client skips the byte steps.
4. **Delete from the gallery, with a warning.** The gallery page selects files (one by one or all), lists the affected products, and on confirmation calls `marketplace_gallery_file_remove` (removes every product row through the normal removal rules, marks the file `deleting`, returns the key); the server then deletes the bytes and `marketplace_gallery_file_remove_finalize` forgets the file. A product that showed four images shows three; the storage is freed. A published product left without a publishable image leaves the shelf (existing rule).
5. **Upload straight to the gallery (no product).** A new upload place in the central `marketplace` namespace (ADR-0032 checklist): `marketplace_gallery_file_request_upload` (key `org/file/file.ext`, same shape as an image key; caps: 10 awaiting uploads and a 2000-file safety bound, both lifted by `app.upload_exempt`; no private hourly or storage quota, the central reservation applies the admin settings; stale awaiting files withdrawn after an hour), grant via `authorizeMediaUpload`, confirm via `verifyPendingMedia` + `marketplace_gallery_file_confirm_upload`, abandon in `media_upload_abandon`, cleanup/retire/metadata/can_upload/can_read/can_delete extended. The browser sends bytes only to the grant.
6. **Moderation follows the bytes.** When a moderator rejects a row, every other row showing the file is rejected with the same reason (next main image, moderation event, shelf rule) and the gallery file is retired; the rejected-image purge forgets retired files once their bytes are confirmed deleted.
7. **Names:** `display_name` (<= 200 characters), the uploaded file name unless renamed; naming (by gallery file or by product image) names the file and every row showing it. Never shown to buyers.
8. **Access:** the gallery functions require `app.marketplace_can_manage_catalog(org)`; writes require `app.marketplace_assert_seller_writer(org)` and only same-organization files. Search matches the name and the Arabic or English name of any product showing the file; typed `%` `_` `\` are literal. Page size <= 100.
9. **Pages:** `/showroom/marketplace/gallery` (upload, search, rename, select, delete everywhere) and the picker dialog in the product form (new and saved products).

## Deferred (next slices)

- PDF (a separate product section, a gallery tab, buyer display, admin size limit) and video (existing HLS pipeline; owner rule: 5 media slots per product = 5 images, or 4 images + 1 video; the older "up to 3 videos" database rule must be aligned then).
- Admin settings for the gallery size (the 2000-file cap is a constant for now).
- The other product table (`products` / `product_images`) and the merge of the two product systems.
- Hosted apply: the migration is not in the Acceptance gate plan yet.

## Not verified

pgTAP `466_showroom_gallery_test.sql` (57 checks) was written but never run (no local database; CI is the authority). The triggers, the changed byte-deletion guards, the backfill, the replaced central functions and the empty-key removal path were never executed. Older suites 125, 126, 128, 139 and 163 now delete the gallery files after their confirms so they keep proving the legacy byte lifecycle; they were not run either. A mistake in these paths can leak bytes or delete a file another product still shows, so they must pass pgTAP on a clean replay before any hosted apply.
