# ADR-0037 — Admin-set gallery size

- Status: Accepted (owner request, 2026-12-07; built 2026-12-08). Code, tests and a migration; **nothing applied to any hosted database.**
- Builds on: ADR-0034 (gallery), ADR-0032 (upload settings and exemptions).

## Decisions

1. **One setting.** `public.upload_limit_settings.gallery_max_files` (default 2000, between 10 and 20000) replaces the constant 2000 in `marketplace_gallery_file_request_upload`. It counts every live file of a showroom's gallery (images and PDFs, and the videos once they join the gallery); files being withdrawn do not count.
2. **Not the product limit.** The five media slots of one product (5 images, or 4 images + 1 video; ADR-0036) are a separate rule and do not change.
3. **Who and how.** A Super Admin with `media_limits.manage` changes it through `admin_upload_gallery_limit_set(max, reason)` (reason 3–500 characters, appended to `upload_limit_events` as `gallery_limit_changed`); an Administrator with `media_limits.view` only reads it (`admin_upload_limits_get` returns `gallery_max_files`). The admin page `/admin/media-limits` has the field under the upload allowances.
4. **Exemptions still lift it** (`app.upload_exempt`). The cap of ten awaiting uploads stays a constant.

## Not verified

pgTAP `410` (new checks F1–F8), the patched gallery request function and the hand-derived contract run only in CI; no browser check of the admin form.
