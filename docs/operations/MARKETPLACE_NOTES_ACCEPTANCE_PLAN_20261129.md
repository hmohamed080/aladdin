# Marketplace test notes: gated Acceptance apply plan - 2026-11-29

Status: **APPLIED to Acceptance on 2026-11-29**, frontend deployed and retested ([runtime state](RUNTIME_STATE.md)). The text below is the plan as prepared. Production (`kkpkgjrweysgvhvkhzun`) is not part of this plan.

Plan name: **`marketplace-notes`** (pinned in `scripts/hosted-db/acceptance-gate.mjs`). Acceptance **267 -> 268** migrations, plain push, no `--include-all`.

## Purpose

Bring Acceptance up to the database behaviour the 2026-11-29 test notes need ([test log](MARKETPLACE_ACCEPTANCE_TEST_LOG.md): F31, F35, F37).

## Current decision

One plan for the one pending migration, applied before the frontend of the same commit is deployed. F36 (pickup choice in the cart) is frontend only and arrives with that deploy.

## Rationale

The notification texts, the cancellation notice and the refusal of a complaint after a final decision live in the database.

## Scope

| Migration | What changes |
|---|---|
| `20261129090001` | the shipping notification labels the tracking number; the showroom is told when the buyer cancels a return; no complaint after an admin rejection or an admin decision on a partial amount |

Measured on a scratch replay: **6 objects** - 4 functions replaced, 1 internal helper added (`app.marketplace_return_decision_final`, no API role), 1 CHECK constraint re-created with one more value; plus 1 notification template row. No table, column, grant or existing row.

## Recovery

No fresh backup is required: no existing row is rewritten. The recovery is `scripts/hosted-db/forward-fix/marketplace-notes-restore-previous.sql` (sha256 pinned in the gate). It restores the 4 definitions and the constraint, drops the helper and deletes the new template. It **refuses, changing nothing**, if a later migration is applied, once a notification of the new kind exists, once the template was edited, or once another function uses the helper. Notifications written in the meantime keep their text.

So after the first buyer cancels a return, this forward-fix can no longer run; undoing then needs a new reviewed migration.

## Before the apply

- The PR carrying this plan is merged; no newer migration is on `main` (otherwise the preflight refuses).
- No frontend rollback is needed: the deployed build works with 267 and with 268.

## Ordered checklist (not yet executed)

PowerShell, from the real clone `D:\projects\aladdin-acc-apply` (not a git worktree), on `main` equal to `origin/main` with a clean tree. Run the scripts with Git Bash by its full path: plain `bash` opens WSL, which has no `node`.

1. Update the clone:

   ```powershell
   cd D:\projects\aladdin-acc-apply; git switch main; git pull --ff-only; pnpm install --frozen-lockfile
   ```

2. Preflight, read-only (owner GO):

   ```powershell
   & "C:\Program Files\Git\bin\bash.exe" scripts/hosted-db/acceptance-preflight.sh marketplace-notes
   ```

   Expected: 267 applied, exactly `20261129090001` pending, history guard passes.

3. Apply (owner GO, hidden password prompt, typed confirmation `APPLY marketplace-notes TO ACCEPTANCE`):

   ```powershell
   & "C:\Program Files\Git\bin\bash.exe" scripts/hosted-db/acceptance-apply.sh --plan marketplace-notes --sha (git rev-parse origin/main)
   ```

   Before the push: sha, clean tree, forward-fix sha256, link (Production refused), history, dry run, permissions against contract `20261128150001`, counts, structure, catalog fingerprint, `pre` smoke. After it: history 268 / `20261129090001`, permissions against contract `20261129090001`, catalog diff exactly the plan's list, `post` smoke.

4. Confirm `MARKETPLACE NOTES SMOKE (post): OK` and `PASS`.
5. Deploy the frontend (owner GO): workflow `Cloudflare frontend preview`, `workflow_dispatch` on `main` at the applied commit; record the version id; `/api/health`, `/`, `/auth/sign-in`, `/legal/terms` answer 200.
6. Retest F31, F35, F36 and F37 (F31 and F35 need a new order and a new return) and record the result in `RUNTIME_STATE.md` and `AGENT_WORK_LOG.md`.

## What is deferred

F30, F32, F33 and F34 (owner decisions), the remaining tests in the log, and Production.

## Consequences

- The two Acceptance returns with a final admin decision (read 2026-11-29: both outside the admin queue) stop offering a complaint to either side.
- **The Production plan `prod-marketplace-orders` ends at 267.** `production-apply.sh` runs only from the current `origin/main`, so once this migration is on `main` that plan must be extended before Production can be applied. This plan does not change it.

## Evidence and what is NOT verified

- `node scripts/hosted-db/marketplace-notes-scratch-proof.mjs` (throwaway databases in a local container at 267), 2026-11-29: OK - the catalog diff is exactly the plan's list; both smokes pass; the forward-fix returns the catalog, every row and every function grant to the pre-state, also on a second run; each of its four refusals changes nothing.
- Read-only on Acceptance, 2026-11-29: the 4 functions to be replaced have the same body, security setting, search path and grants as the replayed pre-state, and the constraint has the same definition; the `pre` smoke query returns the expected facts (267 / `20261128150001`, 39 templates, nothing of the plan present).
- `node --test scripts/*.test.mjs scripts/hosted-db/*.test.mjs`: 548 pass, 2 skipped, 0 fail.
- **Not verified:** the apply and preflight scripts were syntax-checked and unit-tested, not run against a hosted database.

## Related files

- `scripts/hosted-db/acceptance-gate.mjs`, `acceptance-apply.sh`, `marketplace-notes-smoke.{sql,mjs,test.mjs}`, `marketplace-notes-scratch-proof.mjs`
- [Marketplace retest plan](MARKETPLACE_RETEST_ACCEPTANCE_PLAN_20261128.md) · [Runtime state](RUNTIME_STATE.md)
