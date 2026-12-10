# ADR-0039 addendum — Admin View-As: the viewed account's tokens stay on the server

- Status: Accepted and implemented (owner request, 2026-12-09). Refines [ADR-0039](ADR-0039-admin-view-as-impersonation.md) and [ADR-0043](ADR-0043-admin-view-as-session-hardening.md); supersedes their residual risks "the subject's access token is held by the admin's browser" and "the Auth cookie on the view address is not `HttpOnly`". Everything else in both stands (session deleted on end, account and Storage changes refused while viewed, `/view-as/end` GET changes nothing). Numbered as an addendum so it takes no ADR number from parallel branches.
- Database: **no change** (no migration, no pgTAP, no permission-contract change). Frontend only.

## Problem

ADR-0039 hands the admin's browser a REAL Supabase Auth session of the viewed person (access + refresh token) in a cookie on the view address, readable by script (`@supabase/ssr` cookies are shared with the browser client, so not HttpOnly). Read-only was enforced only below the browser (middleware walls, PostgREST pre-request hook, Auth-change triggers, Storage policies). The owner wants the root fix: **the browser must never hold a token that works against Supabase.**

## What constrains the design (this codebase)

- Next.js App Router on Cloudflare Workers (OpenNext). Every page, route handler and Server Action obtains its client through `getServerSupabase()` / `createServerClient`, which read the session **from request cookies** (`@supabase/ssr`). ~100 files; none should change.
- The middleware already rewrites the in-flight request's cookies (`request.cookies.set` + `NextResponse.next({ request })`) to hand refreshed sessions downstream.
- The view address is its own host (host-only cookies, ADR-0039), the 60-second sealed ticket already carries the session from the admin host, the guard/"leave ends the view" and the same-tab/Back behaviour must not change, no banner, minimum requests.
- Media routes (`/api/media`, `/p/media`) are excluded from the middleware matcher and authorize through the cookie session themselves.

## Options

### A. Sealed HttpOnly cookie, opened by the middleware (recommended, implemented)

The cookie `view_as_session` (HttpOnly, Secure, SameSite=Lax, host-only, Max-Age ≤ 30 min and ≤ the token's own expiry) holds the **access token sealed with AES-256-GCM** (`VIEW_AS_TICKET_KEY`, purpose-bound additional data so a ticket is never a cookie). The browser cannot read it, and cannot present it to Supabase: it is ciphertext. On every view-address request the middleware opens it and puts a **synthetic Supabase session cookie on the in-flight request only** (built from the access token; empty refresh token; user rebuilt from the token's claims), so every existing loader keeps working. Nothing Supabase-shaped is ever written to a response on that address. The **refresh token is dropped on the server at issue time**: nothing can mint another token, the view simply ends when the access token ends (window 30 min, token life default 1 h).
- Effort: small (this PR): one pure module, middleware translation, enter/end routes, matcher entry for media. No storage, no binding, no migration.
- Cost per request: one WebCrypto decrypt (microseconds); the single `view_as_context` round trip is unchanged.
- Risks: the sealed cookie is still a bearer secret for **our own view address** (it cannot be revoked cookie-side). Mitigated by what already exists: HttpOnly (no script exfiltration), read-only walls, database ends the view and deletes the Auth session, the cookie is refused after expiry. Key `VIEW_AS_TICKET_KEY` protects both ticket and cookie; rotating it ends all views (acceptable, they last ≤ 30 min).

### B. Opaque view id cookie + server-side store

Cookie holds a random id; tokens (even the refresh token) live in a store (Workers KV / D1 / a Postgres table via service role); the middleware looks the id up and injects the same synthetic cookie.
- Effort: medium-large: new binding or table + migration + cleanup, per-request store read (extra request; KV is eventually consistent, which hurts "end view" on the next request), more secrets surface.
- Gain over A: cookie-side revocation, refresh possible. Not needed: the database already revokes the underlying Auth session, and the view is short.
- Rejected for now; A's `openViewSession` seam is where B would plug in.

### C. Server-rendered proxy / dedicated read-only render path

Render profile/settings from a purpose-built server loader (or reverse-proxy the pages), with no session cookie at all.
- Effort: large and divergent: the owner-visible pages are the real pages; re-implementing them (or proxying HTML with asset and Server Action rewriting) breaks "looks exactly as its owner sees it", and forks every future change.
- Rejected.

## Decision

Option A. It meets every accepted behaviour unchanged: same tab and Back (no navigation change), no banner, only profile/settings viewable with links to others disabled, leaving the page ends the view (beacon still reaches `/view-as/end`, which now opens the sealed cookie server-side), admin stays signed in on the admin host, craftsman/engineer/showroom kinds, one extra request: none.

## What changed

- `lib/admin/view-as/ticket.ts`: seals are bound to a purpose; the ticket no longer carries a refresh token.
- `lib/admin/view-as/session-cookie.ts` (new): seal/open the cookie, synthetic Supabase cookie, JWT claim reader.
- `app/admin/users/[id]/view/start`: ticket without refresh token; `issueViewAsSession` no longer returns the refresh token.
- `app/view-as/enter`: seals the HttpOnly cookie instead of `setSession`; clears every old Supabase cookie by name.
- `middleware.ts` (view address only): refuses any Supabase cookie sent by the browser; opens the sealed cookie into the synthetic one for the request; never emits Supabase cookies (a refresh attempt cannot leak a token); media routes are brought back into the matcher only for requests carrying `view_as_session`, and take the translated session without the live-view round trip (the database authorizes each read).
- `app/view-as/end`: the origin-checked POST ends the view with the server-held token (`view_as_end_self` + Auth session delete) and clears the cookies; GET only redirects (unchanged from ADR-0043).
- Tests: `session-cookie.test.ts`, `middleware.view-as.test.ts`, `view-as/enter/route.test.ts`, `view-as/end/route.test.ts`, updated start/ticket tests.

## Residual risks (accepted, documented)

- The admin's browser holds a sealed cookie valid only on the view address; it is usable there for ≤ 30 minutes, read-only, and ends with the view. It can be replayed (like any session cookie) from the same browser; it cannot reach Supabase.
- Without a refresh token the view ends when the access token ends; if the project's JWT expiry were set shorter than 30 minutes, views would be shorter. Default is 1 hour (hosted Acceptance setting not inspected).
- Server code on the view address runs with the viewed account's real access token, as before. Server-side leaks (logging a token, forwarding it) remain the app's responsibility; this change only removes the browser from the trust path.
- The ticket (admin → view host) is still a sealed form field in the browser for 60 seconds; it is ciphertext, bound to purpose, single use in practice (any replay yields the same read-only view).

## Not verified

No browser run against Acceptance in this change (needs `VIEW_AS_ORIGIN`/`VIEW_AS_TICKET_KEY` and the second host). Verified with vitest (real `@supabase/ssr` reads the synthetic cookie), `tsc`, eslint. Not exercised: Cloudflare/OpenNext behaviour of the cookie-conditioned `matcher` entry and of request-cookie override headers on the Worker (the existing middleware already relies on the latter for refreshed sessions).

## Cookie size (2026-12-10)

A browser drops a cookie over about 4 KB without an error. The sealed value is therefore cut into `view_as_session`, `view_as_session.1`, ... (at most five parts of 3600 characters). Unused part names are cleared on every new view; a token that does not fit is refused at `/view-as/enter`.
