# ADR-0033 — Admin picture upload for the page builder

- Status: Accepted (owner request and approval of the work and its migration, 2026-12-06). Code, tests and a migration; **nothing applied to any hosted database, no bucket changed, no Worker deployed.**
- Builds on: ADR-0032 (uploads), `docs/database/site-content.md` (pages and the media library), `docs/operations/r2/PRODUCTION_R2_PROVISIONING_PREP_20261111.md` (the site bucket).

## Purpose

An Admin with `site_content.manage` uploads a picture (PNG, JPG or WebP) from the media library at `/admin/site-content/media` or from any image field of the builder. It appears beside the bundled pictures, can be chosen for a section, and the page shows it to visitors.

## What exists today (read 2026-12-06, read-only)

- Both site buckets exist in the Cloudflare account: `aladdin-acceptance-site-media` (since 2026-11-08) and `aladdin-site-media` (since 2026-11-11). Neither has a public domain or CORS rule; both are pinned in `environment-manifest.ts` and `wrangler.jsonc`.
- Before this change **no code wrote to a site bucket**. The key scheme (`site/shared/<uuid>/original.<ext>`) and the bucket guard existed, the Acceptance Worker did not even carry `R2_SITE_BUCKET`, and the Production backup rule in the R2 prep file says: *a site-media writer must not ship before that bucket is covered by the independent backup*.
- Not verifiable from the repository: whether the Acceptance S3 credential reaches `aladdin-acceptance-site-media`, and whether the Production backup job covers `aladdin-site-media`.

## Decisions

1. **Where the bytes live:** the site bucket only, under `site/shared/<id>/original.<png|jpg|webp>`. Never the private user-media bucket, never the repository.
2. **Where the facts live:** table `public.site_media` (id, key, content type, size, sha256, optional name `label`, status `pending|ready|deleted`, uploader, timestamps, who deleted it and why). RLS on, no grant, no policy; access only through `SECURITY DEFINER` functions. A recorded picture is never hard-deleted: deleting marks it `deleted` and keeps the row.
3. **Authorisation, twice:** the route handler requires a signed-in same-origin request, and every database function calls `app.site_content_require(true)` (`site_content.manage`) before it reserves, confirms, abandons or deletes. The reservation (`admin_site_media_prepare`) happens **before any byte is decoded or written**, so a caller without the permission never reaches the bucket. Listing needs `site_content.view` or `manage`.
4. **Real type and size, server side:** the declared type only chooses what the bytes must be; `verifyMediaBytes` decodes the file and refuses anything that is not exactly that format. The stored original is the picture **re-encoded** (sRGB, bounded edge, no metadata) by the existing image processor, so what is stored is never the uploaded file. Limit 5 MB; the database repeats it (`site_media_size_ck`).
5. **The upload is a route handler, not a Server Action:** `POST /api/admin/site-media`. A Server Action body is limited to 1 MB by default and raising that for every action in the app is the wrong trade. The handler does the same-origin check the action framework would, and the permission check stays in the database.
6. **ADR-0032:** a failed or refused upload frees its place at once (`admin_site_media_abandon`), a pending row stops counting after one hour inside the database, and the library has its own cap (300 pictures, 500 MB) because only a Super Admin uploads. Site media is **not** one of the per-user media namespaces, so it does not use `media_storage_reserve`; this is the one deliberate deviation from the ADR-0032 checklist and the reason is that those quotas are per user and organization.
7. **How a section refers to a picture:** the path `/site-media/<uuid>.<png|jpg|webp>`. It is added to `IMAGE_DIRECTORIES` (so `next.config.ts` lets `next/image` serve it) and `imageSrc` accepts exactly that shape and nothing else under that folder. A route (`app/site-media/[file]`) answers it: it looks the id up through `site_media_public` (anonymous, no session read, so a CDN may keep it), takes the key and type from the database, never from the URL, reads the object and answers with `immutable` caching and `nosniff`. The route skips the auth middleware because the file extension matches its static-asset rule.
8. **Pages and pictures stay consistent in the database:** `app.site_content_check` (used by save and publish) now refuses a page that names an uploaded picture that is not `ready`, with a shared row lock so a concurrent delete cannot slip between the check and the commit.
9. **Removal:** a picture that any draft or the published version of any page names cannot be deleted (`admin_site_media_delete` raises `23503`; the library shows "Used by a page" and offers no delete). Older, unpublished versions are not checked: restoring one that names a deleted picture shows a broken picture, which the editor sees at once. Deleting needs a reason (3–500 characters), marks the row, then removes the bytes; if byte removal fails the picture is already gone for everyone and the leftover object is unreachable.
10. **A switch per environment:** `SITE_MEDIA_UPLOAD_ENABLED` (default off; the schema also needs `R2_STORAGE_ENABLED` and `R2_SITE_BUCKET`, and in Production `R2_PRODUCTION_WRITES_APPROVED`). Acceptance is set on in `wrangler.jsonc`; **Production was committed `"false"`** until the backup rule above was met and the owner approved; **it was switched to `"true"` on 2026-12-07** (backup covers `aladdin-site-media`, the Production S3 credential passed the least-privilege probe). With the switch off the library still lists and serves existing pictures and says uploading is not on.

## Scope

New: migration `20261206120001_site_media.sql`, permission contract `20261206120001.json`, `server/storage/site-bucket.ts`, `server/site-media/`, `app/api/admin/site-media`, `app/site-media/[file]`, the library UI. Changed: `app.site_content_check` (same signature and grants), `image-directories.ts`, `lib/env/storage.ts`, `wrangler.jsonc`, `site-content.md`.

## What is deferred

- Alt text per picture (the section already has its own required alt text); renaming; replacing a picture's bytes; folders; video; picking several pictures at once.
- Resizing variants for pictures (the stored original is bounded to the same edge as other originals; `next/image` resizes on request).
- A scheduled cleanup of unreachable leftover objects.
- Wiring the `site-media` apply plan into `scripts/hosted-db/acceptance-gate.mjs` (see the plan document for why it waits).

## Consequences

- Uploaded pictures are public once a page shows them; before that only the unguessable id protects them. They carry no personal data by design (an Admin picks the files; metadata is stripped).
- A new Worker bundle path (`/site-media/*`) reads the site bucket; Production reads nothing until its switch is on and a picture exists.
- The Acceptance Worker needs the site bucket in its S3 credential scope before uploading works there.

## Related files

[`docs/database/site-content.md`](../database/site-content.md) · [`docs/operations/SITE_MEDIA_ACCEPTANCE_PRODUCTION_PLAN_20261206.md`](../operations/SITE_MEDIA_ACCEPTANCE_PRODUCTION_PLAN_20261206.md) · [`ADR-0032`](ADR-0032-upload-reservations-limits-exemptions.md)
