# Engineer account, site content and site media: gated PRODUCTION plan (272 -> 282) - 2026-12-07

Status: **prepared, not applied. Nothing on Production has changed.** Production (`kkpkgjrweysgvhvkhzun`) is at 272, latest `20261205090001`. Every step below that writes needs the owner's own GO, and the Production snapshot `aladdin-production-20261207T011500Z` (272, restore PASS) is pinned, so the gate accepts that label.

## Purpose

Bring Production to what Acceptance has had since 2026-12-06: the Engineer account (PR #296), the site content store behind the Admin page builder (PR #345) and site media (PR #352). Sample and test data are **not** copied.

## Plan

- **`prod-engineer-site-media`** in `scripts/hosted-db/acceptance-gate.mjs` (target `production`): 272 (`20261205090001`) -> 282 (`20261206120001`), ONE plain push of ten migrations: `20261205150001`..`08` (Engineer), `20261206090001` (site content), `20261206120001` (site media).
- **One plan, not two.** `main` carries all ten, so the dry run lists ten. A plan for the Engineer migrations alone, or `prod-site-content-media` (280 -> 282) on top of them, is refused by the gate (the lapse of the first Acceptance order, 2026-12-06). `prod-site-content-media` stays in the file for a Production that already holds the Engineer migrations; at 272 it is refused.
- **No `--include-all`.** Unlike Acceptance, every pending version sorts after Production's latest.
- Changes: new tables (`engineer_collections`, `engineer_collection_entries`, `engineer_request_context`, `known_devices`, `profile_unavailable_periods`, `site_pages`, `site_page_versions`, `site_page_events`, `site_media`), a column (`profiles.gender`), a view, functions replaced or added, and the Engineer registration gate opened. Permission contract: `20261129130001` before, `20261206120001` after.
- **Hosted default ACL (read-only on Production, 2026-12-07):** the default ACL of `postgres` in `public` gives `postgres` only (as on Acceptance), so `service_role` gets nothing on the new tables. The catalog diff therefore expects `changed` without the 88 CI-only `service_role` grants (`hostedExpected`), exactly as the Acceptance run of 2026-12-06 showed.
- Recovery: a restore-verified **Production** snapshot taken at 272 or later, plus the pinned forward-fixes `engineer-registration-gate`, `engineer-completion` and `site-media`. The migrations that create tables and the site content migration have **no function-only undo**: after them only the snapshot restores, and **a restore loses everything written after it.**

## The snapshot (pinned 2026-12-07)

`aladdin-production-20261207T011500Z`: backup run 47727688772, restore run 47810245070, 272 migrations, 234 tables, 34671 rows; the restore test reported `RESULT: PASS` (fingerprint, row counts and R2 inventory exact; 1380 files, 21/21 sampled; site bucket empty). It is pinned in `PRODUCTION_RESTORE_VERIFIED_SNAPSHOTS`. The earlier `aladdin-production-20261205T030940Z` has 271 migrations and is refused for this plan.

**A restore to it loses everything written to Production after 01:14Z on 2026-12-07.** If Production has meaningful activity before the apply, take and restore-test a fresher backup and pin that one instead. The media bucket `aladdin-site-media` is empty today, but check that the backup coverage lists it before the first upload is enabled.

## Apply checklist (nothing here has been executed)

PowerShell, from a clean checkout equal to `origin/main`, with Git Bash (the scripts need `node` on the PATH).

1. Preflight, read-only:
   ```powershell
   & "C:\Program Files\Git\bin\bash.exe" scripts/hosted-db/production-preflight.sh prod-engineer-site-media
   ```
2. Apply, on an explicit GO and with the pinned snapshot label:
   ```powershell
   & "C:\Program Files\Git\bin\bash.exe" scripts/hosted-db/production-apply.sh --plan prod-engineer-site-media --sha (git rev-parse origin/main) --backup-label aladdin-production-20261207T011500Z
   ```
   It runs the read-only `engineer-account-smoke.sql` before and after, checks the permission contracts, and ends with a catalog diff limited to the plan's objects.
3. Frontend upload, after the database: workflow `cloudflare-production.yml`, `stage = frontend-upload`, `media_mode = match-live`. The new version serves 0% but is **outside the deployment**, so the version override header is ignored (Cloudflare: an override only selects a version that is in the current deployment). To test it first, add it at 0%: `wrangler versions deploy <live id>@100% <new id>@0% --env production --yes`, then send the header, then promote on its own approval. `SITE_MEDIA_UPLOAD_ENABLED` was `"false"` until 2026-12-07 and is switched by a separate commit and release (`wrangler.jsonc`).
4. Frontend rollback: `wrangler rollback <previous version> --env production` (read the live version again before promoting).

## Evidence: what is verified

- Plan tests (`prod-engineer-site-media-plan.test.mjs`): the plan facts; the gate passes Production as read on 2026-12-07 (272, ten pending, dry run of ten); it refuses the Acceptance target, another history, a missing or extra migration; `prod-site-content-media` and an Engineer-only dry run are refused at 272; the post check wants 282; recovery refuses without a Production snapshot at >= 272; `changed` is the union of the two measured lists and `hostedExpected` removes exactly the 88 CI-only grants; the smoke judges before and after; the Production scripts know the plan, the Acceptance scripts do not.
- Read-only on Production, 2026-12-07 (Supabase connector): 272 applied, latest `20261205090001`, none of the new tables exist, default ACL as above.
- The same ten migrations ran on Acceptance on 2026-12-06 (`engineer-site-media`): history 282, 1133 functions match the contract, six new tables empty, the real upload test passed on the stable preview on 2026-12-07.

## Evidence: what is NOT verified

- Four `service_role` SELECT entries stay in the hosted expectation (the new view `profile_public_routes` and `profiles.gender`); they matched on Acceptance. They depend on `service_role` privileges that older tables such as `profiles` have on that database: **not read on Production**. If the catalog diff after the push reports them missing, the cause is that read, not the plan.
- `changed` was **not measured as one run** on a scratch database (union of two measured lists); the catalog diff after the push enforces it. Site content tables (`site_pages` ...) were measured on top of the Engineer migrations only.
- `production-preflight.sh` and `production-apply.sh` have not run for this plan, and the Production smoke has not run.
- Whether the frontend now live on Production works against the new database before the new frontend is promoted (the Engineer migrations replace profile completion and open the Engineer registration): not checked. Promote the new frontend right after the push.
- The forward-fixes were not executed anywhere against Production's data.
- The R2 credential scope of Production's key (`aladdin-production-app`) was not probed (the probe is owner-run).

## Related files

[`SITE_MEDIA_ACCEPTANCE_PRODUCTION_PLAN_20261206.md`](SITE_MEDIA_ACCEPTANCE_PRODUCTION_PLAN_20261206.md) · [`ADMIN_USERS_LOCATION_PRODUCTION_PLAN_20261205.md`](ADMIN_USERS_LOCATION_PRODUCTION_PLAN_20261205.md) · [`RUNTIME_STATE.md`](RUNTIME_STATE.md) · [`acceptance-gate.mjs`](../../scripts/hosted-db/acceptance-gate.mjs)
