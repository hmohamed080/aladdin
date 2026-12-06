# Change Proposal implementation (1 December 2026)

Source: "Aladdin — Product and Design Change Proposal" (18 pages). This note records what shipped in code, what did not, and
the decisions that need product approval. Task 5 (partners strip) was delivered separately and is untouched.

## Shipped

| Proposal area | Where |
|---|---|
| §03 Accordion hero (5 panels, click/tap/keyboard, hover with delay, one open, stacked on phones, optional autoplay with progress + pause, reduced motion, RTL mirror via document direction, content-driven) | `features/landing-brand/hero-accordion.tsx` (+ `.module.css`), content in `landing-sections.ts` |
| §04 Five audience cards linking to their own pages | `AUDIENCE_CARDS` in `landing-sections.ts`; desktop in `landing-brand.tsx`, phones in `landing-brand-mobile.tsx` |
| §05–§09 Five audience pages at `/for/individuals`, `/companies`, `/showrooms`, `/designers-engineers`, `/professionals` | `app/for/[audience]/page.tsx`, `features/audience-pages/` |
| Account-type-aware sign-up | `lib/taxonomy/audiences.ts`; every CTA goes to `/auth/sign-up?type=<choice>` (existing preselection) |
| §11 Marketplace home | `features/marketplace-home/`, `server/queries/marketplace-home.ts`, wired in `app/market/page.tsx` above the catalog |
| §12 Shopping journey | Already implemented on real backends (cart, checkout with Egyptian address, orders, returns); only added "recently viewed" |
| §13 Content model | `lib/site-content/` (schemas, publishing workflow, section picker); defaults are the shipped content |
| §15–§16 Brand tokens | Supporting colours + spacing scale added to `styles/tokens.css` and `design/tokens/colors.json`; landing module consumes them |

## Since 2026-12-05

Item 1 below is partly built: the tables, permissions, publish history and an Admin editor for the **Marketplace home**
(`/admin/site-content`), see [site content](../database/site-content.md). The landing and audience pages and the media
library are still not editable.

## Not shipped, and why

1. **Admin page builder UI, media library and DB tables.** Needs a migration (`site_pages`, `site_page_versions`,
   `site_media` with RLS), an RBAC permission + route rule + audit events, i18n and regenerated `database.types.ts`.
   None of that can be verified without the database, and an untested migration in `supabase/migrations` would auto-apply
   (ADR-0002). The code layer is ready for it: schemas validate drafts and published rows, `workflow.ts` encodes
   Draft → Review → Approve → Publish (+ schedule, rollback, no self-approval) and the loader rule is "published and valid,
   else shipped default". The marketplace home loader (`loadMarketplaceHomeContent`) is the single place to switch to it.
2. **Account model.** Resolved by the owner: the nine-account canon stays (see Decisions). Nothing to change in code.
3. **Marketplace sections without data.** *Best sellers* (no sales ranking exists; "New arrivals" is shown instead),
   *newsletter* (no subscription backend), *flash-deal discounts* (no compare-at price in the catalog; the flash rail shows
   real products of one category with a countdown to its scheduled `endsAt`). *Deals bar, campaign hero, flash rail and
   collection banner* render only inside their scheduled window; none ships by default, so there is no fixed campaign date.
4. **Open registrations.** Personal, Engineer and Contractor sign-up are still "coming soon" in
   `lib/onboarding/account-types.ts`. Audience pages preselect the type and say registration opens soon; sign-up ignores it.
5. **Fonts/licences, SVG logo master, Motion library, Chart.js/React Aria.** Hero uses CSS transitions (no new dependency).
   Hurme / 29LT Bukra are already bundled; web-licence confirmation and the SVG logo are open items for the owner.
6. **English landing.** The landing page is Arabic-only by existing design; the new sections are RTL and mirror correctly if
   a locale is introduced. Marketplace home copy is bilingual.

## Decisions (owner, 2026-12-01)

- **Keep all nine accounts**: showroom, supplier, manufacturer, importer, craftsman, sales team, contractor, engineer, personal. No account is retired; the existing canon is unchanged.
- **Sales team** may join a showroom, supplier, manufacturer, importer, contractor or engineer. What a sales member may do is **not decided yet**; no sales-team behaviour changes until it is.
- **No separate designer account.** The Engineer account is presented as "designers and engineers".

## Still open

- Open Personal / Engineer / Contractor registration now?
- Approve the five hero messages and the Arabic audience copy (first draft).
- Approve the migration + permission design before the admin builder is written.
