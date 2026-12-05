# Supabase Setup

Supabase is the data platform and the **only** schema source of truth (ADR-0002). See `supabase/AGENTS.md`.

## Prerequisites

- Docker (only for the local stack, which runs in containers)
- Supabase CLI — available via the pnpm workspace: `pnpm supabase <cmd>` (declared as a root devDependency)

## Without Docker: run the web app against Acceptance

The local stack below is the default. A developer who does not run Docker can point the local web app at the Acceptance (preview) project instead. **Local actions then read and write shared Acceptance data.** Never point a local app at Production.

In `frontend/.env.local` (never committed):

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_APP_ENV` | `local` |
| `NEXT_PUBLIC_SUPABASE_URL` | the Acceptance project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | the Acceptance publishable key |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | the Acceptance Turnstile site key (the Cloudflare test key fails: Acceptance Auth verifies the token) |
| `SUPABASE_SERVICE_ROLE_KEY` | the Acceptance service-role key (secret; Supabase dashboard, API keys) |
| `AUTH_PASSWORD_PREVIEW_GRANT_SECRET` | any new local random value, 32+ characters |
| `R2_STORAGE_ENABLED` | `false` (the media guard refuses a local run against a hosted project) |
| `MEDIA_LEGACY_STORAGE_WRITES` | `false` (no uploads into Acceptance Supabase Storage) |

The Acceptance Turnstile widget must list `localhost` under its hostnames, otherwise the widget fails with error `110200`.

Limits:

- Uploads are paused, and media stored in R2 may not display.
- Migrations cannot be tried locally; database and browser tests that need the local stack run in GitHub Actions only.
- Never run `supabase db reset --linked` or push migrations from a laptop; Acceptance changes follow the reviewed workflow.
- Not verified: password sign-in and Google/Facebook sign-in from `localhost`. Social sign-in needs the local URL in the project's Auth redirect URLs.

## Start the local stack

```bash
pnpm install                 # ensures the supabase CLI is available
pnpm supabase start          # boots Postgres, Auth, Storage, Studio, etc.
```

`pnpm supabase status` prints the local URLs and keys. Put the API URL + anon key into `frontend/.env.local` and `backend/.env`.

## Migrations

```bash
pnpm supabase migration new <descriptive_name>   # new supabase/migrations/*.sql
pnpm supabase db reset                            # re-apply all migrations + seed.sql
pnpm supabase db lint                             # lint migrations
```

The foundation ships `supabase/migrations/*_extensions.sql` (pgcrypto, pg_trgm, vector, postgis) only — **no product tables** without an approved spec.

## Rules (must-read)

- RLS is mandatory on tenant/user/verification/sales/project/file/AI tables; every policy needs tests in `supabase/tests/`.
- `service_role` key is server-only — never in browser code.
- Never modify Production schema by hand — only via migrations.

## Seed

Local, synthetic seed data goes in `supabase/seed.sql` (applied by `db reset`). Do not seed real/PII data.
