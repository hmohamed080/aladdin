# Marketplace return notes (F30, F34, F41): gated Acceptance apply plan - 2026-11-30

Status: **prepared, not applied. Nothing on Acceptance has changed.** Production (`kkpkgjrweysgvhvkhzun`) is not part of this plan.

Plan name: **`marketplace-return-notes`** (pinned in `scripts/hosted-db/acceptance-gate.mjs`). Acceptance **270 -> 271** migrations, plain push, no `--include-all`.

## Purpose

Bring Acceptance up to the database half of [PR #314](https://github.com/hmohamed080/aladdin/pull/314) ([test log](MARKETPLACE_ACCEPTANCE_TEST_LOG.md): F30 ready admin messages, F34 no showroom complaint on its own rejection, F41 notices that name an exchange).

## Current decision

One plan for the one pending migration, applied before the frontend of the same commit is deployed. F32, F33 and F42 are frontend only and arrive with that deploy.

## Rationale

The templates, the ready messages, the allowed preset actions and the complaint rule live in the database.

## Scope

| Migration | What changes |
|---|---|
| `20261130090001` | 6 functions replaced; 1 preset `CHECK` constraint re-created with two more actions; 6 ready messages added (35 -> 41); the variables and default texts of 11 return templates |

Measured on a scratch replay: **7 objects** - 6 functions replaced (same signatures and grants) and 1 `CHECK` constraint. No table, column, new function or grant. The permission contract stays `20261129130001`.

## Recovery

**No fresh backup is required, although 11 template rows are rewritten:** only their variables and default texts change, and the forward-fix writes the previous values back. Read on Acceptance 2026-11-30: none of the 11 has an admin text or an edit.

The recovery is `scripts/hosted-db/forward-fix/marketplace-return-notes-restore-previous.sql` (sha256 pinned in the gate). It restores the functions, the templates and the constraint and deletes the six ready messages. It **refuses, changing nothing**, if a later migration is applied, once a ready message of the new kinds was added or edited (including one moved to another action), or once one of the 11 templates was edited. After that, undoing needs a new reviewed migration. Notifications already sent keep their text.

## Before the apply

- The PR carrying this plan is merged.
- No newer migration is on `main`. **PR #296 must not be merged before this apply** (the preflight would refuse). It also needs its migrations renumbered after `20261130090001`.
- No frontend rollback is needed: the deployed build works with 270 and with 271.

## Between the apply and the frontend deploy

**Do not edit ready messages in the admin notification templates screen.** The deployed screen does not know the new actions (F42): it shows such a message under another action, and saving would move it there.

## Ordered checklist (not yet executed)

PowerShell, from the real clone `D:\projects\aladdin-acc-apply` (not a git worktree), on `main` equal to `origin/main` with a clean tree. Run the scripts with Git Bash by its full path: plain `bash` opens WSL, which has no `node`.

1. Update the clone:

   ```powershell
   cd D:\projects\aladdin-acc-apply; git switch main; git pull --ff-only; pnpm install --frozen-lockfile
   ```

2. Preflight, read-only (owner GO):

   ```powershell
   & "C:\Program Files\Git\bin\bash.exe" scripts/hosted-db/acceptance-preflight.sh marketplace-return-notes
   ```

   Expected: 270 applied, exactly `20261130090001` pending, history guard passes.

3. Apply (owner GO, hidden password prompt, typed confirmation `APPLY marketplace-return-notes TO ACCEPTANCE`):

   ```powershell
   & "C:\Program Files\Git\bin\bash.exe" scripts/hosted-db/acceptance-apply.sh --plan marketplace-return-notes --sha (git rev-parse origin/main)
   ```

   Before the push: sha, clean tree, forward-fix sha256, link (Production refused), history, dry run, permissions against contract `20261129130001`, counts, structure, catalog fingerprint, `pre` smoke. After it: history 271 / `20261130090001`, permissions, catalog diff exactly the plan's list, `post` smoke.

4. Confirm `MARKETPLACE RETURN NOTES SMOKE (post): OK` and `PASS`.
5. Deploy the frontend (owner GO): workflow `Cloudflare frontend preview`, `workflow_dispatch` on `main` at the applied commit; record the version id. Check `/api/health`, `/`, `/auth/sign-in` and `/legal/terms` in a browser signed in to Cloudflare Access.
6. Retest F30, F32, F33, F34, F41 and F42 and record the result in the test log, `RUNTIME_STATE.md` and `AGENT_WORK_LOG.md`. It needs a new exchange and a rejected request, and a person signed in as admin. **Do not touch `MP-000018`** while the timer test runs (expiry 2026-12-02T14:55Z).

## What is deferred

The remaining tests in the log, and Production.

## Consequences

- Returns a showroom already rejected lose the showroom's complaint button and the database refuses it; the buyer keeps theirs.
- Notifications sent before the apply keep their wording.
- A Production frontend deploy from a `main` that holds `20261130090001` needs a Production database plan up to it first. This plan does not provide one.

## Evidence and what is NOT verified

- `node scripts/hosted-db/marketplace-return-notes-scratch-proof.mjs` (throwaway databases in a local container at 270), 2026-11-30: OK - the catalog diff is exactly the plan's list; both smokes pass; the forward-fix returns the catalog, every row and every function grant to the pre-state, also on a second run; each of its five refusals changes nothing. The fifth (a message moved to another action) was found in review: the earlier forward-fix ran in that case.
- Read-only on Acceptance, 2026-11-30: 270 / `20261129170001`; the 6 functions, the constraint and the 11 templates have the same definition hashes as the scratch pre-state; 35 ready messages, none of the new actions.
- Script tests: see the work log entry of this date.
- **Not verified:** the apply and preflight scripts were syntax-checked and unit-tested, not run against a hosted database.

## Related files

- `scripts/hosted-db/acceptance-gate.mjs`, `acceptance-apply.sh`, `marketplace-return-notes-smoke.{sql,mjs,test.mjs}`, `marketplace-return-notes-scratch-proof.mjs`
- [Exchange notice plan](MARKETPLACE_EXCHANGE_NOTICE_ACCEPTANCE_PLAN_20261130.md) · [Runtime state](RUNTIME_STATE.md)
