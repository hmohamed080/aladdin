# Admin users directory location: gated PRODUCTION plan (271 -> 272) - 2026-12-05

Status: **applied on 2026-12-05** (history 272) and frontend `667c183a` promoted to 100% the same day; see [Runtime State](RUNTIME_STATE.md). The text below is the plan as prepared. Testing a 0% version also needs it added to the deployment at 0% (`wrangler versions deploy LIVE@100% NEW@0% --env production`).

## Purpose

Bring Production to what Acceptance has: migration `20261205090001`, then the frontend from the same `main` commit. Sample and test data are **not** copied, and `NEXT_PUBLIC_MARKETPLACE_DEMO` stays off Production.

## Plan

- **`prod-admin-users-location`** in `scripts/hosted-db/acceptance-gate.mjs` (target `production`): 271 (`20261130090001`) -> 272 (`20261205090001`), one plain push.
- Change: `public.admin_users_directory` is replaced (same signature and grants). No table, data, grant, secret or storage change. Permission contract before and after: `20261129130001`.
- Recovery: a restore-verified Production snapshot taken at 271 or later, plus `forward-fix/admin-users-location-restore-previous.sql` (as a new migration, owner GO; refuses after any later migration).

## The snapshot

Pinned: `aladdin-production-20261205T030940Z` (daily backup run `47471592621`, restore run `47527345113`, `RESULT: PASS`, schema fingerprint exact, 234 tables / 34346 rows exact, 1380 media files with 21 of 21 samples restored, 271 migrations). Taken 03:09Z on 2026-12-05: **a restore loses everything written after it.**

## Apply checklist (nothing here has been executed)

PowerShell, from a clean checkout equal to `origin/main`.

1. Preflight, read-only:
   ```powershell
   & "C:\Program Files\Git\bin\bash.exe" scripts/hosted-db/production-preflight.sh prod-admin-users-location
   ```
2. Apply, on an explicit GO:
   ```powershell
   & "C:\Program Files\Git\bin\bash.exe" scripts/hosted-db/production-apply.sh --plan prod-admin-users-location --sha (git rev-parse origin/main) --backup-label aladdin-production-20261205T030940Z
   ```
3. Frontend upload, after the database: workflow `cloudflare-production.yml`, `stage = frontend-upload`, `media_mode = match-live`. The new version serves 0%. Verify:
   ```powershell
   node frontend/scripts/check-cloudflare-production.mjs --verify-version VERSION_ID
   ```
4. Check the 0% version with the version override header, then promote on its own approval: `wrangler versions deploy VERSION_ID@100% --env production`.
5. Frontend rollback: `wrangler rollback bc0b381b-d438-44bc-8341-36948ede50bf --env production` (serving at 100% on 2026-12-05 13:34Z; read it again before promoting).

The deployed and the new frontend both work with and without this migration (the page treats the new field as optional).

## Evidence: what is verified

- Plan tests (`admin-users-location-prod-plan.test.mjs`): the migration holds one function replacement; the forward-fix carries the `20261122090001` definition verbatim.
- Read-only on 2026-12-05: the md5 of that body equals Production's live function body; the md5 of the `20261205090001` body equals Acceptance's. Every other function of `public` and `app` (1096) is equal on both apart from whitespace, with equal grants.

## Evidence: what is NOT verified

- No scratch-database proof (the owner's machine no longer runs a local stack): the expected catalog change is derived from the single statement and enforced by the catalog diff after the push.
- `production-preflight.sh` and `production-apply.sh` have not run for this plan.
- The forward-fix was not executed anywhere.

## Related files

[`MARKETPLACE_RETURN_NOTES_PRODUCTION_PLAN_20261130.md`](MARKETPLACE_RETURN_NOTES_PRODUCTION_PLAN_20261130.md) · [`RUNTIME_STATE.md`](RUNTIME_STATE.md) · [`acceptance-gate.mjs`](../../scripts/hosted-db/acceptance-gate.mjs)
