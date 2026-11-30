# Marketplace exchange notice (F40): gated Acceptance apply plan - 2026-11-30

Status: **APPLIED to Acceptance on 2026-11-30** ([runtime state](RUNTIME_STATE.md)); frontend deployed the same day; F38-F40 retested the same day and passed ([runtime state](RUNTIME_STATE.md)). The text below is the plan as prepared. Production (`kkpkgjrweysgvhvkhzun`) is not part of this plan.

Plan name: **`marketplace-exchange-notice`** (pinned in `scripts/hosted-db/acceptance-gate.mjs`). Acceptance **269 -> 270** migrations, plain push, no `--include-all`.

## Purpose

Bring Acceptance up to the database half of [PR #310](https://github.com/hmohamed080/aladdin/pull/310): the buyer is told when the showroom records that the replacement of an exchange was handed over ([test log](MARKETPLACE_ACCEPTANCE_TEST_LOG.md), F40).

## Current decision

One plan for the one pending migration, applied before the frontend of the same commit is deployed. F38 (light Marketplace pages in dark mode) and F39 (exchange or refund shown on the return) are frontend only and arrive with that deploy.

## Rationale

The notification, its template and the allowed event type live in the database.

## Scope

| Migration | What changes |
|---|---|
| `20261129170001` | `public.marketplace_seller_exchange_fulfil` notifies the buyer; the notification `CHECK` constraint gets `marketplace.return.exchanged`; 1 template row (40 -> 41) |

Measured on a scratch replay: **2 objects** - 1 function replaced (same signature, security setting and grants) and 1 `CHECK` constraint re-created with one more value; plus the template row. No table, column, new function, grant or existing row. The permission contract stays `20261129130001`.

## Recovery

No fresh backup is required: no existing row is rewritten. The recovery is `scripts/hosted-db/forward-fix/marketplace-exchange-notice-restore-previous.sql` (sha256 pinned in the gate). It restores the function and the constraint and deletes the template. It **refuses, changing nothing**, if a later migration is applied, once a notification of the new kind exists, or once the template was edited.

So after the first replacement is handed over, this forward-fix can no longer run; undoing then needs a new reviewed migration.

## Before the apply

- The PR carrying this plan is merged.
- No newer migration is on `main`. **PR #296 must not be merged before this apply** (the preflight would refuse). It also needs its migrations renumbered after `20261129170001`.
- No frontend rollback is needed: the deployed build works with 269 and with 270.

## Ordered checklist (not yet executed)

PowerShell, from the real clone `D:\projects\aladdin-acc-apply` (not a git worktree), on `main` equal to `origin/main` with a clean tree. Run the scripts with Git Bash by its full path: plain `bash` opens WSL, which has no `node`.

1. Update the clone:

   ```powershell
   cd D:\projects\aladdin-acc-apply; git switch main; git pull --ff-only; pnpm install --frozen-lockfile
   ```

2. Preflight, read-only (owner GO):

   ```powershell
   & "C:\Program Files\Git\bin\bash.exe" scripts/hosted-db/acceptance-preflight.sh marketplace-exchange-notice
   ```

   Expected: 269 applied, exactly `20261129170001` pending, history guard passes.

3. Apply (owner GO, hidden password prompt, typed confirmation `APPLY marketplace-exchange-notice TO ACCEPTANCE`):

   ```powershell
   & "C:\Program Files\Git\bin\bash.exe" scripts/hosted-db/acceptance-apply.sh --plan marketplace-exchange-notice --sha (git rev-parse origin/main)
   ```

   Before the push: sha, clean tree, forward-fix sha256, link (Production refused), history, dry run, permissions against contract `20261129130001`, counts, structure, catalog fingerprint, `pre` smoke. After it: history 270 / `20261129170001`, permissions, catalog diff exactly the plan's list, `post` smoke.

4. Confirm `MARKETPLACE EXCHANGE NOTICE SMOKE (post): OK` and `PASS`.
5. Deploy the frontend (owner GO): workflow `Cloudflare frontend preview`, `workflow_dispatch` on `main` at the applied commit; record the version id. Check `/api/health`, `/`, `/auth/sign-in` and `/legal/terms` in a browser signed in to Cloudflare Access (unauthenticated requests answered 302 to its login on 2026-11-30).
6. Retest F38, F39 and F40 (F40 needs a new exchange taken to "Replacement handed over") and record the result in `RUNTIME_STATE.md` and `AGENT_WORK_LOG.md`. **Do not touch `MP-000018`** while the timer test runs (expiry 2026-12-02T14:55Z).

## What is deferred

F30, F32, F33 and F34 (owner decisions), the remaining tests in the log, and Production.

## Consequences

- Exchanges recorded before the apply get no notification.
- A Production frontend deploy from a `main` that holds `20261129170001` needs a Production database plan for it first. This plan does not provide one.

## Evidence and what is NOT verified

- `node scripts/hosted-db/marketplace-exchange-notice-scratch-proof.mjs` (throwaway databases in a local container at 269), 2026-11-30: OK - the catalog diff is exactly the plan's list; both smokes pass; the forward-fix returns the catalog, every row and every function grant to the pre-state, also on a second run; each of its three refusals changes nothing.
- Read-only on Acceptance, 2026-11-30: 269 / `20261129130001`; the function has the same definition hash, security setting, search path, grants and comment as the scratch pre-state; the constraint has the same definition hash; 40 templates, no new template, no notification of the new kind; 1 return already exchanged.
- Script tests: see the work log entry of this date.
- **Not verified:** the apply and preflight scripts were syntax-checked and unit-tested, not run against a hosted database.

## Related files

- `scripts/hosted-db/acceptance-gate.mjs`, `acceptance-apply.sh`, `marketplace-exchange-notice-smoke.{sql,mjs,test.mjs}`, `marketplace-exchange-notice-scratch-proof.mjs`
- [Marketplace notes plan](MARKETPLACE_NOTES_ACCEPTANCE_PLAN_20261129.md) · [Runtime state](RUNTIME_STATE.md)
