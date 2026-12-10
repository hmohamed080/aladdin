# ADR-0039 — Admin View-As: the account opens as its owner sees it (read-only impersonation on a separate address)

- Status: Accepted (owner request, 2026-12-08). Refines `docs/admin/ADMIN_VIEW_AS_ARCHITECTURE.md` (the data-reader design of PR #372). Migration `20261209200001` applied to the **Acceptance** database only (owner approved); **Production untouched.** **Superseded in part by [ADR-0043](ADR-0043-admin-view-as-session-hardening.md)** (2026-12-09): the residual risks.

## Context

The first View-As (PR #372) showed an account's data inside the admin console. The owner wants the real thing: click the eye and see **exactly what the account owner sees** (their own workspace screens), read-only, **without leaving the admin session**, limited to **Profile and Settings**.

## Decisions

1. **Impersonation, not a re-skin.** The server issues a real Auth session for the subject (`auth.admin.generateLink` + `verifyOtp`, service role, never exposed) and the account's own pages render with it.
2. **A separate web address** (`VIEW_AS_ORIGIN`, a second host on the same app). Cookies are per host, so the admin's session on the admin address is never touched and the viewed session lives only on the view address, in a **new tab**. The admin tab calls `POST /admin/users/<id>/view/start` (same-origin, `users.view_as`, audited `admin_view_as_begin`), then an auto-submitting form posts a **sealed one-minute ticket** (AES-256-GCM, `VIEW_AS_TICKET_KEY`, 32 bytes base64) to `${VIEW_AS_ORIGIN}/view-as/enter`, which clears any old Auth cookie there, stores the session and lands on `/home/profile`.
3. **Three independent walls keep it read-only and short:**
   - the middleware on the view address answers only `/home/profile` and `/home/settings` (and below), refuses every non-GET with 403 and redirects any other page to the profile;
   - the database: the subject's Auth `session_id` is bound to the audited row (`admin_view_as_attach_session`) and `app.api_pre_request` puts **every** Data API transaction of that session in `READ ONLY` (error 25006), and refuses it outright (42501, hint `view_as_ended`) once the view ended or expired;
   - the view has the audit trail: one `admin_view_sessions` row per view, `admin.view_as.*` entries in `audit_log` with the **admin** as actor, 30-minute non-sliding expiry.
4. **One view at a time per admin** (the view address keeps one login per browser): opening a view ends the admin's other live views (`admin_view_as_end_all`).
5. **No banner, no visible expiry; access closes when the person leaves.** The page looks exactly as its owner sees it. A tiny client guard on the view address (Navigation API / click fallback, `pagehide` + `sendBeacon`) calls `POST /view-as/end` (→ `view_as_end_self`, signs out only that Auth session, clears the cookies) when the tab is closed or navigates to another address; moving between profile and settings, or reloading, keeps the view, and a page restored from the back/forward cache reloads. The beacon is best effort, so the 30-minute database window still ends every view. `view_as_end_self` is the one call `app.api_pre_request` does not put in a read-only transaction (otherwise a view could not be closed). A lapsed or ended view shows `/view-as/closed`; an account that has not finished registering shows `/view-as/closed?r=incomplete`.
5b. **Fast, same tab.** The eye opens the view in the same tab (the admin session lives on the other address, so the admin stays signed in and Back returns to the list; leaving the view address ends the view); `view/start` runs the permission check alongside `admin_view_as_end_all`, and `/view-as/enter` makes no extra round trip (the middleware refuses any session that is not a live view). In-app links to pages that are not viewable are disabled (CSS in the server HTML + a click guard) instead of redirecting. The view's read-only asset prefixes (`/api/`, `/p/media/`, `/p/cover/`, `/market/media/`, `/site-media/`) are GET-only.
5d. **Kinds: craftsman, engineer, showroom** (`frontend/src/lib/admin/view-as/registry.ts`; `app.view_as_kind_matches`; the audited row's `account_kind` check allows exactly these). Craftsman and engineer open on `/home/profile` and show `/home/profile` + `/home/settings`; a showroom opens on `/showroom/settings` (its business settings; an account with no business falls back to `/settings/profile`). The eye sends the kind, the server seals the kind's landing into the ticket, and the database still decides the classification. A refused page goes back to the profile/landing through a `view_as_landing` cookie (a listed path, never a free URL). The guard (and the disabled-link CSS) is mounted in the root layout so it covers every page of the view.
5e. **The initiating admin is revalidated on every request** (`app.view_as_admin_authorised` inside `app.view_as_session_state`): if `users.view_as` is revoked or the admin is suspended/deactivated, the view is closed on its next request. Leaving the page also resets the guard after a client-side navigation (`navigatesuccess`).
5c. **Craftsman classification** follows the Admin directory (`app.user_account_type`) as well as `users.primary_account_type`.
6. **Switch:** `ADMIN_VIEW_AS_ENABLED` plus `VIEW_AS_ORIGIN` and `VIEW_AS_TICKET_KEY` (all three) and a service-role key. With any missing, `view/start` answers 404 and nothing is issued.

## Residual risks (accepted, documented)

- The subject's access token is held by the admin's browser on the view address. Calls outside PostgREST (Auth `/auth/v1/user`) are not covered by the read-only transaction; password and email changes still need the subject's confirmation.
- An expired view is refused by the database but its Auth session row is not deleted by a sweep yet (follow-up: a scheduled job that signs out expired view sessions).
- The Auth cookie on the view address is not `HttpOnly` (Supabase's refresh rewrites it in the browser).
- While live, the session can appear in the subject's own sessions list (≤ 30 minutes) and `last_sign_in_at` is updated.
- Seeded users whose `auth.users` token columns are NULL cannot be loaded by the Auth admin API, so a view cannot start for them (data issue; fixed for the six Acceptance `e2e00000-…` users).

## Deferred

Other account kinds (supplier, manufacturer, importer, contractor, sales, personal: registry entry + `app.view_as_kind_matches` branch + landing), organizations, the expiry sweep, a second production domain on the same Cloudflare Worker.

## Not verified

pgTAP `469_admin_view_as_impersonation_test.sql` runs only in CI. Browser-verified on Acceptance with real craftsman accounts (test, ahmed test, Ahmed, test test, ام احمد/احمد محمد): new tab on the view address, no banner, only profile/settings enabled, typed URLs redirected, writes 403, leaving the page ends the audited row, admin tab stays signed in. The four `TEST-E2E C*` accounts show the "not ready" page (registration incomplete). The browser Back button itself was not isolated (history entries on the same address count as staying). Security-review note: read-only is enforced on PostgREST only; Storage and Auth-user endpoints are not covered (see residual risks); suggested hardening (delete the bound `auth.sessions` row on end/expiry, Storage policies, HttpOnly/server-held tokens) is not done.
