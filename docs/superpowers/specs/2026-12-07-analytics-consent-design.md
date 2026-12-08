# Analytics consent banner — short design (2026-12-07)

Approved by the owner in chat on 2026-12-07. Extends PR #361 (GTM on public pages).

## Intent
Google Analytics (via GTM) must run only after the visitor says yes, and the visitor must be able to change their mind. Reason: Analytics receives IP and cookie data; the owner chose consent over a notice-only approach.

## Goals / non-goals / anti-goals
- Goals: banner on public pages only; reject = no request to Google at all; accept = tracking starts without a reload; withdrawal control; policy text says "after your consent only"; AR + EN, RTL, light + dark.
- Non-goals: consent for any other tool; per-purpose categories; server-side storage of choices; banner on private pages.
- Anti-goals: an accept button more prominent than reject; loading GTM before consent; a banner that blocks sign-in or checkout flows.

## Constraints
- Reuse the PR #361 rules: public-path allowlist, `ga-disable` after any private page, no GTM when the referrer is private.
- Choice is a first-party cookie, `aladdin_analytics_consent` = `granted` | `denied`, 6 months, `Path=/; SameSite=Lax; Secure` (not on http localhost).
- Components use design-system tokens and the i18n message files; no invented values.

## Approaches considered
1. Banner + cookie, loader waits for `granted` (chosen): simple, no server state, matches the existing locale/theme cookie style.
2. Google Consent Mode inside GTM: tags still load and send cookieless pings before consent; weaker than "no contact", and needs container changes. Rejected.
3. Server-rendered banner reading the cookie: avoids a flash but makes the loader depend on a request-time cookie for every page. Rejected for now; the client banner renders only after mount, so there is no flash for returning visitors.

## Design (calls marked [mine] were not specified by the owner)
- `consent.ts`: `readConsent()`, `writeConsent(value)`, cookie name/lifetime [mine: 6 months], `clearAnalyticsCookies()` (removes `_ga*` and `_gid` for the host).
- `gtmBootstrap(containerId, measurementId)`: only loads when consent is `granted`; exposes `window.__aladdinAnalyticsConsent(value)` so the banner can start or stop tracking without a reload. Accept → load (if the page is public and nothing private was shown). Reject/withdraw → set `ga-disable`, clear `_ga*` cookies.
- `AnalyticsConsentBanner` (client): shown when the path is public, a container id exists, and no choice is stored. Two buttons of equal weight [mine], link to `/legal/privacy`. Dismissed after a choice.
- `CookieSettingsButton` in the policy's Cookies section: shows the current choice and lets the visitor switch it.
- Privacy Policy (en/ar): the Analytics paragraph now says it runs only after consent and can be changed from the button below.

## Left to the builder
Exact spacing/typography from existing tokens; test file layout; placing the banner in the root layout so it never remounts between navigations.
