# Site media (picture upload for the page builder): gated Acceptance and Production plan - 2026-12-06

Status: **prepared, not applied. Nothing on Acceptance or Production has changed**, no bucket, secret or Worker was touched. Every step that writes needs the owner's own GO. The gate plans `site-media` (Acceptance) and `prod-site-content-media` (Production) are in `scripts/hosted-db/acceptance-gate.mjs` (PR #353); their `changed` lists were measured on a CI runner, not written by hand. Design: [ADR-0033](../decisions/ADR-0033-site-media-upload.md).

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

Measured on a clean replay (workflow `site-media-apply-proof`, run 47660968570, database reset to Production's 272 / `20261205090001`, then the eight Engineer migrations, `20261206090001`, `20261206120001`): this migration changes **36** catalog objects (the table with its 13 columns, 10 constraints, trigger and 3 indexes, plus the 8 functions above); the Production push of both migrations changes **99** (the site content tables, sequences and functions are added to the 36).

## Order and conflicts (settled in the gate)

1. **Acceptance: ONE plan, `engineer-site-media` (273 -> 282).** The first version of this plan said "`engineer-account` first, then `site-media`". The owner's preflight on 2026-12-06 proved that cannot run: `20261206120001` is on `main`, so it is **pending on Acceptance together with the eight Engineer migrations** (`20261205150001`-`150008`, older than Acceptance's latest `20261206090001`), the dry run of `engineer-account` lists nine and its gate refuses (it also demands that every pending version be older than the latest applied). `engineer-site-media` pushes all nine in one `--include-all` push: the eight are out of order, `20261206120001` is the declared in-order tail (`inOrderTail`), and the history ends at 282 / `20261206120001`. The permission contracts are cumulative, so the pre-contract is `engineer-account`'s and the post-contract is `site-media`'s. `engineer-account` and `site-media` stay in the gate but do not pass on Acceptance from today's `main` (nine pending; `site-media` also refuses at 273). The pinned restore-verified snapshot `aladdin-acceptance-20261206T015522Z` is at 273, so it satisfies the recovery gate; a snapshot taken after the push is a separate matter.
2. **Production order.** Production is at 271 / `20261130090001`; `prod-admin-users-location` takes it to 272 / `20261205090001`. A plain push applies every pending migration, so a push on 272 would also take the eight Engineer migrations (they sort before these two). `prod-site-content-media` therefore starts at **280 / `20261205150008`** and pushes exactly `20261206090001` and `20261206120001`. **There is no Production plan for the Engineer migrations yet**; until one is applied the gate refuses (the dry run would list ten). That plan is not part of this change.
3. **Snapshots.** Both plans need a fresh restore-verified snapshot (new tables). The pinned ones are older than the plans (Acceptance 273, Production 271), so the recovery gate refuses today; pin a new label only after its restore test reports `RESULT: PASS` (Acceptance at >= 273 before `engineer-site-media`, Production at >= 280).
4. **Recovery is a forward-fix, with the snapshot as the backstop.** `scripts/hosted-db/forward-fix/site-media-remove.sql` (pinned by sha256 in the gate, rehearsed on the CI runner) puts `app.site_content_check` back to its `20261206090001` body (same text, immutable again), drops the six functions, the trigger function and `public.site_media`. It refuses, changing nothing, after a later migration, while `public.site_media` holds **any** row, while a page names a `/site-media/` picture, or while another function uses one of these objects. Bytes already in the bucket are not touched. Roll the frontend back first and keep `SITE_MEDIA_UPLOAD_ENABLED="false"`. It is the only forward-fix of **both** plans: on Production it undoes the second migration only. The first (`20261206090001`: three tables, thirteen functions) has no function-only undo and is undone only by the snapshot.
5. **Rehearsed, on a clean replay:** the fix refuses while a row exists (message names the count) and then changes nothing; after the row is removed it restores exactly the `20261206090001` catalog (catalog diff empty; md5 of every function definition, ACL and comment equal) and a second run still passes.

## Before any apply (read-only)

- `supabase db push --linked --dry-run` lists exactly the expected migration(s) (Acceptance: one; Production: two). The gate (`acceptance-preflight.sh site-media`, `production-preflight.sh prod-site-content-media`) checks this, the counts 281 and 280, and refuses `--include-all`.
- A fresh restore-verified snapshot of the target (the existing Admin/CI backup path).
- Confirm the Acceptance S3 credential can write `aladdin-acceptance-site-media`: `node frontend/scripts/check-r2-credential-scope.mjs` (the same check the media plans use). Uploading cannot work on Acceptance until this passes.

## Acceptance

1. Merge the PR into its base chain and then to `main` as the owner decides; hosted applies run only from `origin/main`.
2. With a restore-verified snapshot at >= 273 pinned: `bash scripts/hosted-db/acceptance-preflight.sh engineer-site-media`, then `acceptance-apply.sh --plan engineer-site-media --sha <origin/main sha> --backup-label <label>` (owner GO; run it with Git Bash, not WSL).
3. Deploy the frontend of the same commit to the preview. `wrangler.jsonc` already sets `R2_SITE_BUCKET=aladdin-acceptance-site-media` and `SITE_MEDIA_UPLOAD_ENABLED=true` for the preview.
4. Check, as a Super Admin: upload a PNG, a JPG and a WebP at `/admin/site-content/media`; each appears at the top of the library with its name; choose one in an image field of the Marketplace home draft, save, preview, publish; open `/market` signed out and confirm the picture shows; confirm the library shows "Used by a page" and no Delete for it; unpublish and discard, then delete it. Refused on purpose: a `.png` that is really text, a GIF, a file over 5 MB, and an Administrator who only has `site_content.view` (upload and delete must answer forbidden).
5. Read-only after: `select status, count(*) from public.site_media group by 1;`, and the bucket listing shows one object per ready row under `site/shared/`.

## Production

- **Not before:** (0) the Engineer migrations are applied to Production and a snapshot at >= 280 is restore-verified and pinned, (a) the independent backup covers `aladdin-site-media` and a restore of it has passed, (b) `20261206090001` and `20261206120001` are applied, (c) the owner's GO.
- The migration alone changes no page and no behaviour. The upload stays off because `wrangler.jsonc` carries `SITE_MEDIA_UPLOAD_ENABLED="false"` for Production; turning it on is a separate commit and a frontend release, so that it can be reviewed and rolled back on its own.
- The Production S3 credential must reach `aladdin-site-media` (the provisioning table already lists it); verify with the scope check before the switch.

## Rollback

- Frontend: the previous Worker version (the new routes simply stop answering; pages that named an uploaded picture would show a missing picture, so unpublish those pages first).
- Database: forward-fix `site-media-remove.sql` (new table; see "Order and conflicts" 4). Do not drop `public.site_media` while any published page names a `/site-media/` path; the file refuses then and while any row exists.

## Evidence: what is verified

Gate: `scripts/hosted-db/site-media-plan.test.mjs` and the whole `scripts/hosted-db/*.test.mjs` suite (577 tests); on a real PostgreSQL replay (CI run 47660968570) the migrations apply and the forward-fix is rehearsed (see above). Unit tests for the upload pipeline, the library service, both routes, the image-path rule, the environment switch and the library component; `tsc --noEmit` and eslint on the touched files. See the work-log entry for the numbers.

## Evidence: what is NOT verified

- The SQL did run on a real PostgreSQL replay in CI (apply, `changed` measurement, forward-fix), but **no pgTAP test or functional test of the upload functions was run**; the permission contract check (`supabase-rls` on the PR) is the other check.
- Nothing hosted was read or changed: the Acceptance and Production history counts (281 and 280) are the plans' assumptions about the state after the Engineer plans, not readings.
- No object was ever written to or read from a real bucket; the S3 calls are exercised only against mocks. Whether the Acceptance credential reaches the site bucket is unknown.
- Not tried in a browser: the library, the upload, `next/image` serving `/site-media/...` through the Worker image optimiser, and the cache behaviour of the new route.
