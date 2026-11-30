# Marketplace exchange notice and return notes: gated PRODUCTION plan (269 -> 271) - 2026-11-30

Status: **prepared, not applied. Nothing on Production has changed.** Production (`kkpkgjrweysgvhvkhzun`) is at 269. Every step below that writes needs the owner's own GO. The restore-verified 269 snapshot is pinned (`aladdin-production-20261130T155446Z`).

## Purpose

Bring Production to what Acceptance has: the two migrations Acceptance applied on 2026-11-30, then the frontend from the same `main` commit.

## Current decision

- Plan name **`prod-return-notes`** in `scripts/hosted-db/acceptance-gate.mjs` (target `production`): **269 (`20261129130001`) -> 271 (`20261130090001`)**, 2 migrations, one plain push, never `--include-all`. It is the Acceptance plans `marketplace-exchange-notice` and `marketplace-return-notes` combined: the pending list and the expected catalog changes (9 objects) come from those two plans in code.
- Permission contracts: before `20261129130001`, after `20261129130001` (no new function or grant).
- Order: database first, then the frontend.
- Recovery: a restore-verified Production snapshot taken at **269 or later** (mandatory) plus two pinned forward-fixes (section "Rollback and recovery").

## Rationale

- One plan instead of two: a plain push sends every unapplied local migration, so a `269 -> 270` push from current `main` is impossible.
- Release rule of 2026-11-28 (owner): Production gets what Acceptance has; problems found later are fixed on Acceptance first.
- F30, F32, F33, F34, F41 and F42 were retested on Acceptance on 2026-11-30 and passed; the limits of that retest are in the [test log](MARKETPLACE_ACCEPTANCE_TEST_LOG.md).

## Scope

| Migration | What changes | Live before any new frontend? |
|---|---|---|
| `20261129170001` exchange notice ([Acceptance plan](MARKETPLACE_EXCHANGE_NOTICE_ACCEPTANCE_PLAN_20261130.md)) | 1 function replaced, 1 `CHECK` constraint, 1 notification template (40 -> 41) | **Yes:** the buyer is told the replacement was handed over |
| `20261130090001` return notes ([Acceptance plan](MARKETPLACE_RETURN_NOTES_ACCEPTANCE_PLAN_20261130.md)) | 6 functions replaced, 1 `CHECK` constraint, 6 ready admin messages added (35 -> 41), variables and default texts of 11 return templates | **Yes:** both sides get the new notice texts; a showroom has no complaint after its own rejection |

No table, column, new function, grant, backup script, secret or storage changes. Notifications already sent keep their text.

### Production, read live on 2026-11-30 (read-only)

| Item | Value |
|---|---|
| Migrations | 269, latest `20261129130001` |
| Definitions to be changed | 7 functions (with their grants), 2 constraints and all 14 return templates match the scratch pre-state |
| Both "pre" smoke facts | all pass (40 templates; none of the new objects) |
| Ready messages / exchange notices / exchanged returns / returns rejected by a showroom | 35 / 0 / 0 / 0 |
| Marketplace orders and returns (audit about 15:31Z) | 0 and 0 |

## Before the apply

| # | Condition | Who |
|---|---|---|
| C1 | **Done 2026-11-30:** a backup taken at 269 and its restore test, both passed (see below) | owner |
| C2 | **Done:** the snapshot is pinned in `PRODUCTION_RESTORE_VERIFIED_SNAPSHOTS` | agent |
| C3 | The PR carrying this plan is merged | owner |
| C4 | `main` holds no migration newer than `20261130090001`. **PR #296 is not merged** (it also needs its migrations renumbered). Otherwise `drift` refuses until a new plan covers it | owner (merge order) |
| C5 | No backup or restore test is running | owner / agent (read-only) |
| C6 | The frontend rollback version is read from the live Worker and written down. Last recorded upload: `f9702fdd-991f-4353-8ab8-492615ef43c6` from `6b9a91e7`; which version is **serving** was not confirmed | owner |
| C7 | Timing: recommended after the timer test T40 on Acceptance passes (`MP-000018`, expiry 2026-12-02T14:55Z). The complaint tests T21-T27 and T50, T52 are also still open. The owner decides | owner |
| C8 | The snapshot is still recent enough for the owner. If much was written since 15:54Z on 2026-11-30, take a new backup, restore-test it and pin it first | owner |

**The snapshot.** Pinned: `aladdin-production-20261130T155446Z` (backup run `46455578128`, restore run `46457408419`, `RESULT: PASS`, sha256 `0caeac12380a06268c94f99e07ea41b50bf6bc29989076ff384194b246abb143`, schema fingerprint exact, 234 tables / 34065 rows exact, 1364 media files with 21 of 21 samples restored, 269 migrations; the ledger on Production shows both runs succeeded).

**A restore loses everything written after the snapshot.**

PR #316 (F43, admin template variable names, frontend and records only) is not required. To include it in this release, merge it and deploy it to Acceptance first.

## Apply checklist (nothing here has been executed)

PowerShell, from `D:\projects\aladdin-acc-apply`, on `main` equal to `origin/main` with a clean tree. Use Git Bash by its full path: plain `bash` is WSL and has no Node.

1. Preflight, read-only:
   ```powershell
   & "C:\Program Files\Git\bin\bash.exe" scripts/hosted-db/production-preflight.sh prod-return-notes
   ```
   Expected: HEAD = `origin/main`, `drift` ok, 269 applied, exactly the 2 pending, plain push, history guard passes.
2. Apply, at a quiet hour (the post check fails if the number of storage objects or media location rows changes during the push), on an explicit GO, with the pinned snapshot:
   ```powershell
   & "C:\Program Files\Git\bin\bash.exe" scripts/hosted-db/production-apply.sh --plan prod-return-notes --sha (git rev-parse origin/main) --backup-label aladdin-production-20261130T155446Z
   ```
   Hidden password prompt; read-only pre-checks (history, dry run, function permissions, counts, structure, catalog fingerprint, both "pre" smokes); typed `APPLY prod-return-notes TO PRODUCTION`; push; then history 271, permissions `20261129130001`, counts, structure, catalog diff = exactly the plan's list, both "post" smokes. Expected end: `PASS`. Row-count notes for the new rows (`notification_templates` 40 -> 41, ready messages 35 -> 41) are expected; they are information, not failures.
   If the push stops midway: do not retry. Read `supabase migration list --linked`, then decide recovery.
3. Frontend upload, **after** the database: workflow `cloudflare-production.yml`, `stage = frontend-upload`, `media_mode = match-live`, from the same commit. The new version serves 0%. Then:
   ```powershell
   node frontend/scripts/check-cloudflare-production.mjs --verify-version VERSION_ID
   ```
4. Check on the 0% version (version override header, owner's account): the admin returns queue and the notification templates screen open; the two new admin ready-message groups are listed. **Look only; save nothing:** this is real data.
5. Promote by hand, on its own approval: `wrangler versions deploy <version id>@100% --env production`.
6. After the promotion: `/api/health`, `/`, `/market` and sign-in answer 200.
7. Record versions and results in `RUNTIME_STATE.md` and `AGENT_WORK_LOG.md` in the next PR.

**Between step 2 and step 5, do not edit ready messages in the admin notification templates screen.** The older frontend does not know the two new actions (F42): it shows such a message under another action, and saving would move it there. An edit would also block the return notes forward-fix.

### What the frontend release carries

Compared with the last uploaded Production commit `6b9a91e7`, 18 files under `frontend/`: the dark-theme fix for Marketplace pages and the request type on return pages (#310), the decision message field, the confirmation steps, the complaint button rule, the exchange wording and the ready-message screen fix (#314). `frontend/wrangler.jsonc`, the production workflow and `edge/` are unchanged since that commit. Read the list again from the **serving** commit (C6) before uploading: if an older version is serving, the release carries more.

## Rollback and recovery

1. **Frontend first:** `wrangler rollback <recorded version> --env production`. The newer frontend asks for ready messages the return notes fix removes.
2. **Forward-fix** (owner GO, as a **new migration**, never the SQL editor). Pick only what is needed:

   | Need | What goes in the new migration |
   |---|---|
   | Undo the return notes only (exchange notice stays) | `forward-fix/marketplace-return-notes-restore-previous.sql` |
   | Undo the exchange notice only (return notes stay) | `forward-fix/marketplace-exchange-notice-restore-previous-with-return-notes.sql` |
   | Undo both | **one** migration: `marketplace-return-notes-restore-previous.sql` first, then `marketplace-exchange-notice-restore-previous-with-return-notes.sql` |
   | The push stopped after the first migration | `marketplace-exchange-notice-restore-previous-with-return-notes.sql` |

   **Undo both in one migration.** Once any recovery or later migration is recorded in the history, both files refuse; after that, undoing needs a new reviewed migration. Do not use `marketplace-exchange-notice-restore-previous.sql` (the Acceptance file) here: it refuses because it counts the return notes migration as later.
   Each part can also be blocked by use: the return notes fix once a new ready message was added or edited or one of the 11 templates was edited; the exchange fix once a replacement notice was sent or its template was edited. Check these **before** writing the migration and include only the file that can run: each file commits on its own.
3. **Restore the pinned snapshot:** the last resort. Everything written after it is lost.

## What is deferred

- The open Acceptance tests (C7) and PR #316 on Acceptance.
- After the apply: one backup and restore test at 271, pinned for the next Production plan.

## Consequences

- The database behaviour reaches Production buyers and sellers as soon as the database step passes, before the new frontend.
- After the first replacement notice is sent, the exchange part can no longer be undone by its forward-fix.
- `prod-notes-backup-console` and older plans can no longer run from `main`.
- PR #296 can be merged after the apply (with renumbered migrations) and then needs its own Production plan.

## Evidence: what is verified

- `node --test scripts/*.test.mjs scripts/hosted-db/*.test.mjs`: 644 tests, 642 pass, 2 skipped, 0 fail (includes `return-notes-prod-plan.test.mjs`).
- `return-notes-prod-scratch-proof.mjs` on a throwaway local database at 269: 24 checks OK. Both "pre" and "post" smokes; one push changes exactly the 9 listed objects; the two forward-fixes give back the pre-state (catalog, rows, function grants) after the full plan, as one recorded recovery migration and from the partly applied state; each half can be undone without the other (undoing the exchange half was compared ignoring the random id and insert time of the seeded ready messages); the refusal cases change nothing.
- Local rehearsal with the Supabase CLI 2.110.0 on that database: dry run listed exactly the 2 migrations, `db push` applied both (271), both "post" smokes pass.
- The Production reads in the table above.

## Evidence: what is NOT verified

- `production-preflight.sh` and `production-apply.sh` have not run against Production for this plan; Production's full function permission matrix and catalog were not compared.
- The current Production frontend on a 271 database, and the new frontend on Production. (The Acceptance runbook says the build from `0dc3643a` works with 270 and 271; Production's `6b9a91e7` is older than that build and was not checked.)
- Nothing in this plan was uploaded or deployed.

## Related files

[`BACKUP_CONSOLE_PRODUCTION_PLAN_20261130.md`](BACKUP_CONSOLE_PRODUCTION_PLAN_20261130.md) · [`RUNTIME_STATE.md`](RUNTIME_STATE.md) · [`acceptance-gate.mjs`](../../scripts/hosted-db/acceptance-gate.mjs) · [`production-apply.sh`](../../scripts/hosted-db/production-apply.sh) · [`production-preflight.sh`](../../scripts/hosted-db/production-preflight.sh) · [scratch proof](../../scripts/hosted-db/return-notes-prod-scratch-proof.mjs)
