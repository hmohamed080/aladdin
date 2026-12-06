# Engineer release: rollback plan (PR #296)

Written 2026-11-29, required by the owner before merge. It covers what to do first if something fails during or after the Production release. It is not an apply plan: the Engineer migrations still need their own reviewed hosted apply plan. Every hosted step below needs the owner's approval at the time.

## Before the apply (all required)

1. Record the version serving 100% on `aladdin-frontend-production`, read from the live dashboard. This is the rollback target. It must not be older than the R2-only version.
2. A fresh Production snapshot with a passing restore test.
3. Copy the current hosted text and subject of every email template that will be edited, and the current values of any Auth setting that will be touched.
4. Rehearse the two restore files under `scripts/hosted-db/forward-fix/` on a database. They were written on 2026-12-05 and have static checks only (`scripts/hosted-db/engineer-forward-fix.test.mjs`); **neither has been run against any database.**
   - Registration gate: `app.coming_soon_account_types()` returns `['end_consumer', 'engineer', 'contractor']` again (`engineer-registration-gate-restore-previous.sql`, reverses `20261205150007`).
   - Completion steps: drop the new `app.profile_completion(uuid)` and rename `app.profile_completion_before_engineer_steps(uuid)` back (`engineer-completion-restore-previous.sql`, reverses `20261205150005`). This changes the function permission inventory, so the file is tested against the permission gate too.

## First step, by what failed

| What happened | First step | Then |
|---|---|---|
| A migration fails during the apply | Stop. Do not run the next one and do not deploy the app. Read `supabase_migrations.schema_migrations` to see what is recorded. | Whether the live app can stay as it is depends on the last recorded version: after `150005` or `150007`, run that migration's restore file. Fix forward with a new reviewed migration. |
| The new app is broken after promotion (any page) | Return the frontend to the recorded version: `wrangler rollback <recorded version> --env production`, or the dashboard. | The database stays. The old app does not know two changes: run the registration gate restore (otherwise the database accepts Engineer registration while the old app shows it as closed), and the completion steps restore (otherwise an existing Engineer gets steps the old card cannot link). |
| Only Engineer registration is wrong | Run the registration gate restore. | The new app still shows Engineer as open and the database refuses it, so follow with the frontend rollback or a fixed build. Accounts already created stay; list them for the owner. |
| Only the email change is wrong | Return the frontend to the recorded version. `main` has no email change page, so this removes it. | Apply the registration gate and completion steps restores as above. **Keep "Secure email change" on.** If a hosted email template was edited, put the recorded text back. |
| Data looks wrong or lost | Stop the writes that cause it (frontend rollback or the matching gate), then read and measure. | Restoring the snapshot is the last step, only on the owner's decision: it discards every write made after the snapshot, for all users. |

## Never as a first step

- Dropping the new tables or columns: they may already hold user data, and the old app ignores them.
- Restoring the whole database.
- Turning "Secure email change" off.
- Rolling back past the R2-only frontend version.

## After any step

Check `/api/health`, sign-in, and the failing flow by hand; read the logs; write what was done and when in `RUNTIME_STATE.md` and `AGENT_WORK_LOG.md`.

## Not covered

Nothing here has been rehearsed on a hosted project. Acceptance should run the apply, one frontend rollback and both restore files before Production.
