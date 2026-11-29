# Marketplace orders: gated PRODUCTION plan (246 -> 267) - 2026-11-28

Status: **database applied on Production 2026-11-29 (`PASS`); timers Worker running; frontend not released.** The plan was prepared on 2026-11-28; the note before section 3 says which parts describe that day.

## Purpose

One runbook for taking Production from the Marketplace catalogue (246 migrations) to the Marketplace order flow (267), and for everything else Production needs before buyers can order: backup, frontend, flags, timers, phone verification, security, admin permissions, video, rollback and the tests still open.

## Current decision

- Plan name **`prod-marketplace-orders`** in `scripts/hosted-db/acceptance-gate.mjs` (target `production`): **246 (`20261124120001`) -> 267 (`20261128150001`)**, 21 migrations, one plain push, never `--include-all`. It is the Acceptance plans `marketplace-orders` (246 -> 264), `marketplace-clarity` (264 -> 266) and `marketplace-retest` (266 -> 267) combined: the pending list, the expected catalog changes (342 listed objects) and the forward-fixes come from those three plans in code, not from a second typed list.
- Permission contracts: before `20261124120001`, after `20261128150001`.
- Recovery: a restore-verified Production snapshot taken at **246 or later** (mandatory), plus the forward-fixes `marketplace-retest-restore-previous.sql`, **then** `marketplace-clarity-restore-previous.sql`, **then** `marketplace-orders-remove.sql`.
- The plan was first prepared as 246 -> 266 and extended after PR #298 merged to `main` (`52789fe7`). `marketplace-retest` has since been applied on Acceptance (267, PR #299).
- **Snapshot pinned (2026-11-29):** `aladdin-production-20261129T075658Z`, restore test PASS, Production at 246. Without this label the recovery gate refuses before the password prompt. A pin is not a GO: the preflight and the owner's explicit GO are still needed.
- **Owner decision 2026-11-28 (release rule): Production now gets what Acceptance has today; problems found later are fixed on Acceptance first and then released to Production.** Reading used here: the remaining tests, a soak period and the open findings (F23, F29 to F32, the partial F21 and F24) do **not** block this release; PRs not applied on Acceptance (#296, #284, #244) are not part of it and must not merge to `main` before the Production apply; video stays off, as on Acceptance. The safety gates stay: restore-tested backup, preflight, the owner's GO, and C8 and C9.
- Acceptance on 2026-11-28 (read-only): 267 migrations, latest `20261128150001`, the same end state as this plan. Frontend `827fea7b` and its signed-in retest are recorded in PR #299.
- **Owner decision 2026-11-28 (D1): ordering is on from the first day** of the Production launch. There is no browse-only stage: the first Marketplace frontend release carries both flags. The other product choices are listed in "What is deferred" as open.
- Recorded owner decision (Acceptance test log): findings **F01-F30 are fixed, or decided, before Production**; the remaining tests wait until the owner asks for them.

## Rationale

- One plan instead of two: a plain push always sends every unapplied local migration, so a `246 -> 264` push from current `main` is impossible; and Production has no order, payment proof or Marketplace product for an intermediate step to protect, so splitting buys nothing.
- Data is the cheapest it will ever be: 0 orders, 0 products. The forward-fixes work only until the new application writes data.
- Database first, frontend second: the current Production frontend keeps every function it calls (no public function is removed or changes signature between 246 and 267); the new frontend needs the new functions.

## Scope

### 1. Production state, read live on 2026-11-28 (about 14:40-16:00Z)

| Item | Value |
|---|---|
| Migrations | **246**, latest `20261124120001` (read again 15:59Z); the version list is identical to the first 246 files on `main` (compared at `e1692e4f`) |
| Pending on `main` (`52789fe7`) | exactly **21** |
| Marketplace orders / payment proofs | **0 / 0** (nothing of the old order model is open, so the migration cannot refuse for that) |
| Marketplace products, images, videos, notifications, platform events | 0 |
| Sellers | 1 approved (has a slug; payment settings and delivery settings not ready; no branch address) |
| Marketplace switch | **open** (set 2026-11-25T09:20Z); `media_verification_ready` true |
| Notification templates / owner-message presets | 8 (none edited) / 15 |
| Users | 1108 profiles; **31 with a verified mobile** |
| Admin roles (active) | Super Admin 1, Administrator 1, Moderator 1, Support 0 |
| Catalog compared with a local 246 database | Same, except: the hosted-only table `app.storage_write_closure_saved`; **9 functions stored with CRLF line endings** (identical after normalising; the plan touches none of them); the same 221 values of `ck_audit_action_known` in a different order (the plan does not change it) |
| Public site | `/api/health` 200; `/market` shows "coming soon" |

Open work that changes this plan if it lands on `main` before the apply (checked 2026-11-28):

| PR | Adds | Effect |
|---|---|---|
| #296 (Engineer account; conflicting with `main` now) | `20261128130001`-`20261128130007` | **not in this plan.** Their versions sort **before** the plan's last one, `20261128150001`. If merged before the apply, the `drift` check refuses until a plan lists them, with their contract, changed objects and forward-fix, and the retest recovery is re-checked. If a database already has `20261128150001` when they arrive, they are out of order there and a plain push is not enough (renumbering them avoids that) |
| #284 (draft, backup console) | `20261126130001` | inside the plan's range: same two effects |
| #244 (draft) | `20261123090001` | older than Production's latest: a plain push is not enough |

### 2. What the 21 migrations do, and what is live the moment they run

Details: [`MARKETPLACE_ORDERS_ACCEPTANCE_PLAN_20261126.md`](MARKETPLACE_ORDERS_ACCEPTANCE_PLAN_20261126.md), [`MARKETPLACE_CLARITY_ACCEPTANCE_PLAN_20261128.md`](MARKETPLACE_CLARITY_ACCEPTANCE_PLAN_20261128.md) and [`MARKETPLACE_RETEST_ACCEPTANCE_PLAN_20261128.md`](MARKETPLACE_RETEST_ACCEPTANCE_PLAN_20261128.md) (functions only: invoice seller address fallback, money text in notifications, waybill payment status). 21 new tables, all with RLS and no anonymous privilege. Seeds: notification templates 8 -> 39, owner-message presets 15 -> 35, 6 return reason rules, 1 upload-limit settings row, 2 admin permissions. No existing row is rewritten on Production (the order backfill has 0 orders).

Live **before** any new frontend: the upload limits (today: fixed 50 per hour per user and per organization; after: 50 successful and 150 attempts per hour and 1024 MB, admin-settable, with exemptions), the independent-publisher publishing guard, the stale-backup expiry in the backup ledger, pinned `search_path` on every function, and the new order, payment and return rules in the database.

**Applied 2026-11-29** from `main` `f63d593c` with `aladdin-production-20261129T075658Z`; result `PASS`, history 267. The state, the conditions' progress and what remains are in [`RUNTIME_STATE.md`](RUNTIME_STATE.md). The sections about the state before the apply describe 2026-11-28.

**Released 2026-11-29:** frontend `09d37006` at 100% (10% step skipped on the owner's command). See [`RUNTIME_STATE.md`](RUNTIME_STATE.md).

### 3. Conditions before the apply

| # | Condition | Who | State |
|---|---|---|---|
| C1 | The plan merged | owner | done (PR #297, 2026-11-29) |
| C2 | Acceptance has the same migrations as this plan's end state (267) and the frontend to release | owner / test session | database read 2026-11-28; frontend and retest merged in PR #299 |
| C3 | Soak period on Acceptance | owner | not required (release rule, 2026-11-28) |
| C4 | New Production backup taken at 246, restore test `RESULT: PASS`, then a pin PR (below) | owner | done (PR #301) |
| C5 | `main` holds no migration outside the plan (#296, #284, #244) | owner (merge order) | held at the apply |
| C6 | Rollback frontend version recorded from the live dashboard | owner | `1babd2c0-ded2-4e44-a73e-982e62179485` (read 2026-11-29) |
| C7 | Launch posture: ordering from the first day (D1); the Marketplace switch stays open (D2) | owner | decided |
| C8 | Timers Worker for Production: approved (2026-11-28); deployed with its two secrets right after the apply, before the frontend release (6.3) | owner | done 2026-11-29, tick read at 09:20Z |
| C9 | Before the release with ordering on: live phone verification confirmed and one real checkout verification passed (6.2) | owner | done 2026-11-29 on the 0% Production version |
| C10 | Frontend flag PR (6.1) reviewed; merged only for the release | owner | done (PR #302); released 2026-11-29 |

**C4, the snapshot.** Pinned: `aladdin-production-20261129T075658Z` (backup run `46240248949`, restore run `46241334449`, `RESULT: PASS`, sha256 `9b06844c9f768790ca57675dbf0174b5a5d583e865663c9105350fbf88e86260`, schema fingerprint exact, 213 tables / 33617 rows exact, 1361 media files with 21 of 21 samples restored, 246 migrations). Taken 2026-11-29 07:56Z; **a restore loses everything written after that time**, so if the apply waits long enough for that to matter, take and restore-test a newer backup and pin it the same way.

### 4. Apply checklist (nothing here has been executed)

PowerShell, from a checkout of `origin/main` with a clean tree. Use Git Bash by full path: plain `bash` is WSL and has no Node.

1. Record the frontend version serving 100% on `aladdin-frontend-production` (rollback target; last recorded `1babd2c0-ded2-4e44-a73e-982e62179485`, from `d33afa66`) and list its variables and secrets (needed in section 6.2).
2. Preflight, read-only:
   ```powershell
   & "C:\Program Files\Git\bin\bash.exe" scripts/hosted-db/production-preflight.sh prod-marketplace-orders
   ```
   Expected: HEAD = origin/main, `drift` ok, 246 applied, exactly the 21 pending, plain push, history guard passes.
3. Apply, at a quiet hour (the post check fails if the number of storage objects or media location rows changes during the push), on an explicit GO:
   ```powershell
   & "C:\Program Files\Git\bin\bash.exe" scripts/hosted-db/production-apply.sh --plan prod-marketplace-orders --sha (git rev-parse origin/main) --backup-label aladdin-production-20261129T075658Z
   ```
   Hidden password prompt, read-only pre-checks (history, dry run, function permissions, counts, structure, catalog fingerprint, `marketplace-orders-smoke.sql` "pre"), typed `APPLY prod-marketplace-orders TO PRODUCTION`, push, then: history 267, permissions `20261128150001`, counts, structure, catalog diff = exactly the plan's list, and the orders, clarity and retest "post" smokes. Expected end: `PASS`.
   There is no clarity or retest "pre" smoke: their queries read tables that the same push creates.
   If the push stops midway: do not retry. History stops at the failing file; read `supabase migration list --linked` and decide recovery (section 9).
4. Frontend (with both flags), **after** the database: workflow `cloudflare-production.yml`, `stage = frontend-upload`, `media_mode = match-live`, same commit. The new version serves 0%. Then:
   ```powershell
   node frontend/scripts/check-cloudflare-production.mjs --verify-version <version id>
   ```
   This compares only the three media flags; compare every other variable and secret by hand against step 1. Promote 10%, watch errors, then 100%, each on its own approval.
5. Anonymous HTTP smoke:
   ```powershell
   $env:SMOKE_TARGET = "production"
   ```
   ```powershell
   $env:SMOKE_URL = "https://kkpkgjrweysgvhvkhzun.supabase.co"
   ```
   ```powershell
   $env:SMOKE_PUBLISHABLE_KEY = "<Production publishable key>"
   ```
   ```powershell
   node scripts/hosted-db/marketplace-v2-smoke.mjs http
   ```
   Add `$env:SMOKE_EXPECT_OPEN = "false"` if the Marketplace was closed on purpose.
6. Owner steps in the product: assign the two review permissions to someone if wanted (optional, any time, 6.6), complete the seller's payment methods, delivery settings and branch address, start the timers (6.3) **before** ordering is on.
7. Record versions, snapshot label and counts in `RUNTIME_STATE.md` and `AGENT_WORK_LOG.md`.

### 5. Recommended order

backup + restore test + pin -> preflight -> apply -> timers running -> frontend upload at 0% with **both** flags -> seller setup **on that version** (the settings pages exist only with the flags, corrected 2026-11-29) -> checks on that version (phone verification inside checkout) -> 10% -> 100% -> watch.

Timers and phone verification come **before** any buyer can reach the release, because ordering is on from the first day. The rollback target is the previous version, which has no Marketplace: to keep browsing while stopping ordering, a second build with `NEXT_PUBLIC_MARKETPLACE_ORDERING` off must be uploaded (upload it beforehand if that fallback is wanted).

The checks at 0% act on real Production data: a real test order closes the forward-fix window (section 9).

### 6. Everything Production needs besides the database

#### 6.1 Frontend flags

Before the flag PR Production set **neither** flag. Browser code reads them, so they must exist **at build time** (the `env` block of `.github/workflows/cloudflare-production.yml`) **and** in `env.production.vars` of `frontend/wrangler.jsonc` (the preview has both). The flag PR of 2026-11-29 sets both in both places.

| Flag | Turns on |
|---|---|
| `NEXT_PUBLIC_MARKETPLACE_PREVIEW` | the public Marketplace (`/market`, product and seller pages), the showroom Marketplace area and its navigation, `/settings/addresses` |
| `NEXT_PUBLIC_MARKETPLACE_ORDERING` (needs PREVIEW) | cart, checkout, orders, returns, add to cart |

No map provider is configured (`NEXT_PUBLIC_MAPS_PROVIDER` unset).

#### 6.2 Phone verification and WhatsApp (**check before ordering**)

- Checkout refuses a buyer whose recipient mobile is not the account's verified mobile (`phone_unverified`). Only **31 of 1108** profiles are verified, so almost every buyer must verify inside checkout.
- **Audit 2026-11-28 (read-only, at about 16:45Z: Cloudflare, both databases, both Worker D1 databases).** WhatsApp delivery is **on in both environments**; earlier records that call it off are out of date.

  | | Acceptance (`aladdin-whatsapp-otp-preview`) | Production (`aladdin-whatsapp-otp-production`) |
  |---|---|---|
  | Environment permit `WHATSAPP_DELIVERY_ENABLED` on the live version | `true` | `true` |
  | D1 delivery switch | on (version 5) | on (version 1) |
  | Signed attestation from the app | under 2 minutes old | under 2 minutes old |
  | Database: verification and phone sign-up | both enabled | both enabled |
  | D1 daily limit / hard ceiling | 20 / 50 | 1000 / 2000 |
  | Sends in the Worker journal | none (last code request in the database 2026-11-10) | 8 accepted by Meta, 2026-11-21 to 2026-11-25 |
  | Database codes requested / used | 14 / 3 | 52 / 32 (last used 2026-11-24; last 7 days 8 / 3) |

  Not proven: that a message reaches a handset now (Meta accepting it is not delivery), and the values of the app's `PHONE_*` entries (both frontends carry them as secrets; only the names can be read).
- Owner check before the release: one real verification inside checkout (test T54) on Acceptance and on the 0% Production version. The `PHONE_*` entries are secrets, so a frontend deploy keeps them.

#### 6.3 Timers Worker

- Without it nothing runs the 72-hour seller deadline, reminders, escalations, automatic cancellation or the checkout-session purge, while the pages promise them (finding F23).
- **Owner decision 2026-11-28 (D4): the timers Worker is approved for Production** at the launch. Its configuration is `env.production` in `edge/marketplace-timers-worker/wrangler.jsonc` (`aladdin-marketplace-timers-production`, private, cron every 5 minutes). The Production Worker is not deployed and has no secret. **Acceptance (2026-11-28):** the Worker did not exist on Cloudflare; on the owner's instruction it was deployed (version `f99468fc-8cdf-420d-8590-d92e1b153ae8`, cron every 5 minutes) and `SUPABASE_URL` set. The owner set `SUPABASE_SERVICE_ROLE_KEY` on 2026-11-29 and the first tick was read live at 07:00:44Z (`ok`, 0 processed, 0 errors). No timer was due, so reminders and cancellation are still to be seen (T40, F23).
- At the launch, after the apply, the owner runs from the merged `main` checkout (wrangler comes from `frontend/node_modules`):
  ```powershell
  cd edge/marketplace-timers-worker
  ```
  ```powershell
  ..\..\frontend\node_modules\.bin\wrangler deploy --env production
  ```
  ```powershell
  ..\..\frontend\node_modules\.bin\wrangler secret put SUPABASE_URL --env production
  ```
  ```powershell
  ..\..\frontend\node_modules\.bin\wrangler secret put SUPABASE_SERVICE_ROLE_KEY --env production
  ```
  The URL is the Production project's (`https://kkpkgjrweysgvhvkhzun.supabase.co`); the key is typed at the prompt only. Ticks before both secrets exist fail and change nothing. Then check Workers observability for `marketplace-timers ok ... errors=0` every 5 minutes. **Without `--env production` the command targets Acceptance.**
- Stop-gap: `scripts/marketplace-timers.mjs --execute`, which refuses Production unless `MARKETPLACE_TIMERS_APPROVED_PROJECT=kkpkgjrweysgvhvkhzun`.
- Start it only after migration `20261128090001` is applied (F24: before it, return reminders repeat on every run).

#### 6.4 Video (Production-plan item only; stays off)

No `VIDEO_ENABLED`, no `aladdin-media-edge` Worker on Production, no transcode host, and buyer playback is not built. The database part already exists since 246. It is **not** part of this release; follow [`MARKETPLACE_VIDEO_ENABLEMENT_PLAN_20261125.md`](MARKETPLACE_VIDEO_ENABLEMENT_PLAN_20261125.md) (Acceptance first).

#### 6.5 Security settings

- Hosted Turnstile CAPTCHA protection: recorded ON since 2026-10-28 (not re-read).
- Security advisors on Production (2026-11-28): no error level. Warnings: [leaked password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection) is **off** (owner decision); 9 functions without a pinned `search_path` (fixed by `20261126120002` in this plan); `SECURITY DEFINER` functions executable by anonymous (20) and signed-in (422) callers (the application's RPC design, held by the permission contracts); 66 tables with RLS and no policy (informational; reached only through functions).
- 0 public tables without RLS today; the post smoke requires the same for the new ones.
- The two new Worker secrets (6.3) hold the service-role key: set them with the hidden prompt, never in a file.

#### 6.6 Admin permissions

- **Owner decision 2026-11-28 (D6): same as Acceptance, and assignable.** `marketplace_payment_complaints.review` and `marketplace_returns.review` are grantable permissions: after the apply the Super Admin holds them (locked) and **can assign them to someone at any time** from the product, by putting them on a role (a new one, or an existing role other than Super Admin) and assigning that role to a staff member. No code change or migration is needed. Acceptance was read on 2026-11-28 (read-only): only the Super Admin role holds the two there (one active account); Administrator holds `marketplace_media.moderate`, `marketplace_sellers.manage`, `marketplace_sellers.read`; Moderator holds `marketplace_sellers.read`.
- Until the Super Admin assigns them, one Production account handles every complaint and return and is the only one notified. Once assigned, active platform-scope holders also get those admin notifications (`app.marketplace_notify_admins`). T43 checks this on Acceptance; it was not run, and whether it is mandatory is part of D3.
- Unchanged: `marketplace_sellers.manage` and `marketplace_media.moderate` (Administrator, Super Admin), `marketplace_platform.manage` (Super Admin).

#### 6.7 Seller and Marketplace data

The one approved seller cannot take an order yet: no payment method ready, no delivery settings, no branch address (the invoice's seller address comes from it, F07), and Production has no Marketplace product. The Marketplace switch is **already open**, so publishing becomes visible once the preview flag is on. **Owner decision 2026-11-28 (D2): it stays open** for the apply and the launch; it is closed only as a rollback step (section 9).

#### 6.8 Backups after the apply

The schedule keeps running; restore tests pin the Auth image (PR #288). Take one extra backup after the apply and restore-test it, so a pinned snapshot at 267 exists for the next plan.

### 7. Deploy order and compatibility

Database, then frontend. Between them the old frontend runs on the new database: every public function it can call still exists with the same arguments and result type (513 -> 580 public functions, none removed or overloaded, compared on a local database). Behaviour changes in section 2 apply at once. **The old frontend was not exercised against 267.**

### 8. Acceptance findings and tests that gate Production

Source: [`MARKETPLACE_ACCEPTANCE_TEST_LOG.md`](MARKETPLACE_ACCEPTANCE_TEST_LOG.md) as on `main` at `52789fe7`; read the newest version before the GO.

| State on `main` | Findings |
|---|---|
| Confirmed on Acceptance | F01-F06, F08, F10-F12, F15-F17 (F16 and F17 from the database), F22, F25, F26 |
| Partly tested | F13 (only the empty admin note), F14 (the partial-refund amount not tested) |
| Fixed in code on `main`, **not applied or deployed yet** | F07, F09, F27 (migration `20261128150001` and frontend), F28, F29 (frontend) |
| Deployed, **waiting for an approved return to retest** | F18-F21 |
| Waiting for retest | F24 |
| Waiting for the timers Worker | F23 |
| **Owner decision** | F30 (an admin return decision reaches both sides without a reason) |

Not tested at all: returns **T01-T15**, payment and cancellation **T20-T27**, shipping and receipt **T30-T37**, timers and notifications **T40-T43**, interface and permissions **T50-T58**. Which of these must pass before Production is an **owner decision**. Under the release rule of 2026-11-28 none of them blocks this release. Worth running first anyway, since ordering is on from the first day: T20, T22-T26 (money), T40 (timers), T50, T52, T53, T54 (mobile, Arabic, guest, phone step), T55 (staff permissions), plus T01/T12 once the Worker runs.

### 9. Rollback and recovery ladder

1. **Frontend first:** `wrangler rollback <recorded version> --env production` (or the dashboard). Ordering alone is rolled back by returning to the version built with the flag off. Do not roll back past the R2-only version (it reopens Supabase Storage writes).
2. **Close the Marketplace** (Super Admin switch, audited) and **stop the timers Worker**. The close writes a permanent platform event.
3. **Forward-fix** (owner GO, as a **new migration**, never the SQL Editor), in order: `forward-fix/marketplace-retest-restore-previous.sql` (only if `20261128150001` is applied), `forward-fix/marketplace-clarity-restore-previous.sql` (only if `20261128090001` is applied), then `forward-fix/marketplace-orders-remove.sql`. Each refuses, changing nothing, once what it protects exists, and a refusal stops the chain with the earlier fixes already applied. The retest fix refuses **as soon as any later migration is recorded** (a hotfix or #296 applied afterwards), which then blocks this chain until a new recovery is written. The other two refuse once data they would destroy or lose exists (for example a refund-confirmation timer, a changed upload limit or an edited new template; full lists in the Acceptance runbooks). Proven from every partly applied state.
4. **Restore the pinned snapshot:** the only recovery after real use. Everything written after the snapshot is lost.

## What is deferred

Open owner decisions. Nothing below is assumed.

| # | Decision |
|---|---|
| D5 | Phone verification / WhatsApp for checkout: confirm the live switches and the daily limit |
| D9 | Leaked password protection |

Also deferred: the frontend flag PR, buyer video playback, a map provider.

## Consequences

- After the apply, the permission contract is `20261128150001`; `prod-marketplace-v2` and older plans can no longer run from `main`.
- The forward-fix window closes with the first real order, address or return; after that only the snapshot remains.
- Turning ordering on without the timers Worker or phone verification leaves orders that never expire, or buyers who cannot check out.

### Evidence: what is verified

- `node --test scripts/hosted-db/*.test.mjs scripts/*.test.mjs`: 532 tests, 530 pass, 2 skipped, 0 fail (includes `marketplace-orders-prod-plan.test.mjs`).
- `marketplace-orders-prod-scratch-proof.mjs` on a throwaway local database at 246: 30 checks OK: pre smoke and the three post smokes pass; catalog diff exactly the plan's list (728 changed objects) with all 21 files in one session; the forward-fixes give back the pre-state (catalog, rows, function grants) after the full plan and from each of the 20 partial states; four refusal cases (including a later recorded migration) change nothing.
- Local rehearsal of the apply steps with the real Supabase CLI (2.110.0): history list and dry run accepted by the gate and history guard; permissions 954 functions = `20261124120001` before and 1093 = `20261128150001` after; `db push`; post gate, structure and count checks, catalog diff, the three post smokes.
- Production pre-state facts judged by the orders "pre" smoke: all pass.

### Evidence: what is NOT verified

- `production-preflight.sh` and `production-apply.sh` have never run against Production; `db push --dry-run` there has not been seen. The local rehearsal used `--local` and its own query helper, not the scripts themselves.
- The old frontend on 267, the new frontend with either flag on Production, the HTTP smoke at 267, and the live `PHONE_*`, video and media variables of the Production Worker.
- Behaviour with real data volume; timers, WhatsApp delivery and returns on any hosted environment beyond the Acceptance log.

## Related files

[`MARKETPLACE_ORDERS_ACCEPTANCE_PLAN_20261126.md`](MARKETPLACE_ORDERS_ACCEPTANCE_PLAN_20261126.md) · [`MARKETPLACE_CLARITY_ACCEPTANCE_PLAN_20261128.md`](MARKETPLACE_CLARITY_ACCEPTANCE_PLAN_20261128.md) · [`MARKETPLACE_RETEST_ACCEPTANCE_PLAN_20261128.md`](MARKETPLACE_RETEST_ACCEPTANCE_PLAN_20261128.md) · [`MARKETPLACE_V2_PRODUCTION_PLAN_20261124.md`](MARKETPLACE_V2_PRODUCTION_PLAN_20261124.md) · [`PRODUCTION_CATCHUP_PLAN_20261123.md`](PRODUCTION_CATCHUP_PLAN_20261123.md) · [`MARKETPLACE_ACCEPTANCE_TEST_LOG.md`](MARKETPLACE_ACCEPTANCE_TEST_LOG.md) · [`MARKETPLACE_VIDEO_ENABLEMENT_PLAN_20261125.md`](MARKETPLACE_VIDEO_ENABLEMENT_PLAN_20261125.md) · [`RUNTIME_STATE.md`](RUNTIME_STATE.md) · [timers Worker](../../edge/marketplace-timers-worker/README.md) · [`acceptance-gate.mjs`](../../scripts/hosted-db/acceptance-gate.mjs) · [`production-apply.sh`](../../scripts/hosted-db/production-apply.sh) · [`production-preflight.sh`](../../scripts/hosted-db/production-preflight.sh) · [scratch proof](../../scripts/hosted-db/marketplace-orders-prod-scratch-proof.mjs)
