# ADR-0043 — Admin View-As session hardening

- Status: Accepted (owner request, 2026-12-09). Supersedes in part [ADR-0039](ADR-0039-admin-view-as-impersonation.md): its "Residual risks" section and the closing security-review note in "Not verified". Its other decisions stand.
- Migration `20261209220001_admin_view_as_session_hardening.sql`, applied to **Acceptance** only; **Production untouched.**

## Purpose

Close the gaps ADR-0039 recorded: the read-only transaction covers the Data API only, and an ended view kept its Auth session.

## Current decision

- **The subject's Auth session dies with the view.** `app.view_as_revoke_ended_sessions` deletes the bound `auth.sessions` row and its `auth.refresh_tokens` (only the session bound to the view and still owned by the subject; never the admin's own login session). It runs from `admin_view_as_end`, `admin_view_as_end_all`, `view_as_end_self` and `admin_view_as_begin` (which closes lapsed / replaced views). The refresh token can never mint another access token; the leftover access token is refused (`session revoked`, 42501) by the pre-request hook and by `storage_objects_session_live`.
- **Expiry sweep.** `app.view_as_sweep_expired()` closes lapsed views (audited `reason: expired`), closes views whose administrator lost `users.view_as` (`admin_unauthorised`) and revokes the sessions of every ended view. It is scheduled every minute with pg_cron **when the extension is installed** (the migration is a no-op otherwise). pg_cron is available but **not installed on Acceptance**, so there the call path is any trusted job running `select app.view_as_sweep_expired();` (e.g. a Cloudflare cron through the service connection). Until one runs, expiry is still enforced on every request by `app.view_as_session_state()`.
- **Auth account changes are refused while a view is live.** GoTrue writes `/auth/v1/user`, `/factors` and identity linking straight to `auth.users`, `auth.mfa_factors` and `auth.identities` with no JWT claims, so a custom access-token-hook claim could not stop them (GoTrue does not consult claims for these routes, and the hook is a dashboard setting, not a migration). Instead triggers raise `42501` / hint `view_as_live` when the row's user has a live view: password, e-mail, phone, `*_change` and user metadata updates, any MFA factor change, identity insert/delete. Sign-in bookkeeping and token columns are not blocked, so the server can still issue the view session. The rule fails closed: a view counts until its subject session row is really deleted, so an expired view not yet swept cannot be used to change the account either (the owner is blocked until the sweep or the next view start, which sweeps every lapsed view). A `before delete` trigger on `auth.sessions` also stops a view from signing the owner out of other sessions (`/logout?scope=others`) while the view is open and unexpired; it never blocks the revoke function, cascades (user deletion), expired sessions, or anything after the 30-minute expiry, so a missing sweep cannot extend that lock. MFA factors: every insert/delete and every update except bookkeeping (`updated_at`, `last_challenged_at`) is refused. Trade-off: the real owner cannot change those fields or sign out elsewhere during the view, and an unswept expired view keeps blocking credential changes (not session deletes) until a sweep runs, so a scheduler is required in practice (pg_cron or a trusted job).
- **Storage.** Restrictive policies on `storage.objects`: insert/update/delete only when the caller's session is not a view (`app.view_as_state_for_policy() = 'none'`); select refused for a closed view.

## Rationale

The database is the one place every route passes through, including the Auth and Storage routes that skip the Data API. The rules fail closed, except the delete-lock on the owner's other sessions, which is time-bound so a missing sweep cannot block incident response or account closure.

## Scope

View-As sessions only. The one effect on the real owner is the credential-change and sign-out-elsewhere block while their account is being viewed.

## Consequences (residual risks, replacing ADR-0039's)

- **Delete-lock exception (deliberate).** Credential-changing writes (password, e-mail, phone, MFA, identities) stay blocked with no time limit while the view's session row still exists in `auth.sessions`. Only deleting the owner's OTHER sessions is time-bound (open, unexpired view). So someone holding an expired-but-unswept view token can still sign the owner out of other sessions (availability harm only, not takeover) until the first sweep or the next view begin. The sweep is not active on Acceptance because pg_cron is not installed. Chosen because two automated security reviews asked for opposite things (bound the lock vs. keep it unbounded); bounding avoids blocking incident response and account closure (cascades, revoking a suspended account's sessions).
- The subject's access token is held by the admin's browser on the view address while the view is live (≤ 30 minutes, then refused at the database and its session deleted). Auth routes that do not write the three tables above (e.g. sending a reauthentication nonce, signing out the view's own session) are still reachable; none changes credentials.
- Without pg_cron the sweep needs a trusted caller (see above); until it runs a closed view's Auth session row can linger, but it is already refused by the database.
- The Auth cookie on the view address is not `HttpOnly` (Supabase's refresh rewrites it in the browser).
- While live, the session can appear in the subject's own sessions list (≤ 30 minutes) and `last_sign_in_at` is updated.
- Seeded users whose `auth.users` token columns are NULL cannot be loaded by the Auth admin API, so a view cannot start for them (data issue; fixed for the six Acceptance `e2e00000-…` users).

## What is deferred

Server-held / `HttpOnly` view tokens, and a scheduler for the sweep where pg_cron is not installed. Both must be revisited before Production.

## Verification

pgTAP `469_admin_view_as_impersonation_test.sql` and `474_admin_view_as_session_hardening_test.sql` run only in CI. On Acceptance the SQL behaviour was verified in rolled-back transactions; the browser flow and real `/auth/v1/user` calls were not re-run.

## Related files

- `supabase/migrations/20261209220001_admin_view_as_session_hardening.sql`
- `supabase/permissions/20261209220001.json`
- `supabase/tests/474_admin_view_as_session_hardening_test.sql`
