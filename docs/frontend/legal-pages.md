# Legal pages

Public, no sign-in (`/legal/*` is outside every middleware guard), English and Arabic from the `NEXT_LOCALE` cookie, light and dark.

| Route | Content | Status |
| --- | --- | --- |
| `/legal/privacy` | Privacy Policy | Published 2026-10-17, providers updated 2026-10-28 |
| `/legal/data-deletion` | Data Deletion Instructions (Meta's "User data deletion" URL) | Published 2026-10-17 |
| `/legal/terms` | Terms of Service | Published 2026-10-18 |
| `/legal/refund` | Returns and Refund Policy | Written 2026-12-24. Shown in every environment from the next Production release |
| `/contact` | Support topics (prepared WhatsApp message), phone, email, company details | Written 2026-12-24 |

- **Refund policy ahead of central collection:** it says buyers pay Aladdin and Aladdin refunds them, but checkout still pays the seller. On 2026-12-26 the owner, aware of this, asked to publish the text unchanged, so the `isRefundPolicyVisible()` switch was removed. Still open: the Terms (sections in English and Arabic) say Aladdin does not process payments between users, which contradicts the policy; no lawyer's review is recorded.
- Design: `docs/superpowers/specs/2026-12-24-legal-pages-design.md`. All these pages and `/plans` sit in `BrandSurface` (the landing's pinned header, footer, and colours). `LegalIndex` shows the current section; `ReturnTape` takes its days from `RETURN_WINDOWS`; the policy sentences are written by hand, so change both together.
- Support phone, email, and hours: `features/contact/details.ts`. `/auth/support` stays for account recovery only.

- Copy lives in `frontend/src/features/legal/content.ts` (one typed document per locale); `LegalDocumentView` renders it. Change the copy when product behaviour changes and bump that document's date in `LEGAL_UPDATED_AT`.
- Terms cover: platform role (Aladdin connects users and is not a party to their dealings or payments), pilot status, 18+, one account per person, verification badges, user content licence, acceptable use, fees (free today; paid features only with consent), suspension, liability limits, Egyptian law and Cairo courts.
- Contact inbox for privacy and deletion requests: `info@aladdindecore.com` (owner's choice). It must stay monitored.
- Deletion is request-based: there is no in-app delete-account action yet. A request is verified, then the account and its data are deleted within 30 days; records the law requires (consent receipts, security logs, records shared with other users such as RFQs or quotes) may be kept or de-identified as the policy states. If an in-app deletion or a Meta data-deletion callback is added, update both documents.
- Processors named in the policy: Supabase (database, auth, storage; EU region), Cloudflare (hosting and Turnstile bot protection; Vercel until 2026-10-27), Resend (account emails such as contact-email verification), Google and Meta (only when the person signs in with them). No analytics or advertising trackers.
- Tests: `legal-document.test.tsx` and `return-rules.test.ts` in `frontend/src/features/legal/`, `features/contact/contact-page.test.tsx`, `features/landing/brand/landing-brand-legal-bar.test.tsx`.
