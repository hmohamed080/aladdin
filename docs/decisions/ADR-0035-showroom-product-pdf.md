# ADR-0035 — Showroom product PDF (slice 2 of the gallery)

- Status: Accepted (owner request and approval, 2026-12-08). Code, tests and a migration; **nothing applied to any hosted database.**
- Builds on: ADR-0034 (gallery), ADR-0032 (uploads).

## Purpose

A showroom can attach one optional PDF (catalogue, datasheet) to a Marketplace product. It is separate from the five image/video slots, has its own section in the product form, is listed in the gallery under a PDF tab, and buyers open it from the product page.

## Decisions

1. **Same gallery, new kind.** `marketplace_gallery_files.kind` accepts `pdf` (mime `application/pdf`); the upload, confirm, rename, search, delete and abandon paths of ADR-0034 are reused. A PDF never takes an image slot.
2. **One PDF per product (owner).** Table `marketplace_product_pdfs (product_id primary key, file_id)`; choosing another replaces it. RLS on, no client grant. Deleting the file from the gallery removes the link.
3. **Admin size limit.** New `media_limits` kind `pdf` (place `marketplace`): default 10 MB, floor 100 KB, ceiling 25 MiB. It applies only to `application/pdf` in the `marketplace` namespace (reserve, attest, grant, verification); verification PDFs keep the image limit. The admin page `/admin/media-limits` has a PDF section. Honours `app.upload_exempt`; no private hourly or storage quota.
4. **Verified from bytes.** The existing content validation (pdf-lib: non-empty, not encrypted) runs before a PDF is confirmed.
5. **Visible at once (owner).** No admin review: a confirmed PDF of a published product of an enabled seller is public. `marketplace_public_pdf_ref(slug)` is service-role only; the byte proxy `/market/pdf/<slug>` is rate limited, `no-store`, `nosniff`, inline, and answers 404 for every refusal.
6. **Seller side.** `marketplace_seller_pdf_set/get/clear`; the seller opens their own PDF at `/showroom/marketplace/pdf/<fileId>`. `marketplace_seller_gallery_list` gained `p_kind` (default `image`).

## Deferred

Video (existing HLS pipeline; 5 slots = 5 images or 4 images + 1 video), admin gallery file count, product link with copy button, per-type delivery areas, merge of the two product systems, hosted apply (not in the gate plan yet).

## Not verified

pgTAP `467_showroom_product_pdf_test.sql`, the replaced functions and the hand-derived contract run only in CI; no browser check of the PDF section, the gallery tab or the buyer link.
