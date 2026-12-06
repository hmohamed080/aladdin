# Password Change Guard (Core + Monitoring) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **حساس:** الـrepo عام. الملف ده ما يتعملوش commit قبل موافقة المالك.

**Goal:** A confirmed account's password can change only from a fresh session the app server authorized, with monitoring, shipped **switched off**.

**Architecture:** A deferred constraint trigger on `auth.users` spends a one-row authorization bound to the only session left when Auth commits. The app creates that session on an isolated client, gets the authorization through a service-role RPC, then updates the password. A scheduled Worker sends notices and alerts.

**Tech Stack:** Postgres migrations, pgTAP, Next.js server actions, Cloudflare cron Worker, Resend, local Supabase.

**Spec:** `docs/superpowers/specs/2026-11-29-password-change-guard-design.md`

**Not in this plan:** WhatsApp password recovery (needs its own design; **blocks `enforce`**), support recovery permission (owner decision D3 open), MFA support, the move to one-code email change (needs a new design: the email trigger was removed from #296 on 2026-11-29 because a refused write undoes Auth's per-account send interval; spec §9–§10).

**Added 2026-11-29 (applies to Task 3):** in every refused case, assert that Auth sent no message and that the refusal did not reset or bypass any Auth send or attempt limit (count the mail sink; try the same account again and a second account's recovery). If a refusal can be repeated to send mail or drain a shared limit, stop and report.

## Global Constraints

- Mode is `off` after every migration. No task sets `enforce` on a hosted project.
- Every hosted apply, deploy or setting change needs the owner's explicit approval.
- Authorization TTL `60 seconds`; session must be younger than `2 minutes`; purposes `change | recovery | first_password`; refusal SQLSTATE `42501`.
- No role among `anon`, `authenticated`, `service_role` has table access to anything this plan creates; RPC grants are listed per function.
- Refusal logs carry the user id and a reason code only. Notices carry no password, token or authorization id.
- New migrations are numbered after the latest on `origin/main` at execution time, each with an exact permission contract (`node scripts/migration-permission-gate.mjs supabase_db_aladdin postgres check`). Applied or merged migrations are never edited.
- `process.env` only through `src/lib/env`. pnpm only. No new dependency.
- Do not use Auth's "require current password" setting as a protection.
- No browser tests. Commit messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` and describe no weakness.

## Review Focus

- Two devices sign in at the same moment as a legitimate change: refused with a "try again" message, old password still works.
- Auth succeeds but writing the new cookies fails: the user is told the password **did** change and to sign in again.
- Repeat sign-up with a still-unconfirmed email, with the guard on: behaves as before.
- Notice delivery fails for hours: rows stay pending, retried, and an old backlog raises an alert instead of silently dropping.
- Monitoring Worker stops: someone notices without the Worker itself reporting it.

---

### Task 1: Guard, switch and denial counter

**Files:** Create: `supabase/migrations/<next>_password_change_guard.sql`, `supabase/permissions/<next>.json`, `supabase/tests/<next free number>_password_change_guard_test.sql`

**Interfaces — Produces:**
- `app.password_guard_settings(id boolean primary key default true check (id), mode text not null default 'off' check (mode in ('off','enforce')), alert_threshold int not null default 5, alert_window interval not null default '5 minutes')`
- `app.password_authorizations(id uuid pk, user_id uuid not null, session_id uuid not null, purpose text not null, created_at, expires_at not null, used_at)`
- `app.password_guard_denials` — **sequence** (a refused transaction rolls back every row, `nextval` survives)
- `public.password_guard_set_mode(p_mode text) returns void` — no grants (database owner only)
- `app.password_change_guard()` + `create constraint trigger password_change_guard after update on auth.users deferrable initially deferred for each row`

- [ ] **Step 1: Write failing pgTAP tests.** Fixtures as in `434_email_change_receipt_test.sql`, plus rows in `auth.sessions`. pgTAP never commits, so every case runs `set constraints password_change_guard immediate` inside the tested statement; without it the deferred trigger never fires and the test passes vacuously.
  - mode `off`: update of `encrypted_password` succeeds without authorization.
  - `enforce`, no authorization: `throws_ok` `42501`; hash unchanged.
  - authorized session is the only session: succeeds, `used_at` set; a second change is refused.
  - authorized session **plus** one other session: refused. Authorized session absent: refused. Zero sessions: refused.
  - expired authorization, other user's authorization: refused.
  - unconfirmed (both confirmation columns null), new value `''`, no session older than the transaction: succeeds. Same with a non-empty new value: refused. Same for a confirmed account: refused.
  - update of another column, or same hash: untouched.
  - the denial sequence advanced after a refused case.
  - no `anon`/`authenticated`/`service_role` privilege on the tables, sequence, guard or `set_mode`.
- [ ] **Step 2:** `pnpm exec supabase test db` — Expected: FAIL (objects missing).
- [ ] **Step 3: Implement.** Mode is read first; `off` returns before anything else. Consume in one statement:
```sql
select coalesce(array_agg(s.id), '{}') into live from auth.sessions s where s.user_id = new.id;
update app.password_authorizations a set used_at = clock_timestamp()
 where a.user_id = new.id and a.used_at is null and a.expires_at > clock_timestamp()
   and cardinality(live) = 1 and a.session_id = live[1];
```
Unconfirmed exemption: `old.email_confirmed_at is null and old.phone_confirmed_at is null and coalesce(new.encrypted_password,'') = ''` and no `auth.sessions` row for the user with `created_at < transaction_timestamp()`. On refusal: `perform nextval(...)`, `raise log 'password_guard denied user=% sessions=%'`, then `raise exception ... using errcode = '42501'`.
- [ ] **Step 4:** tests, `supabase db lint --schema public,app`, permission gate — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(auth): add password change authorization, switched off`

### Task 2: Issuing an authorization

**Files:** Create: migration, contract, pgTAP file

**Interfaces:**
- Consumes: Task 1 tables; `app.consume_reauth_receipt_for(p_user_id uuid, p_receipt uuid, p_operation text, p_target text) returns boolean`
- Produces: `public.password_change_authorize(p_user_id uuid, p_session_id uuid, p_purpose text, p_receipt uuid default null) returns text` — grant to `service_role` only. Returns `ok | bad_purpose | bad_session | stale_session | bad_receipt | wrong_method | mfa_required`; returns a status, never raises, so a spent receipt stays spent.

- [ ] **Step 1: Failing tests,** one per return value: session of another user → `bad_session`; session older than 2 minutes → `stale_session`; `change` without a valid unspent `password.change`/`self` receipt → `bad_receipt`; `recovery` or `first_password` for a session whose `auth.mfa_amr_claims.authentication_method` has no `otp` → `wrong_method`; user with a verified factor and session `aal` not `aal2` → `mfa_required`; each success inserts exactly one row expiring in 60 seconds; `authenticated` cannot execute.
- [ ] **Step 2:** run — Expected: FAIL. **Step 3:** implement; delete the user's unused rows before inserting. **Step 4:** tests, lint, gate — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(auth): issue password change authorizations from the server`

### Task 3: Real-Auth canary and concurrent attack in CI

**Files:** Create: `scripts/verify-password-guard.mjs` (loopback only) · Modify: `.github/workflows/supabase-rls.yml`

- [ ] **Step 1:** Write the script: (a) **canary** — with the guard `off`, two sessions, change the password from one: only that session remains; (b) with `enforce`: no authorization → refused and both sessions remain; authorized fresh session → success; copied older session → refused; (c) 25 rounds × 6 attacker sessions hammering `PUT /auth/v1/user` across the authorization: 0 attacker successes, 25 owner successes; (d) attack with a session created while another attacker request is in flight: 0 successes; (e) repeat `signUp` for an unconfirmed email succeeds as in `off` mode; (f) a real second sign-in of the same account between authorization and update: the change is refused, both sessions remain and the **old password still signs in**; a retry then succeeds. It restores `off` in `finally`.
- [ ] **Step 2:** run before wiring: it must fail on a stack without Task 1's migration. **Step 3:** run on the full stack — Expected: PASS. If (a) or (e) fails, **stop and return to the spec**.
- [ ] **Step 4:** add the CI step after `Prove Marketplace ... races`. CAPTCHA is off in that stack; Task 7 repeats (c) on Acceptance by hand with CAPTCHA on only if the owner approves a test method.
- [ ] **Step 5: Commit** — `test(auth): check Auth session behaviour the password guard relies on`

### Task 4: App paths

**Files:** Create: `frontend/src/server/auth/password-authority.ts` + test · Modify: `frontend/src/server/actions/auth-password-preview.ts` (`changePassword`, recovery, `completeMigration`), `frontend/src/server/auth/installer-security.ts` (`performPasswordChange`) and their tests

**Interfaces — Produces:**
```ts
export type AuthorityResult =
  | { ok: true }
  | { ok: false; reason: "not_authorized" | "mfa_required" | "retry" | "update_failed" };
export async function authorizeAndSetPassword(input: {
  fresh: SupabaseClient;           // isolated client holding the just-created session
  userId: string;
  purpose: "change" | "recovery" | "first_password";
  receipt?: string;                // required for "change"
  newPassword: string;
}): Promise<AuthorityResult>;
```

- [ ] **Step 1: Failing tests:** `session_id` comes from the fresh session's access token; the RPC is called before `updateUser`; any status but `ok` → no `updateUser`; the module **never** signs other sessions out before `updateUser`; on failure only the fresh session is signed out. For `changePassword`: order is password policy → `account_password_confirm(…,'password.change','self')` → `signInWithPassword` on the isolated client (one CAPTCHA token) → authority → set the fresh session in cookies; wrong password never reaches sign-in; `locked` maps to the rate-limit message; a 500 from `updateUser` after `ok` (another sign-in landed at the same moment) returns `retry` with a "try again" message and leaves the old password working; cookie write failure returns "password changed, sign in again". Recovery uses its verified recovery session with `purpose: "recovery"`. `completeMigration` replaces the nonce with a server-verified email code that yields a new `otp` session.
- [ ] **Step 2:** `pnpm --filter frontend test -- password` — Expected: FAIL. **Step 3:** implement. The app must work with mode `off` and `enforce`. **Step 4:** full frontend tests, typecheck, lint — Expected: PASS.
- [ ] **Step 5:** with a local stack in `enforce`, run each of the four paths through the server module once and record the result; **Commit** — `feat(auth): set passwords through a fresh authorized session`

### Task 5: Notices, health and alerts

**Files:** Create: migration, contract, pgTAP; `edge/security-monitor-worker/` (same layout as `edge/marketplace-timers-worker/`)

**Interfaces — Produces:**
- `app.security_outbox(id, kind text check (kind in ('password_changed','guard_mode_changed')), user_id uuid, created_at, sent_at, attempts int default 0)`
- `public.security_monitor_poll(p_limit int default 20) returns jsonb` → `{mode, trigger_enabled, denials_total, denials_in_window, alert_threshold, pending:[{id,kind,email,created_at}], oldest_pending_seconds}` and records a counter sample; `public.security_outbox_mark(p_id uuid, p_sent boolean) returns void`. Both `service_role` only.

- [ ] **Step 1: Failing pgTAP:** in `enforce`, a successful change inserts one `password_changed` row, a refused one inserts none; `off` and the unconfirmed exemption insert none; **any** change of `mode`, including a direct `update`, inserts `guard_mode_changed` (trigger on the settings table); `denials_in_window` is the sequence delta over `alert_window`; `trigger_enabled` is false after `disable trigger` in the test transaction.
- [ ] **Step 2: Failing Worker tests** (copy the timers worker's test style): runs `*/1 * * * *`; sends each pending notice once and marks it; a failed send stays pending; alerts the owner address (new env `SECURITY_ALERT_EMAIL`) when `denials_in_window >= alert_threshold` (once per window), on `guard_mode_changed`, when `trigger_enabled` is false, and when `oldest_pending_seconds > 900`; never logs an address or a body.
- [ ] **Step 3: Implement.** Notice text (Arabic then English): time of change; "Not you? Use Forgot password to sign out every device, then contact support" with a link to a page that **changes nothing by itself**. Phone-alias accounts: leave the row pending with kind unchanged and count it; WhatsApp delivery belongs to the recovery plan.
- [ ] **Step 4:** all tests pass. **Step 5:** README states the outside check for a dead Worker: an uptime monitor on the Worker's health endpoint that fails when the last successful run is older than 5 minutes. **Commit** — `feat(auth): send password notices and watch the password guard`

### Task 6: Runbook

**Files:** Create: `docs/operations/password-guard-runbook.md` (**uncommitted** until the owner approves publishing it)

- [ ] **Step 1:** write: how to read health; what each alert means; the emergency switch (`select public.password_guard_set_mode('off')`, effect: password changes pass unguarded); turn "Secure email change" ON **before** `off` once one-code email change exists; never set a password from the dashboard or Admin API for an existing account while `enforce`.
- [ ] **Step 2:** `python scripts/check_doc_links.py` — Expected: 0 broken.

### Task 7: Acceptance, switched off (each step needs approval)

- [ ] Read-only pre-check: `has_table_privilege('postgres','auth.users','TRIGGER')` is true. Evidence on 2026-11-29: true on both projects, and `phone_alias_guard`, a deferred constraint trigger from migration `20261030090002`, is live on Production. If a migration is refused, nothing is partially applied: stop, stay on two codes, review the spec.
- [ ] Apply migrations; confirm mode `off` and the trigger enabled.
- [ ] Deploy app and monitor Worker; confirm one alert arrives by switching a harmless threshold test, not the mode.
- [ ] Owner manual test of the four password paths.
- [ ] **Real Google and, separately, real Facebook** on Acceptance with the guard in `enforce` there only (owner approval; back to `off` after). Four cases each:
  1. new account;
  2. linking to a **confirmed** password account: sign-in works and the old password still works;
  3. linking to an **unconfirmed** account — the takeover case: person A signs up with person B's email and never confirms, then B signs in with the provider. Expected: B gets in; **A's password no longer signs in**; A holds no session and no identity on the account; no error for B;
  4. repeat sign-in of an already linked account.
  Also: setting a different password on an unconfirmed account without authorization stays refused. Any other outcome closes the gate and returns to the spec.

### Gate before `enforce` (not part of this plan's execution)

All true: WhatsApp recovery designed, built and tested (mandatory: without it a craftsman who forgets the password has no way back except switching the guard off for everyone) · all eight Google/Facebook cases in Task 7 passed · Task 7 complete · Auth's built-in password-changed notice turned off (approval) · monitoring received a test alert · TOTP enrollment decision applied · owner's explicit go.
