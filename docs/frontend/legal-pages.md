# Legal pages

Public, no sign-in (`/legal/*` is outside every middleware guard), English and Arabic from the `NEXT_LOCALE` cookie, light and dark.

| Route | Content | Status |
| --- | --- | --- |
| `/legal/privacy` | Privacy Policy | Published 2026-10-17, providers updated 2026-10-28, Google Analytics and cookie consent added 2026-12-07 |
| `/legal/data-deletion` | Data Deletion Instructions (Meta's "User data deletion" URL) | Published 2026-10-17 |
| `/legal/terms` | Terms of Service | Published 2026-10-18 |

- Copy lives in `frontend/src/features/legal/content.ts` (one typed document per locale); `LegalDocumentView` renders it. Change the copy when product behaviour changes and bump that document's date in `LEGAL_UPDATED_AT`.
- Terms cover: platform role (Aladdin connects users and is not a party to their dealings or payments), pilot status, 18+, one account per person, verification badges, user content licence, acceptable use, fees (free today; paid features only with consent), suspension, liability limits, Egyptian law and Cairo courts.
- Contact inbox for privacy and deletion requests: `info@aladdindecore.com` (owner's choice). It must stay monitored.
- Deletion is request-based: there is no in-app delete-account action yet. A request is verified, then the account and its data are deleted within 30 days; records the law requires (consent receipts, security logs, records shared with other users such as RFQs or quotes) may be kept or de-identified as the policy states. If an in-app deletion or a Meta data-deletion callback is added, update both documents.
- Processors named in the policy: Supabase (database, auth, storage; EU region), Cloudflare (hosting and Turnstile bot protection; Vercel until 2026-10-27), Resend (account emails such as contact-email verification), Google and Meta (only when the person signs in with them), and Google Analytics through Google Tag Manager (public pages only, and only after the visitor accepts the cookie banner; rejecting sends nothing to Google). No advertising trackers: Google signals are off and ad personalization is off.
- Analytics consent: banner on public pages with equal-weight Accept and Reject, choice kept 6 months in the first-party cookie `aladdin_analytics_consent`, withdrawal button in the Privacy Policy (Cookies section). Loader: `frontend/src/lib/analytics/gtm.ts`; design: `docs/superpowers/specs/2026-12-07-analytics-consent-design.md`. Analytics is built only when `NEXT_PUBLIC_GTM_ID` is set (GitHub environment `cloudflare-production`).
- Tests: `frontend/src/features/legal/legal-document.test.tsx`.
