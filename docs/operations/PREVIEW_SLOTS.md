# PR preview slots (five fixed slots on the acceptance preview Worker)

**Status 2026-12-02: implemented in the repository, NOT enabled, NOT deployed.** Nothing runs until the owner completes the manual actions below and sets the repository variable `PREVIEW_SLOTS_ENABLED=true`. No Worker version has been uploaded and no alias moved while writing this.

## Purpose

Give each open Pull Request a reachable preview without letting a PR touch production, move another PR's preview, or run with Cloudflare credentials.

## Current decision

- **Five fixed slots** on the existing Worker `aladdin-frontend-preview` (no new Worker, no new account, no Cloudflare Git integration). Slot `N` is a Wrangler **preview alias** `slot-N`, reachable at one exact hostname:

  | Slot | Label | Hostname |
  |---|---|---|
  | 1 | `preview-slot-1` | `slot-1-aladdin-frontend-preview.bstalent9.workers.dev` |
  | 2 | `preview-slot-2` | `slot-2-aladdin-frontend-preview.bstalent9.workers.dev` |
  | 3 | `preview-slot-3` | `slot-3-aladdin-frontend-preview.bstalent9.workers.dev` |
  | 4 | `preview-slot-4` | `slot-4-aladdin-frontend-preview.bstalent9.workers.dev` |
  | 5 | `preview-slot-5` | `slot-5-aladdin-frontend-preview.bstalent9.workers.dev` |

  The hostname form comes from the installed Wrangler (`https://<alias><preview_url_suffix>`); the account subdomain `bstalent9` is taken from `frontend/wrangler.jsonc`. **Confirm the real suffix on the first upload before touching Access, Turnstile or Supabase.**
- **Allocation is manual**: the maintainer puts exactly one `preview-slot-N` label on a PR. A PR owns exactly one slot; two open PRs can never hold the same label (the deploy is refused and the PR is told why).
- **Two workflows** (`.github/workflows/`):
  1. `preview-slot-build.yml` (UNTRUSTED): `pull_request`, same-repository PRs only, builds the PR at its exact head SHA with **no secret, no Environment, no write permission**, uploads `worker/` (a dry-run bundle) and `assets/`.
  2. `preview-slot-deploy.yml` (TRUSTED, `workflow_run`, always the default branch's copy): validates, waits for the Environment approval, re-checks, then uploads the already-built artifact with `wrangler versions upload --no-bundle --preview-alias slot-N --tag pr-<PR>`. The PR's code is only uploaded, never executed on the runner.
- **Validator**: `scripts/preview-slots.mjs` (dependency-free, run from `main`), tested by `scripts/preview-slots.test.mjs` (in the existing `node --test scripts/*.test.mjs` CI step).
- **Excluded from slots**: a PR that changes `supabase/**`, `backend/**` or `edge/**` (migrations, the FastAPI backend, every edge Worker including OTP) gets no preview; slots share one acceptance database, backend and OTP Worker, and migrations are never applied automatically. Those PRs are tested through the gated acceptance process.
- **Production is untouched**: no change to `cloudflare-production.yml`, the production Wrangler environment, secrets, bindings or deploy behavior. A test fails the build if either new workflow mentions production.

## What the deploy workflow checks (all fail closed)

Before any upload: the run is a **successful, same-repository `pull_request` run of the trusted build workflow** for exactly one PR; the PR is open, targets `main`, is not from a fork and its head is **still the commit that was built** (a stale run cannot move an alias); the PR has exactly one valid slot label and no other open PR holds it; no changed file (or renamed-from path) is under an excluded prefix, and a PR with 3000+ files is refused; the artifact contains only `worker/` and `assets/`, regular files only (no symlink, hard link, traversal, `.env`, `.git`, `node_modules`), bounded size, with `worker/worker.js`; Supabase is the acceptance project, never the live one. The PR, label owner and SHA are **re-read after the approval wait, immediately before the upload**. Uploads to the same slot are serialized (`concurrency: preview-slot-N`, no cancellation); different slots run in parallel. Output values are limited to a fixed alphabet, so no PR text reaches a shell.

## Credential isolation: what is true and what is not

- **GitHub Environment approval is a human gate, not credential isolation.** Whoever approves releases the token to that job.
- The current deploy token for the preview workflow is account-wide. **Do not reuse it here.** Cloudflare's Workers authorization now supports **API tokens scoped to one Worker** (roles Metadata Read-Only, Content Read-Only, Editor, Admin; "Editor" scoped to a Worker can `wrangler deploy` that Worker; creating a Worker needs Admin at the Workers scope). Create `CLOUDFLARE_PREVIEW_SLOTS_TOKEN` as an **account-owned token with Editor on `aladdin-frontend-preview` only**, with a short expiry. Source: Cloudflare "Workers authorization" page (modified 2026-11-28); the Worker-specific page and changelog could not be read from the build environment.
- **Residual risk even with that token:** it can still deploy and roll back `aladdin-frontend-preview` (the team preview behind Access), so a malicious approved PR could replace the main preview; the PR's own code runs in the preview Worker with the acceptance secrets and bindings (`BACKEND`, `OTP_WORKER`, acceptance Supabase service role, acceptance R2). That is the accepted blast radius of a preview.
- **Not confirmed** (must be checked on a real token before enabling): that a Worker-scoped Editor token cannot read, upload to, deploy, delete or change secrets on `aladdin-frontend-production`; that it is enough for `wrangler versions upload` (service-binding validation, workers.dev subdomain and version listing may need extra read permissions); whether an upload-only role exists (the page lists no such role). **If the scoped token cannot do the upload, STOP: do not fall back to the account-wide token.**

## Shared resources and test data

All slots share the acceptance Supabase project, the acceptance R2 bucket, `aladdin-backend-preview` and the OTP preview Worker.

- **Namespace every test record with `p<PR_NUMBER>-`** (never the slot number: slots are reused, PR numbers are not): emails `p123-owner@example.test`, usernames `p123_owner`, organization and product slugs `p123-...`, names. Global unique constraints (`profiles.username`, `organizations.slug`, `marketplace_products.slug`, login email) turn a collision into a loud 23505, never a silent overwrite. **No shared hosted-E2E accounts (owner/manager/rep) on a slot.**
- **R2 keys are database-minted UUID paths** with CHECK constraints (`media_storage_key_for`); a `p<PR>-` prefix cannot go into keys and does not need to.
- **No automatic database cleanup.** `public.users` cascades to dozens of tables, `audit_log` is append-only, and the account-lifecycle plan forbids user deletion for now. Data under a `p<PR>-` prefix is harmless; cleanup needs its own design and approval.
- Per-slot origin means per-slot cookies and browser storage. The per-version variables `APP_PUBLIC_ORIGIN` and `TURNSTILE_ALLOWED_HOSTNAMES` are set to that slot's exact hostname (no wildcard).

## Manual actions before enabling (owner only; none done)

1. **Cloudflare**: create the Worker-scoped token above and test it read-only first. Zero Trust: make sure the five hostnames are covered by Access (the existing application names only `aladdin-frontend-preview.bstalent9.workers.dev`; whether it covers preview URLs is **unknown**). Do not enable the slots while they could be public.
2. **Turnstile** (acceptance widget only): add the five hostnames exactly. Never on the live widget.
3. **Supabase acceptance** (Auth, URL configuration): add `https://slot-N-aladdin-frontend-preview.bstalent9.workers.dev/**` for N = 1..5 (five exact entries, no wildcard) and update `docs/security/hosted/redirect-allowlist.expected.json` in a PR.
4. **Resend**: a separate acceptance API key on the preview Worker (the preview sends from the live `aladdindecore.com` sender today); test data uses `@example.test` addresses.
5. **GitHub**: create labels `preview-slot-1`..`preview-slot-5`; Environment `cloudflare-preview-slots` with required reviewers, secret `CLOUDFLARE_PREVIEW_SLOTS_TOKEN` (and optional `CF_ACCESS_CLIENT_ID`/`CF_ACCESS_CLIENT_SECRET`), variable `CLOUDFLARE_ACCOUNT_ID` (optional `PREVIEW_WORKERS_SUBDOMAIN`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`); repository variable `PREVIEW_SLOTS_ENABLED=true` last. Require approval for outside collaborators' workflow runs; protect `main` and keep `.github/` under CODEOWNERS review.
6. **First run is an experiment, with the owner present** (needs explicit approval): confirm that `wrangler versions upload <bundle> --no-bundle --assets <dir> --preview-alias slot-N` works with this app's bundle (extra modules, the `images` and service bindings); that the alias URL answers; that uploading a second version with the same alias moves it; that the running preview is unchanged; and what `wrangler versions list --json` shows for the alias. **The upload step is unverified until this run.**

## Known limits

- Ownership of a slot is decided by GitHub labels and open PRs, not by Cloudflare: `wrangler versions list` shows only the 10 most recent versions and does not print aliases, and there is no command to delete or reassign an alias. Freeing a slot means removing the label; the next upload moves the alias.
- The build and the deploy use the same public acceptance values by default; a changed `NEXT_PUBLIC_*` variable on only one side is not detected.
- Only same-repository PRs get a preview (forks never receive secrets). Actions are pinned by major tag like the rest of the repository; pinning by SHA is a separate hardening.

## Rollback

Set `PREVIEW_SLOTS_ENABLED` to anything but `true` (the deploy workflow stops at once) and remove the slot labels. A bad slot version never takes traffic on the main preview: slot versions are uploaded, not deployed.

## Related files

`.github/workflows/preview-slot-build.yml`, `.github/workflows/preview-slot-deploy.yml`, `scripts/preview-slots.mjs`, `scripts/preview-slots.test.mjs`, [cloudflare-frontend.md](../guides/cloudflare-frontend.md), [cloudflare-credentials-checklist.md](cloudflare-credentials-checklist.md), [ACCEPTANCE_E2E_ACCESS_TOKEN.md](ACCEPTANCE_E2E_ACCESS_TOKEN.md), [redirect-allowlist.expected.json](../security/hosted/redirect-allowlist.expected.json).
