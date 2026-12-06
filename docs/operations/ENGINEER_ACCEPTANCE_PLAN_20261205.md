# Engineer account: Acceptance apply plan - 2026-12-05

Status: **draft. Not applied. Nothing on Acceptance or Production has changed.** The apply tooling is written but has never run against any database.

Proposed plan name: `engineer-account`. Acceptance (`nxossqhdfltcqdwvbewi`) **273 -> 281** migrations, one push **out of order** with `--include-all` (reviewed; see "Out-of-order apply").

## Purpose

Bring Acceptance to the database half of [PR #296](https://github.com/hmohamed080/aladdin/pull/296) so the owner can test the Engineer account before Production.

## Current decision

One plan for the eight pending migrations, applied before the frontend of the same commit is deployed to the preview.

## Rationale

The migrations are one feature and the last of the registration ones (`150007`) opens Engineer registration; applying part of them leaves a state no application build expects.

## Scope

| Migration | What changes |
|---|---|
| `20261205150001` | 3 new tables with policies (collections, entries, request context); new functions; replaces `app.viewer_product_audience`, `app.request_visible_to`, `public.purchase_request_save` |
| `20261205150002` | `public.profiles` altered (gender); 1 new function |
| `20261205150003` | 1 new table (known devices); session and device functions |
| `20261205150004` | 1 new view and its function (public profile routes) |
| `20261205150005` | renames `app.profile_completion` and creates the Engineer wrapper under that name |
| `20261205150006` | 1 new table (unavailable periods); 3 functions; `public.individual_save_professional` also accepts the `immediate` readiness |
| `20261205150007` | opens Engineer registration (`app.coming_soon_account_types`) |
| `20261205150008` | `app.reauth_target_normalize` replaced (the `email.change` receipt) |

Measured on GitHub on 2026-12-05 (`engineer-apply-proof`, head `ec389431`): the eight migrations apply on the 272 state (`main`'s, before `20261206090001`) and change 207 catalog objects; the job log holds the list.

## Out-of-order apply

Acceptance already holds `20261206090001` (`site_content`, open PR #345), which sorts after the eight Engineer versions that are on `main`. A plain push would be refused. Renumbering was tried (PR #348, closed): `migration-policy` treats every migration on `main` as immutable history, renames included. So the plan is flagged `outOfOrder` in `acceptance-gate.mjs`: preflight and apply use `db push --include-all`, and `migration-history-guard.mjs --allow-out-of-order` accepts exactly the eight versions and no others. Every other plan still refuses out-of-order history.

Blockers before the apply, in order:

1. ~~PR #345 merges first.~~ Done 2026-12-06 (`0f3ee655`): `main` now holds `20261206090001`, so there is no history drift.
2. ~~Permission contracts.~~ Done 2026-12-06: the post check uses `supabase/permissions/20261206090001.json` (the Engineer contract plus the thirteen site content functions, passed the CI clean replay in PR #345); the pre check uses `scripts/hosted-db/pre-contracts/engineer-account-pre.json` (Acceptance today: site content applied, Engineer not).
3. Owner GO for each step below.

## Recovery

Not function-only: new tables and an altered table. So **a fresh restore-verified Acceptance snapshot at 273 or more migrations is required** before the apply.

- First choice is the two forward-fix files (close registration, restore profile completion), as in the [rollback plan](ENGINEER_RELEASE_ROLLBACK_PLAN_20261129.md). New tables and columns stay; they may hold data.
- Rehearsed on GitHub the same day: they give back the registration gate and profile completion exactly (body, grants, comment).
- They do **not** put back six other existing functions. Read on 2026-12-05 against `main`'s callers (code reading, the old build was not run on them):
  - `purchase_request_save`: individual audience now also resolves an onboarded Engineer; other accounts resolve as before. It already carries `main`'s `VC001` conflict code.
  - `viewer_product_audience`: same Engineer-only fallback.
  - `app.request_visible_to`: only requests with chosen showrooms are narrowed; keeping this after a rollback keeps their privacy.
  - `individual_save_professional`: accepts one more readiness value, nothing removed.
  - `app.reauth_target_normalize`: accepts one more operation (`email.change`).
  - `account_password_confirm`: comment only.
- Restoring the snapshot is the last step, only on the owner's decision.

## Blocking work (in order, each its own change)

1. **Measure the catalog changes and rehearse the forward-fixes on a throwaway database.** Earlier plans did this with a local container; the owner does not want Docker on their machine (2026-12-05). Agreed 2026-12-05: it runs on GitHub (`.github/workflows/engineer-apply-proof.yml`, `scripts/hosted-db/engineer-account-scratch-proof.mjs`); read its result before relying on it.
2. **Written (2026-12-05):** the `engineer-account` entry in `scripts/hosted-db/acceptance-gate.mjs` (measured object list, permission contract before and after, forward-fix sha256), `engineer-account-smoke.sql`/`.mjs`, and the plan name in `acceptance-preflight.sh` and `acceptance-apply.sh`. Static tests only: neither the smoke SQL nor the apply scripts have run for this plan. The object list was measured on a CI database, so a different hosted key would stop the apply at its catalog check.
3. Merge. **`acceptance-apply.sh` runs only from `origin/main`**, so PR #296 and the tooling must be on `main` before the apply.
4. **Done 2026-12-06:** snapshot `aladdin-acceptance-20261206T015522Z` (273 migrations) passed its restore test (run 47630420021: PASS) and is pinned in `RESTORE_VERIFIED_SNAPSHOTS`. It is a recovery point only until Acceptance changes again; take a new one if more data matters.

## Consequence of step 3

After the merge, any frontend built from `main` carries the Engineer code. Until Production has its own plan and apply, **no Production frontend release from `main`**.

## Ordered checklist (not executable until the blocking work is done)

Each step needs the owner's GO.

1. Read only: Acceptance at 273 / `20261206090001`, exactly the eight versions pending.
2. Preflight with the `engineer-account` plan.
3. Apply, then the `post` smoke and the permission check against contract `20261205150008`.
4. Deploy the preview frontend of the applied commit **immediately** (review marker in `150005`).
5. Compare the hosted "Change email address" template with `supabase/templates/email_change.html`; "Secure email change" and "Confirm email" stay ON.
6. Owner test: Engineer registration and account pages; email change with both codes in each order, and with one code only; the Engineer pages' appearance after the 2026-12-05 theme change.
7. Rehearse one frontend rollback and both forward-fix files, then decide about Production.

## What is deferred

The Production plan, and the landing pages' "coming soon" Engineer wording.

## Consequences

Acceptance gains tables that stay even if the feature is rolled back. Engineer accounts created during testing stay.

## Evidence and what is NOT verified

- Read only on Acceptance, 2026-12-06: 273 migrations, latest `20261206090001` (`site_content`, from open PR #345, not on `main`); on 2026-12-05 it was 272 / `20261205090001`; closed account types `end_consumer`, `engineer`, `contractor`; no Engineer user or onboarding row.
- Not verified: the old build against the six functions above, a backup, any apply.

## Related files

[Rollback plan](ENGINEER_RELEASE_ROLLBACK_PLAN_20261129.md) · [Runtime state](RUNTIME_STATE.md) · `scripts/hosted-db/acceptance-gate.mjs`
