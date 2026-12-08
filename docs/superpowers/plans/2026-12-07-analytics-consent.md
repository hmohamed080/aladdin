# Analytics Consent Banner Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Google Tag Manager / Analytics loads only after the visitor accepts a consent banner, and the visitor can withdraw from the Privacy Policy page.

**Architecture:** The inline loader from PR #361 (`frontend/src/lib/analytics/gtm.ts`) gains a consent cookie and a `window.__aladdinAnalyticsConsent(value)` hook that starts or stops tracking without a reload. A client banner (server-translated labels, because the root layout has no i18n provider) and a settings button on the policy page call that hook.

**Tech Stack:** Next.js 16 / React 19, Vitest + happy-dom, existing i18n message files (`en.ts` is the key reference, `ar.ts` must match), Tailwind design tokens.

**Spec:** `docs/superpowers/specs/2026-12-07-analytics-consent-design.md`

## Global Constraints

- Cookie: `aladdin_analytics_consent` = `granted` | `denied`; `Path=/; Max-Age=15552000; SameSite=Lax`; `Secure` only when `location.protocol === "https:"`.
- Reject = no request to Google, ever. Accept = starts tracking without reload.
- PR #361 rules stay: public-path allowlist, `ga-disable-<measurement id>` after any non-public page (sticky until reload), no GTM when the same-origin referrer is private.
- Accept and Reject buttons have equal visual weight.
- Every user-facing string exists in `en.ts` and `ar.ts`; components use semantic tokens only; no `process.env` outside `lib/env`.
- Banner is shown only on public paths and only when a container id is configured.

## Review Focus

- Cookie already `denied` on load: no script, `ga-disable` true, `_ga*` cookies not created.
- Accept then navigate to a private page, then back to a public page: tracking stays off until reload (private-page stickiness beats consent).
- Withdraw after accepting: `ga-disable` true, `_ga*` cookies removed, stored choice `denied`.
- A garbage cookie value (`maybe`) is treated as "no choice": banner shows, nothing loads.
- Banner absent when no container id is configured (no dead banner in dev/preview).

---

### Task 1: Consent-aware loader

**Files:**
- Modify: `frontend/src/lib/analytics/gtm.ts`, `frontend/src/lib/analytics/gtm.test.ts`
- Create: `frontend/src/lib/analytics/consent.ts`, `frontend/src/lib/analytics/consent.test.ts`

**Interfaces:**
- Produces (`consent.ts`): `ANALYTICS_CONSENT_COOKIE = "aladdin_analytics_consent"`; `type AnalyticsConsent = "granted" | "denied"`; `readAnalyticsConsent(cookieHeader?: string): AnalyticsConsent | null` (defaults to `document.cookie`, returns null for missing or any other value); `setAnalyticsConsent(value: AnalyticsConsent): boolean` (calls `window.__aladdinAnalyticsConsent`; returns false when the hook is absent).
- Produces (`gtm.ts`): `isPublicAnalyticsPath(pathname: string): boolean`; `gtmBootstrap` unchanged signature, new behaviour below. The script defines `window.__aladdinAnalyticsConsent(value)`.

- [ ] **Step 1: Update `boot()` in `gtm.test.ts`** to take `{ referrer?, cookie? }` with `cookie` defaulting to `aladdin_analytics_consent=granted`, and a fake `document.cookie` jar (getter/setter honouring `Max-Age=0`/past `expires` deletion). Existing tests keep passing unchanged.
- [ ] **Step 2: Add failing tests** in `gtm.test.ts`:
  - `no consent cookie` → `scripts` is `[]` and `disabled()` is true.
  - `denied cookie` → `scripts` is `[]`, `disabled()` true.
  - `garbage cookie value "maybe"` → same as no cookie.
  - `consent("granted")` on a public page with no cookie → one script appended, cookie jar holds `aladdin_analytics_consent=granted`, `disabled()` false; calling it twice appends one script.
  - `consent("granted")` after a private navigation → no script, `disabled()` stays true.
  - `consent("denied")` after granted → `disabled()` true and the jar's `_ga` and `_ga_TEST123` entries are gone, cookie holds `denied`.
  - `consent("denied")` then `consent("granted")` on a public page, nothing private seen → loads once, `disabled()` false.
  - `isPublicAnalyticsPath` table: `/`, `/market`, `/legal/privacy` true; `/admin`, `/auth/sign-in` false.
  Expose `consent` from `boot()` as `window.__aladdinAnalyticsConsent`.
- [ ] **Step 3: Run** `pnpm exec vitest run src/lib/analytics/gtm.test.ts` — expect FAIL on the new tests.
- [ ] **Step 4: Implement in `gtm.ts`**: track `privateSeen` (sticky, set by `check`) and `granted` (from cookie at start, changed by the hook); `applyFlag()` sets `w["ga-disable-<id>"] = privateSeen || !granted`; initial `load()` runs only when `granted`; the hook writes the cookie (attributes in Global Constraints), updates `granted`, calls `applyFlag()`, then `load()` on grant or `clearGa()` on deny. `clearGa()` expires every cookie whose name starts with `_ga` or equals `_gid`, for the host and each parent domain. Export `isPublicAnalyticsPath` using the same `PUBLIC_PATH` pattern (compile once in the module, interpolate the source into the script).
- [ ] **Step 5: Write `consent.ts` and `consent.test.ts`** (read: missing → null, `granted`, `denied`, `maybe` → null, value among other cookies; set: returns false without the hook, true and forwards the value with the hook).
- [ ] **Step 6: Run** `pnpm exec vitest run src/lib/analytics` — expect all PASS.
- [ ] **Step 7: Commit** `feat(analytics): consent-gated GTM loader with withdraw hook`.

### Task 2: Consent banner

**Files:**
- Create: `frontend/src/features/analytics-consent/analytics-consent-banner.tsx`, `frontend/src/features/analytics-consent/analytics-consent-banner.test.tsx`
- Modify: `frontend/src/lib/i18n/messages/en.ts`, `frontend/src/lib/i18n/messages/ar.ts` (new `analyticsConsent` namespace), `frontend/src/app/layout.tsx`

**Interfaces:**
- Consumes: `readAnalyticsConsent`, `setAnalyticsConsent`, `isPublicAnalyticsPath`.
- Produces: `AnalyticsConsentBanner({ labels }: { labels: { message: string; accept: string; reject: string; policy: string } })` — client component, `"use client"`.
- Message keys (both languages): `analyticsConsent.message`, `.accept`, `.reject`, `.policy`, `.regionLabel`.

- [ ] **Step 1: Write failing tests** (happy-dom, mock `next/navigation` `usePathname`, install a stub `window.__aladdinAnalyticsConsent`): renders `role="region"` with the labels on `/market` when no cookie; renders nothing on `/admin/users`, when the cookie is `granted` or `denied`, and when the hook is absent; clicking Accept calls the hook with `granted` and removes the banner; clicking Reject calls it with `denied` and removes it; both buttons carry the same class string; the policy link points to `/legal/privacy`.
- [ ] **Step 2: Run** `pnpm exec vitest run src/features/analytics-consent` — expect FAIL (module missing).
- [ ] **Step 3: Implement the component**: state `visible` initialised false and computed in an effect after mount (no hydration mismatch, no flash for returning visitors); bottom-fixed bar using existing tokens (`bg-surface`, `border`, `text-fg`, `shadow-lg`, `z-toast`-style layer); both buttons share one class constant; `role="region"` with `aria-label`.
- [ ] **Step 4: Add the five message keys** to `en.ts` and `ar.ts` (Arabic text: message "نستخدم Google Analytics لعدّ الزيارات، وبعد موافقتك فقط."; accept "قبول"; reject "رفض"; policy "سياسة الخصوصية"; English: "We use Google Analytics to count visits, only if you agree.", "Accept", "Reject", "Privacy Policy").
- [ ] **Step 5: Wire into `layout.tsx`**: render `<AnalyticsConsentBanner labels={...} />` after `<Toaster />` only when `gtmScript` is non-null, labels from `createTranslator(locale)`.
- [ ] **Step 6: Run** the banner tests, `src/lib/i18n` tests (key parity) — expect PASS.
- [ ] **Step 7: Commit** `feat(analytics): consent banner on public pages`.

### Task 3: Withdrawal control and policy text

**Files:**
- Create: `frontend/src/features/analytics-consent/cookie-settings-button.tsx`, `frontend/src/features/analytics-consent/cookie-settings-button.test.tsx`
- Modify: `frontend/src/features/legal/legal-document.tsx` (render the button after the `cookies` section of the privacy document), `frontend/src/features/legal/content.ts`, `frontend/src/features/legal/legal-document.test.tsx`, `frontend/src/lib/i18n/messages/{en,ar}.ts` (`analyticsConsent.settings*` keys)

**Interfaces:**
- Consumes: `readAnalyticsConsent`, `setAnalyticsConsent`, `useI18n`.
- Produces: `CookieSettingsButton()` — shows the current choice ("Analytics cookies: on / off / not chosen") and one button that switches it; renders nothing when the hook is absent.

- [ ] **Step 1: Write failing tests**: button hidden without the hook; with cookie `granted` it shows "on" and clicking calls the hook with `denied` and updates the label; with no cookie it shows "not chosen"; a privacy-document test asserts both languages' Analytics paragraph contains the consent wording (`"only if you accept"` / `"بعد موافقتك فقط"`) and still contains `Google Analytics`.
- [ ] **Step 2: Run** the new tests — expect FAIL.
- [ ] **Step 3: Implement** the component and render it in `LegalDocumentView` when `documentKey === "privacy"` right after the section whose `id === "cookies"`; update the Analytics paragraph and the sharing bullet in `content.ts` (en + ar) to say it runs only after the visitor accepts and can be changed with the button below.
- [ ] **Step 4: Run** `pnpm exec vitest run src/features/legal src/features/analytics-consent src/lib/i18n` — expect PASS.
- [ ] **Step 5: Commit** `feat(analytics): cookie settings button and consent wording in the policy`.

### Task 4: Validation and PR update

- [ ] **Step 1:** `pnpm typecheck` — no errors.
- [ ] **Step 2:** `pnpm exec eslint src/lib/analytics src/features/analytics-consent src/features/legal src/app/layout.tsx src/lib/i18n` — clean.
- [ ] **Step 3:** `pnpm exec vitest run src/lib src/features src/app` — all pass.
- [ ] **Step 4:** `NEXT_PUBLIC_GTM_ID=GTM-5R38XTNF NEXT_PUBLIC_APP_ENV=staging NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=ci-placeholder-anon-key pnpm build` — succeeds; restore `next-env.d.ts` afterwards.
- [ ] **Step 5:** Push the branch and update PR #361's description (consent behaviour, tests run, still draft, owner reviews policy wording).
