# Backups console and Marketplace notes: gated PRODUCTION plan (267 -> 269) - 2026-11-30

Status: **prepared, not applied. Nothing on Production has changed.** Production (`kkpkgjrweysgvhvkhzun`) is at 267. Every step below that writes needs the owner's own GO.

## Purpose

Bring Production to what Acceptance has: the two migrations Acceptance applied on 2026-11-29, then the frontend from the same `main` commit.

## Current decision

- Plan name **`prod-notes-backup-console`** in `scripts/hosted-db/acceptance-gate.mjs` (target `production`): **267 (`20261128150001`) -> 269 (`20261129130001`)**, 2 migrations, one plain push, never `--include-all`. It is the Acceptance plans `marketplace-notes` and `backup-console` combined: the pending list and the expected catalog changes (9 objects) come from those two plans in code.
- Permission contracts: before `20261128150001`, after `20261129130001`.
- Order: database first, then the frontend.
- Recovery: a restore-verified Production snapshot taken at **267 or later** (mandatory) plus two pinned forward-fixes (section "Rollback and recovery").

## Rationale

- One plan instead of two: a plain push sends every unapplied local migration, so a `267 -> 268` push from current `main` is impossible.
- Release rule of 2026-11-28 (owner): Production gets what Acceptance has; problems found later are fixed on Acceptance first.

## Scope

| Migration | What changes | Live before any new frontend? |
|---|---|---|
| `20261129090001` marketplace notes ([Acceptance plan](MARKETPLACE_NOTES_ACCEPTANCE_PLAN_20261129.md)) | 4 functions replaced, 1 new internal helper, 1 `CHECK` constraint, 1 notification template (39 -> 40). No existing row is rewritten | **Yes:** no payment complaint after a final admin return decision; a cancelled return notifies the showroom; the tracking number in order notifications has its label |
| `20261129130001` backup console ([Acceptance plan](BACKUP_CONSOLE_ACCEPTANCE_PLAN_20261129.md)) | 3 new functions (paged run history, the Production On/Off switch, schedule save). Nothing existing changes | No: only the new page calls them |

No table, column, backup script, secret or backup storage changes. The backup workflows in `hmohamed080/aladdin-backups` need no change for this plan.

### Production, read live on 2026-11-30 (read-only)

| Item | Value |
|---|---|
| Migrations | 267, latest `20261128150001` |
| `marketplace-notes` "pre" smoke facts | all pass (39 templates; none of the new objects) |
| `backup-console` "pre" smoke facts | all pass (bound to the `production` backup environment, 1 settings row, none of the 3 new functions) |
| Backup history | 30 runs, 11 of them skipped checks |
| Returns with a final admin decision | 0 |
| Saved backup settings (08:22Z) | 01:30 Cairo; Production switch **on**; monthly restore test on; version 3; no run unfinished |

## Before the apply

| # | Condition | Who |
|---|---|---|
| C1 | The PR carrying this plan is merged | owner |
| C2 | **PR #296 and PR #310 are not merged**, and `main` holds no other migration newer than `20261129130001`. #296 adds `20261129160001`-`20261129160008`, #310 adds `20261129170001`. If one is on `main`, `drift` refuses until a new plan covers it | owner (merge order) |
| C3 | No backup or restore test is running | owner / agent (read-only) |
| C4 | The frontend rollback version is read from the live Worker and written down (last recorded as serving: `09d37006-dd2f-4bd8-95c7-c80a13ae089a`) | owner |
| C5 | The snapshot below is still recent enough for the owner. **A restore loses everything written after it.** If not, take a new backup, restore-test it, and pin it first | owner |

**The snapshot.** Pinned: `aladdin-production-20261129T105528Z` (backup run `46254615776`, restore run `46255281480`, `RESULT: PASS`, sha256 `8e9da92de52c3cdc1bed6ede44fce5a79ebbb94b42994dd3f063e59a0deade02`, schema fingerprint exact, 234 tables / 33738 rows exact, 1361 media files with 21 of 21 samples restored, 267 migrations; the ledger on Production shows both runs succeeded). The newer backup `aladdin-production-20261130T041736Z` (267) has **not** been restore-tested and is not pinned.

## Apply checklist (nothing here has been executed)

PowerShell, from `D:\projects\aladdin-acc-apply`, on `main` equal to `origin/main` with a clean tree. Use Git Bash by its full path: plain `bash` is WSL and has no Node.

1. Preflight, read-only:
   ```powershell
   & "C:\Program Files\Git\bin\bash.exe" scripts/hosted-db/production-preflight.sh prod-notes-backup-console
   ```
   Expected: HEAD = `origin/main`, `drift` ok, 267 applied, exactly the 2 pending, plain push, history guard passes.
2. Apply, at a quiet hour (the post check fails if the number of storage objects or media location rows changes during the push), on an explicit GO:
   ```powershell
   & "C:\Program Files\Git\bin\bash.exe" scripts/hosted-db/production-apply.sh --plan prod-notes-backup-console --sha (git rev-parse origin/main) --backup-label aladdin-production-20261129T105528Z
   ```
   Hidden password prompt; read-only pre-checks (history, dry run, function permissions, counts, structure, catalog fingerprint, both "pre" smokes); typed `APPLY prod-notes-backup-console TO PRODUCTION`; push; then history 269, permissions `20261129130001`, counts, structure, catalog diff = exactly the plan's list, both "post" smokes. Expected end: `PASS`. The row-count note `notification_templates: 39 -> 40` is expected.
   If the push stops midway: do not retry. Read `supabase migration list --linked`, then decide recovery.
3. Frontend upload, **after** the database: workflow `cloudflare-production.yml`, `stage = frontend-upload`, `media_mode = match-live`, from the same commit. The new version serves 0%. Then:
   ```powershell
   node frontend/scripts/check-cloudflare-production.mjs --verify-version <version id>
   ```
   This compares the three media flags only. `frontend/wrangler.jsonc` and the production workflow are unchanged since the released commit `de4fd758`.
4. Check on the 0% version (version override header, owner's account): `/admin/backups` opens; the environment says Production; the switch shows **on**; the history shows 20 rows and pages. **Do not touch the switch or save the schedule as a test:** this is the real Production schedule.
5. Promote by hand, on its own approval: `wrangler versions deploy <version id>@100% --env production`.
6. After the promotion: `/api/health`, `/`, `/market` and sign-in answer 200; anonymous requests to `/admin/backups` are redirected; the next scheduled backup is recorded as succeeded.
7. Record versions and results in `RUNTIME_STATE.md` and `AGENT_WORK_LOG.md` in the next PR.

### What the frontend release carries

Everything on `main` since `de4fd758`, which Acceptance already serves: the backups console (#284, #311), the tracking-number label and return notes (#300), upload-failure logging (#303), the seller delivery warning (#304), failed uploads on the verification page (#305) and the checkout address fix (#307). Read the list again from `git log de4fd758..origin/main` before uploading.

### What changes for the owner on the new Backups page

- A Production **On/Off** switch. It will show **on**. Turning it off asks "are you sure" and stops the scheduled Production backups. No password, phrase or reason.
- Saving the schedule no longer asks for a password or reason; a save that would stop something asks first.
- Running a Production backup or restore test by hand **still** asks for the password and a reason.
- Unchanged: the time a scheduled backup actually starts. It still depends on the GitHub schedule and can be hours late (2026-11-30: scheduled 01:30, requested 06:16 Cairo). The on-time scheduler is separate work.

## Rollback and recovery

1. **Frontend first:** `wrangler rollback <recorded version> --env production`. The previous frontend works at 267 and at 269.
2. **Forward-fix** (owner GO, as a **new migration**, never the SQL editor). Pick only what is needed:

   | Need | What goes in the new migration |
   |---|---|
   | Undo the backup console only (frontend rolled back first) | `forward-fix/backup-console-remove.sql` |
   | Undo the Marketplace notes only (console stays) | `forward-fix/marketplace-notes-restore-previous-with-backup-console.sql` |
   | Undo both | **one** migration: `backup-console-remove.sql` first, then `marketplace-notes-restore-previous-with-backup-console.sql` |
   | The push stopped after the first migration | `marketplace-notes-restore-previous-with-backup-console.sql` |

   **Undo both in one migration.** Once any recovery or later migration is recorded in the history, both files refuse; after that, undoing needs a new reviewed migration. Do not use `marketplace-notes-restore-previous.sql` (the Acceptance file) here: it refuses because it counts the backup console migration as later.
   The notes fix also refuses, changing nothing, once a notification of the new kind exists, once the new template was edited or once another function uses the helper. When both files run together and the notes part refuses, check what the first part did before doing anything else: each file commits on its own.
3. **Restore the pinned snapshot:** the last resort. Everything written after it is lost.

## What is deferred

- The on-time backup scheduler (design step 4), notification settings (design step 3) and the one-week Acceptance trial.
- A restore test of a newer 267 backup, unless the owner wants a fresher recovery point (C5).
- After the apply: one backup and restore test at 269, pinned for the next Production plan.

## Consequences

- After the apply the permission contract is `20261129130001`, and `prod-marketplace-orders` and older plans can no longer run from `main`.
- PR #296 and PR #310 can be merged after the apply; each then needs its own Production plan.
- The Marketplace notes behaviour reaches Production buyers and sellers as soon as the database step passes, before the new frontend.

## Evidence: what is verified

- `node --test scripts/*.test.mjs scripts/hosted-db/*.test.mjs`: 588 tests, 586 pass, 2 skipped, 0 fail (includes `backup-console-prod-plan.test.mjs`).
- `backup-console-prod-scratch-proof.mjs` on a throwaway local database at 267: 18 checks OK. Both "pre" and "post" smokes; one push changes exactly the 9 listed objects; the two forward-fixes give back the pre-state (catalog, rows, function grants) after the full plan, as one recorded recovery migration and from the partly applied state; each half can be undone without the other; the refusal cases change nothing.
- Local rehearsal with the Supabase CLI 2.110.0: history list and dry run accepted by the gate and history guard; `db push` of both files; post gate, structure and count checks, catalog diff, both smokes. Function permissions: 1093 = `20261128150001` before and 1097 = `20261129130001` after (run through `psql`, because local `db query` accepts only one statement per file).
- The two "pre" smoke queries run read-only on Production, judged by this plan's code: all pass.

## Evidence: what is NOT verified

- `production-preflight.sh` and `production-apply.sh` have not run against Production for this plan; Production's function permissions were not compared today.
- The previous Production frontend on 269 and the new frontend on Production.
- Nothing in this plan was uploaded or deployed.

## Related files

[`MARKETPLACE_ORDERS_PRODUCTION_PLAN_20261128.md`](MARKETPLACE_ORDERS_PRODUCTION_PLAN_20261128.md) · [`BACKUP_ADMIN_CONTROL_DESIGN.md`](BACKUP_ADMIN_CONTROL_DESIGN.md) · [`RUNTIME_STATE.md`](RUNTIME_STATE.md) · [`acceptance-gate.mjs`](../../scripts/hosted-db/acceptance-gate.mjs) · [`production-apply.sh`](../../scripts/hosted-db/production-apply.sh) · [`production-preflight.sh`](../../scripts/hosted-db/production-preflight.sh) · [scratch proof](../../scripts/hosted-db/backup-console-prod-scratch-proof.mjs)
