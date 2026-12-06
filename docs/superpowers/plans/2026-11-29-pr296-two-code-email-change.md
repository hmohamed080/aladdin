# PR #296 Two-Code Email Change Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **حساس:** الـrepo عام. الملف ده ما يتعملوش commit قبل موافقة المالك. ورسايل الـcommit ووصف الـPR من غير تفاصيل أي ثغرة.

**Goal:** Ship PR #296's email change with two codes (current address and new address), with Auth "Secure email change" staying ON.

**Architecture:** The server action keeps the password step and the existing `email_change_password_guard` receipt. Confirmation takes one code at a time for the `current` or `new` mailbox; after each code, `auth.getUser()` alone decides whether the change happened.

**Tech Stack:** Next.js server actions, `@supabase/supabase-js`, Vitest, local Supabase (GoTrue v2.193.0).

**Spec:** `docs/superpowers/specs/2026-11-29-password-change-guard-design.md` (§9, §10, §14 D1)

## Global Constraints

- Hosted "Secure email change" stays **ON**. No step turns it off.
- No deploy, hosted migration, hosted template or hosted setting change without the owner's explicit approval for that step.
- The client never receives the current address; it sends `which: "current" | "new"` and the server resolves the address (`frontend/AGENTS.md`).
- Arabic and English for every user-facing string.
- No browser or page-experience tests: give the owner manual steps and wait for the report.
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. No `git stash`, no force-push, no auto-merge.
- Before work: `git fetch`, and the branch must contain current `origin/main`.

## Review Focus

- New-address code entered first, or current-address code first: both orders end in `done`, and neither shows `done` after one code.
- Same code submitted twice, or the new-address code typed in the current-address box: a clear error, and the already-confirmed side stays confirmed.
- Page reload between the two codes: the user can start again and gets a clear result, not a stuck form.
- User who lost access to the current mailbox: the screen says to contact support, before they start.
- Phone-registered account (login alias): refused as today, and the alias is never shown.

---

### Task 1: Server action confirms two codes

**Files:**
- Modify: `frontend/src/server/actions/email-change.ts`
- Test: `frontend/src/server/actions/email-change.test.ts`

**Interfaces:**
- Produces:
```ts
export type EmailChangeState = {
  step: "start" | "codes" | "done";
  email?: string; // the NEW address only
  confirmed?: { current: boolean; next: boolean };
  code?: "invalid" | "same" | "password" | "no_password" | "unavailable" | "throttled" | "phone_account" | "token" | "error";
  failed?: "current" | "next"; // which box the "token" error belongs to
};
export async function startEmailChangeAction(prev: EmailChangeState, fd: FormData): Promise<EmailChangeState>;
export async function confirmEmailChangeAction(prev: EmailChangeState, fd: FormData): Promise<EmailChangeState>; // fd: email, which ("current"|"next"), token
```

- [ ] **Step 1: Write the failing tests** (replace the one-code confirm tests; keep every start test, changing `step: "code"` to `step: "codes"` and adding `confirmed: { current: false, next: false }`)

```ts
const confirm = (which: string, prev: EmailChangeState = { step: "codes", email: "new@example.test", confirmed: { current: false, next: false } }) =>
  confirmEmailChangeAction(prev, fd({ email: "new@example.test", which, token: "123456" }));
const stillOld = () => getUser.mockResolvedValue({ data: { user: { email: "b-owner@example.test" } } });

it("verifies the current-address code against the address Auth holds, never one from the form", async () => {
  stillOld();
  const res = await confirm("current");
  expect(verifyOtp).toHaveBeenCalledWith({ email: "b-owner@example.test", token: "123456", type: "email_change" });
  expect(res).toEqual({ step: "codes", email: "new@example.test", confirmed: { current: true, next: false } });
  expect(signOut).not.toHaveBeenCalled();
});

it("keeps the first confirmation when the second code is wrong", async () => {
  stillOld();
  verifyOtp.mockResolvedValueOnce({ error: { status: 403 } });
  const res = await confirm("next", { step: "codes", email: "new@example.test", confirmed: { current: true, next: false } });
  expect(res).toMatchObject({ step: "codes", code: "token", failed: "next", confirmed: { current: true, next: false } });
});

it.each(["current", "next"])("is done only when Auth reports the new address (last code: %s)", async (which) => {
  getUser.mockResolvedValueOnce({ data: { user: { email: "b-owner@example.test" } } })
         .mockResolvedValueOnce({ data: { user: { email: "new@example.test" } } });
  expect(await confirm(which)).toEqual({ step: "done", email: "new@example.test" });
  expect(signOut).toHaveBeenCalledWith({ scope: "others" });
});

it.each(["", "old", "CURRENT"])("rejects an unknown box %j without calling Auth", async (which) => {
  expect(await confirm(which)).toMatchObject({ code: "error" });
  expect(verifyOtp).not.toHaveBeenCalled();
});

it("never returns the current address", async () => {
  stillOld();
  expect(JSON.stringify(await confirm("current"))).not.toContain("b-owner@example.test");
});
```

- [ ] **Step 2: Run and watch them fail** — `pnpm --filter frontend test -- email-change` — Expected: FAIL (`step: "code"`, no `which`).
- [ ] **Step 3: Implement the interface above.** Call `getUser()` first in **both** cases (the tests count on it): `which === "current"` verifies with that address; `"next"` verifies with the form's new address. After a successful `verifyOtp`, call `getUser()` again: new address → sign out others, revalidate the two settings paths, `done`; otherwise mark that box confirmed. `done` never comes from `prev.confirmed`. Rewrite the file's header comment: two codes, secure email change ON, the trigger only requires the password receipt to start.
- [ ] **Step 4: Run again** — Expected: PASS.
- [ ] **Step 5: Commit** — `fix(engineer): confirm an email change with codes from both addresses`

### Task 2: Two-code screen

**Files:**
- Modify: `frontend/src/features/engineer/email-change.tsx`
- Test: `frontend/src/features/engineer/email-change.test.tsx`

**Interfaces:** Consumes Task 1's `EmailChangeState` and `confirmEmailChangeAction`.

- [ ] **Step 1: Write the failing tests** — (a) `codes` step renders two labelled inputs, "Code from your current email" / "رمز بريدك الحالي" and "Code from your new email" / "رمز البريد الجديد", each in its own form with a hidden `which`; (b) a confirmed box shows a confirmed mark and no input; (c) a `token` error appears only under `failed`'s box; (d) the start form shows, before submit, "You need access to both your current and your new email. Lost the current one? Contact support." / "لازم يكون معاك بريدك الحالي والجديد. فقدت الحالي؟ كلّم الدعم."; (e) a "Start again" button on the codes step returns to the start form.
- [ ] **Step 2:** `pnpm --filter frontend test -- email-change` — Expected: FAIL.
- [ ] **Step 3: Implement** with the existing `OtpInput`, `SubmitButton`, `InlineError`. Both forms share one `useActionState` so one `confirmed` value exists. Logical (RTL-safe) layout only.
- [ ] **Step 4:** tests, `pnpm --filter frontend typecheck`, `pnpm --filter frontend lint` — Expected: all pass.
- [ ] **Step 5: Commit** — `fix(engineer): ask for both email codes on the change screen`

### Task 3: Auth config, template, migration comment, real-Auth check

**Files:**
- Modify: `supabase/config.toml` (`[auth.email]` `double_confirm_changes = true` and its comment)
- Modify: `supabase/templates/email_change.html`
- Modify: `supabase/migrations/20261128160008_email_change_password_guard.sql` (header comment only; it is applied on neither hosted project as of 2026-11-29 — Acceptance latest `20261128150001`, Production `20261124120001`; re-check before editing)
- Create: `scripts/verify-email-change-two-codes.mjs`

- [ ] **Step 1: Write the script** against a local stack (`ANON_KEY`, `SERVICE_ROLE_KEY`, API and Mailpit URLs from `supabase status`; refuse any non-loopback host). It exits non-zero unless: starting without a receipt changes nothing; with a receipt, two messages arrive (one per address) and each carries a 6-digit code; after only one code the account email is unchanged; both orders (current first, new first) end with the new email; an old pending change cannot be completed with one code.
- [ ] **Step 2:** run it with the current config — Expected: FAIL (one message only).
- [ ] **Step 3:** set the config; reword the template so it is correct for **both** recipients, naming `{{ .NewEmail }}`: "Use this code to confirm changing your Aladdin account email to {{ .NewEmail }}. Nothing changes until both addresses confirm. If you didn't ask for this, don't share the code and change your password." (Arabic equivalent first). Rewrite the migration's WHY / LIMITS / RELEASE ORDER: secure email change stays ON; the guard adds the password requirement.
- [ ] **Step 4:** restart the stack, run the script, `pnpm exec supabase test db`, `node scripts/migration-permission-gate.mjs supabase_db_aladdin postgres check` — Expected: all pass. If the script shows behaviour the Task 1 interface cannot express, stop and report.
- [ ] **Step 5: Commit** — `fix(engineer): keep two-address confirmation for email changes`

### Task 4: Correct the documents and the PR

**Files:** `docs/operations/RUNTIME_STATE.md`, `docs/product/PRODUCT_DIRECTION_GUIDE.md`, `docs/operations/AGENT_WORK_LOG.md` (append only), `docs/frontend/installer-phone-auth.md`; PR #296 body.

- [ ] **Step 1:** replace every statement of the one-code flow and its release order (`git grep -niE "secure email change|double_confirm|one code" -- docs supabase frontend`).
- [ ] **Step 2:** `python scripts/check_doc_links.py` — Expected: 0 broken.
- [ ] **Step 3: Commit** — `docs(engineer): describe the two-code email change`; push; wait for CI.
- [ ] **Step 4:** only after CI is green and Task 3's script passed, replace the HOLD note with the release order in Task 6, keeping "do not release before the send-limit gate".

### Task 5: Release gate — send limit on email-change codes

Hosted today (both projects, read 2026-11-29): 30 emails/hour for the whole project, 60 s minimum per user. Supabase documents that `/signup`, `/recover` and `/user` share the email limit. A direct `/auth/v1/user` call does not pass through the app, so an app-only limit does not enforce this.

**Files:** Create: `scripts/measure-auth-email-limits.mjs` (loopback only)

- [ ] **Step 1: Measure** on a local stack with `email_sent = 30` and `max_frequency = "60s"` and a real SMTP sink: (a) messages one account can cause in an hour by calling `PUT /auth/v1/user` with varying addresses, with and without a password receipt; (b) whether another account's recovery and a new sign-up then get 429; (c) with a Send Email hook that rejects: is anything delivered, does the call fail, does a rejected send still count against the project limit, do the other flows keep working.
- [ ] **Step 2: Report to the owner** the numbers and the choice. Candidate: a Send Email hook limiting `email_change` to **3 requests per account per hour and 3 per destination per day** (proposed values). Cost: every Auth email then goes through the hook, so it needs its own templates, monitoring and a rollback.
- [ ] **Step 3: STOP.** The chosen mechanism gets its own short design and plan. PR #296's email change is not released until it is in place. If the measurement shows one account cannot affect others, record that and let the owner decide the gate.

Note: the direct call is possible on hosted today, with or without PR #296. The measurement is therefore worth doing even if #296 waits.

### Task 6: Release checklist (each step needs the owner's approval)

- [ ] Confirm hosted "Secure email change" is ON and "Confirm email" is ON on the target project (read only).
- [ ] Read the hosted email-change template; it must show `{{ .Token }}` to both recipients. Update it if not.
- [ ] Task 5 gate closed.
- [ ] Engineer migrations have a reviewed hosted apply plan. The Production plan `prod-marketplace-orders` (246→267) refuses unplanned migrations: apply it before merging #296, or amend the plan.
- [ ] Merge only on the owner's instruction, on latest `origin/main`.
- [ ] Owner manual test on Acceptance: change the email entering the new code first; again entering the current code first; enter one code only and confirm sign-in still uses the old email.
