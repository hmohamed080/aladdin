# Backups console, phase 1: gated Acceptance apply plan - 2026-11-29

Status: **APPLIED, DEPLOYED AND TESTED 2026-11-29** ([results](#test-results-2026-11-29); one finding, fixed, deployed and retested the same day). Acceptance (`nxossqhdfltcqdwvbewi`) is at 269. The sections up to the test table describe the plan as prepared. Production (`kkpkgjrweysgvhvkhzun`) is not part of this plan.

Plan name: **`backup-console`** (pinned in `scripts/hosted-db/acceptance-gate.mjs`). Acceptance **268 -> 269** migrations, plain push, no `--include-all`.

## Purpose

Put phase 1 of the [Backups console design](BACKUP_ADMIN_CONTROL_DESIGN.md) (PR #284) on Acceptance: the database first, then the page, then the owner's test.

## Current decision

One plan for the one pending migration. The database is applied **before** the frontend is deployed: the new page calls functions that do not exist at 268, while the page deployed today works at 268 and at 269.

## Rationale

The migration only adds. No existing function, table, grant or row changes, so there is no moment at which the deployed console stops working.

## Scope

| Migration | What it adds | Who may call it |
|---|---|---|
| `20261129130001` | `admin_backup_runs`: run history, 20 per page, filtered by kind and status | signed-in users; the database then requires `backup.view` |
| | `admin_backup_set_production`: the Production On/Off switch | the app server only; the database requires `backup.schedule_manage` for the acting admin |
| | `admin_backup_save_schedule`: save the schedule without password or reason | the app server only; same permission |

Measured on a scratch replay: **3 objects, all new functions**. No table, column, constraint, existing function or row.

## Order relative to other work

- Marketplace is not a prerequisite any more: Acceptance was read at 268 / `20261129090001` on 2026-11-29, and this migration is the only one on `main` after it.
- **Apply this plan before PR #296 is merged.** #296 adds migrations `20261129160001` to `20261129160008`. Both scripts run only from the current `origin/main`, so once those files are on `main` this plan refuses (it expects exactly one pending migration). If #296 merges first, one combined plan must be prepared instead.
- Any other migration merged to `main` before the apply has the same effect.

## Recovery

No fresh backup is required: no existing row is read for change or rewritten. The recovery is `scripts/hosted-db/forward-fix/backup-console-remove.sql` (sha256 pinned in the gate). It drops the three functions. It **refuses, changing nothing**, if a later migration is applied or another function uses one of them. Settings saved through the new functions, and their audit records, stay.

If the new page is already deployed, **roll the frontend back first** (step 6 records the previous version id): the new page cannot work without the three functions, and SQL cannot check which frontend is live. The forward-fix is applied only with the owner's approval, as a new reviewed migration, never in the SQL editor. After a later migration it can no longer run, and undoing needs a new reviewed migration.

If the push itself fails: the plan has one migration file, which runs in one transaction, so nothing of it is applied. Do not retry before reading the error.

## Checked before writing this plan (read-only, 2026-11-29)

- Acceptance history: 268 applied, latest `20261129090001`.
- The database is bound to the `acceptance` backup environment; the settings row and the five internal functions the new ones call exist; the three functions the deployed console calls exist; none of the three new ones exists.
- The audit vocabulary already allows `backup.production_activated`, `backup.production_deactivated` and `backup.settings_changed`.
- The `pre` smoke query returned the expected facts (21 runs, 1 of them a skipped check).
- Saved schedule at that read: weekly, Sunday, 01:30 Cairo, not paused, settings version 2.
- Acceptance frontend: the last successful `Cloudflare frontend preview` run was on `af5c03cc` (12:25Z). `main` has since gained the frontend of #303, #304, #284 and #307 (#307 merged after the plan was written); the only migration among them is this one.

## Before the apply

- The PR carrying this plan is merged, PR #296 is not, and `main` holds no migration newer than `20261129130001`.
- No backup or restore test is running on Acceptance.

## Ordered checklist (executed 2026-11-29; step 5 not recorded)

PowerShell, from the real clone `D:\projects\aladdin-acc-apply` (not a git worktree), on `main` equal to `origin/main` with a clean tree. Run the scripts with Git Bash by its full path: plain `bash` opens WSL, which has no `node`.

1. Update the clone:

   ```powershell
   cd D:\projects\aladdin-acc-apply; git switch main; git pull --ff-only; pnpm install --frozen-lockfile
   ```

2. Preflight, read-only (owner GO):

   ```powershell
   & "C:\Program Files\Git\bin\bash.exe" scripts/hosted-db/acceptance-preflight.sh backup-console
   ```

   Expected: 268 applied, exactly `20261129130001` pending, history guard passes.

3. Apply (owner GO, hidden password prompt, typed confirmation `APPLY backup-console TO ACCEPTANCE`):

   ```powershell
   & "C:\Program Files\Git\bin\bash.exe" scripts/hosted-db/acceptance-apply.sh --plan backup-console --sha (git rev-parse origin/main)
   ```

   Before the push: sha, clean tree, forward-fix sha256, link (Production refused), history, dry run, permissions against contract `20261129090001`, counts, structure, catalog fingerprint, `pre` smoke. After it: history 269 / `20261129130001`, permissions against contract `20261129130001`, catalog diff exactly the three functions, `post` smoke.

4. Confirm `BACKUP CONSOLE SMOKE (post): OK` and `PASS`.
5. Check that the page deployed today still opens: `/admin/backups` loads and shows the history.
6. Deploy the frontend (owner GO): workflow `Cloudflare frontend preview`, `workflow_dispatch` on `main` at the applied commit. **Record the version id that was live before and the new one.** `/api/health`, `/`, `/auth/sign-in`, `/legal/terms` answer 200. This deploy also carries the frontend of #303, #304 and #307 (checkout delivery fee, return to checkout, anonymous settings error).
7. Owner test (below), then record the result in `RUNTIME_STATE.md` and `AGENT_WORK_LOG.md`.

## Owner test on `/admin/backups` (as Super Admin)

**A saved schedule is real.** The backup service reads it on every run, so first note the current values and put them back at the end (at the 2026-11-29 read: weekly, Sunday, 01:30, not paused).

| # | Do | Expect |
|---|---|---|
| B1 | Open the page | It loads with the schedule form and the history. **No Production switch** appears: it exists only on Production. |
| B2 | Change the time and press «حفظ الجدول» | No password or reason is asked. «تم حفظ الجدول.» appears, the settings version goes up by one, and the schedule tile shows the new time. |
| B3 | Choose «متوقف» (or a pause) and save | The page asks «متأكد؟» first. Cancelling saves nothing. Confirming saves. Afterwards choose the old values again and save. |
| B4 | Open the page in two tabs; save in the first, then save in the second | The second save is refused with «تغيرت الإعدادات. أعد التحميل وحاول مرة أخرى.» and changes nothing. |
| B5 | Look at the history | At most 20 rows per page. Skipped checks are hidden; «إظهار الفحوصات التي لم تأخذ نسخة» shows them, and with 21 or more rows «التالي» opens page 2. The numbers grow as new runs happen. |
| B6 | Filter by kind and by status, then «الكل» | Only matching rows are listed, and the filter stays while paging. |
| B7 | Check «نسخ الآن» and «اختبار الاستعادة» | Unchanged: they still ask for the password and a reason. Starting a run is not required for this test. |
| B8 | Switch to English and to a phone width | Text is translated and the page stays usable. |

## Test results 2026-11-29

Run by an agent at the owner's request, in Chrome, with the Acceptance test Super Admin, on version `e575e416-4ed6-407b-a04a-500095e6ec2e`.

| # | Result | Observed |
|---|---|---|
| B1 | Pass | Schedule form and history shown; no Production switch. |
| B2 | **Partly** | 01:45 saved without password or reason; version 2 -> 3 and the tile updated. **«تم حفظ الجدول.» did not appear** (also after the B3 save). |
| B3 | Pass | Tried with «متوقف» only, not a timed pause. The question appeared; cancel saved nothing; confirm saved (version 4). The original values were then saved back (version 5). |
| B4 | Pass | The second tab's save was refused with the stale message and changed nothing. |
| B5 | Pass | 20 rows per page; the skipped check hidden; shown, it made a second page with 1 row. |
| B6 | Pass, one part not tried | Kind, status and «الكل» worked. No filter had more than 20 rows, so keeping a filter while paging was not seen live (automated test only). |
| B7 | Pass | Both dialogs ask for the password and a reason; closed without submitting. |
| B8 | Pass | English translated. Phone width was a 390 px frame in the desktop browser, not a phone: no sideways page scroll, the history table scrolls in its box. |

After the test, read-only: weekly, Sunday, 01:30, not paused, version 5; 21 runs, none unfinished; 3 `backup.settings_changed` audit records, one per accepted save.

**Finding:** the missing message. Cause and fix: [work log](AGENT_WORK_LOG.md). The fix also corrects «ساعة» for 1 and 6 hours and "1 hours". **Repeated the same day after deploying PR #311** (version `7de9e459-f815-4144-9ffe-9ececfa548b6`): **B2 pass.** 01:45 then 01:30 saved without a reload and «تم حفظ الجدول.» stayed visible both times (versions 6 and 7). The Arabic pause labels for 1, 6 and 24 hours are correct; English was not rechecked live.

## What is deferred

- **Production.** It needs its own plan. When this was written Production was at 267 / `20261128150001`, so that plan covers `20261129090001` as well as this migration, and needs the owner's separate GO. On Production the On/Off switch appears and is tested there.
- Phases 2 to 4 of the design (notifications from the console, the on-time scheduler, the trial week). Until phase 3, a scheduled backup can still start hours after the chosen time.

## Consequences

- From the deploy on, changing the schedule on Acceptance needs only the permission, not a password: the owner's decision of 2026-11-26. Each change is still audited with the acting admin.
- The previous password-based functions stay in the database, unused by the new page; removing them is a later migration.

## Evidence and what is NOT verified

- `node scripts/hosted-db/backup-console-scratch-proof.mjs` (throwaway databases in a local container at 268), 2026-11-29: OK - the catalog diff is exactly the three functions; both smokes pass; the forward-fix returns the catalog, every row and every function grant to the pre-state, also on a second run; both refusals change nothing.
- Behaviour of the three functions: `supabase/tests/410_backup_console_controls_test.sql`; the page: the tests in `frontend/src/features/admin/backups/` (PR #284).
- **Not verified:** the apply and preflight scripts were syntax-checked and unit-tested for this plan, not run against a hosted database. `BACKUP_GITHUB_TOKEN` on the Acceptance Worker was not checked (a secret cannot be read); schedule saves and the history do not use it.

## Related files

- `scripts/hosted-db/acceptance-gate.mjs`, `acceptance-apply.sh`, `backup-console-smoke.{sql,mjs,test.mjs}`, `backup-console-scratch-proof.mjs`
- [Design](BACKUP_ADMIN_CONTROL_DESIGN.md) · [Runtime state](RUNTIME_STATE.md)
