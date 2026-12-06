# Site media (picture upload for the page builder): gated Acceptance and Production plan - 2026-12-06

Status: **prepared, not applied. Nothing on Acceptance or Production has changed**, no bucket, secret or Worker was touched. Every step that writes needs the owner's own GO. Design: [ADR-0033](../decisions/ADR-0033-site-media-upload.md).

## Purpose

Bring the database and the Workers to what the picture-upload code needs: migration `20261206120001_site_media.sql` (one table, six functions, one function replaced), then the frontend of the same commit.

## What the migration does

| Object | Change |
|---|---|
| `public.site_media` | new table, RLS on, no grant, no policy |
| `app.site_media_guard()` | new trigger function (no hard delete of a recorded picture, immutable identity) |
| `public.admin_site_media_prepare(text,text)`, `_finalize(uuid,integer,text)`, `_abandon(uuid)`, `_list()`, `_delete(uuid,text)` | new, `authenticated` only, each checks `site_content.manage` (list: view or manage) |
| `public.site_media_public(uuid)` | new, `anon` and `authenticated`; the one new public RPC |
| `app.site_content_check(text,jsonb)` | **replaced**, same signature and grants; adds "a picture named on the page must be ready" and is no longer `immutable` |

It changes no page: nothing names an uploaded picture until an Admin publishes one. Permission contract: `supabase/permissions/20261206120001.json` (the CI gate on a clean replay is the authority; it was derived by hand, because no local database was available).

## Order and conflicts to settle first

1. The migration needs `20261206090001` (site content), which **Acceptance already holds** and Production may not. Production therefore takes `20261206090001` and `20261206120001` together, in one plain push.
2. The Engineer migrations are numbered `20261206150001`-`150008`. A plain push refuses a migration that sorts before the latest applied one, so **apply this plan to Acceptance before the `engineer-account` plan**, or renumber this migration after `150008` (then also its contract file).
3. Permission contracts are cumulative. `20261206150001.json` was built on `20261206090001.json` and does not hold the seven functions above. Whichever branch merges second must add them to its own contract, or the gate on a clean replay fails.
4. `scripts/hosted-db/acceptance-gate.mjs` has **no `PLANS` entry for this migration** (nor for `20261206090001`). It is not added here because the gate's plan list and `pendingDrift` tests are being changed by the Engineer plan work; adding a second entry now would conflict. The entry to write when that settles: Acceptance plan `site-media` (pending `["20261206120001"]`, preContract `20261206090001`, postContract `20261206120001`, changed = the seven functions above plus `app.site_content_check`, `public.site_media` and prefixes `site_media`), then `prod-site-content-media` (pending `["20261206090001","20261206120001"]`). Recovery: not function-only (a new table) so a restore-verified snapshot is required before Production; the forward-fix restores the `20261206090001` body of `app.site_content_check` and drops the new functions, refusing when `public.site_media` holds any row.

## Before any apply (read-only)

- `supabase db push --linked --dry-run` lists exactly the expected migration(s).
- A fresh restore-verified snapshot of the target (the existing Admin/CI backup path).
- Confirm the Acceptance S3 credential can write `aladdin-acceptance-site-media`: `node frontend/scripts/check-r2-credential-scope.mjs` (the same check the media plans use). Uploading cannot work on Acceptance until this passes.

## Acceptance

1. Merge the PR into its base chain and then to `main` as the owner decides; hosted applies run only from `origin/main`.
2. Apply the migration through the gated Acceptance scripts once the plan entry exists (owner GO).
3. Deploy the frontend of the same commit to the preview. `wrangler.jsonc` already sets `R2_SITE_BUCKET=aladdin-acceptance-site-media` and `SITE_MEDIA_UPLOAD_ENABLED=true` for the preview.
4. Check, as a Super Admin: upload a PNG, a JPG and a WebP at `/admin/site-content/media`; each appears at the top of the library with its name; choose one in an image field of the Marketplace home draft, save, preview, publish; open `/market` signed out and confirm the picture shows; confirm the library shows "Used by a page" and no Delete for it; unpublish and discard, then delete it. Refused on purpose: a `.png` that is really text, a GIF, a file over 5 MB, and an Administrator who only has `site_content.view` (upload and delete must answer forbidden).
5. Read-only after: `select status, count(*) from public.site_media group by 1;`, and the bucket listing shows one object per ready row under `site/shared/`.

## Production

- **Not before:** (a) the independent backup covers `aladdin-site-media` and a restore of it has passed, (b) `20261206090001` and `20261206120001` are applied, (c) the owner's GO.
- The migration alone changes no page and no behaviour. The upload stays off because `wrangler.jsonc` carries `SITE_MEDIA_UPLOAD_ENABLED="false"` for Production; turning it on is a separate commit and a frontend release, so that it can be reviewed and rolled back on its own.
- The Production S3 credential must reach `aladdin-site-media` (the provisioning table already lists it); verify with the scope check before the switch.

## Rollback

- Frontend: the previous Worker version (the new routes simply stop answering; pages that named an uploaded picture would show a missing picture, so unpublish those pages first).
- Database: forward-fix only (new table). Do not drop `public.site_media` while any published page names a `/site-media/` path.

## Evidence: what is verified

Unit tests for the upload pipeline, the library service, both routes, the image-path rule, the environment switch and the library component; `tsc --noEmit` and eslint on the touched files. See the work-log entry for the numbers.

## Evidence: what is NOT verified

- **The SQL has not run on a real PostgreSQL with the repository's schema** (no Docker locally, no hosted access). No pgTAP test was written or run for it; the CI replay and the permission gate are the first real check.
- No object was ever written to or read from a real bucket; the S3 calls are exercised only against mocks. Whether the Acceptance credential reaches the site bucket is unknown.
- Not tried in a browser: the library, the upload, `next/image` serving `/site-media/...` through the Worker image optimiser, and the cache behaviour of the new route.
