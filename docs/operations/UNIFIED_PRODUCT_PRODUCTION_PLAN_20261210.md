# Gallery, Marketplace additions, View-As and the unified product: PRODUCTION plan (282 -> 312) - 2026-12-10, updated 2026-12-12

Status: **not applied.** Nothing on Production has changed. The release scripts have the plan `prod-unified-product`; a restore-tested
snapshot is still missing (see "Blockers"). Every step that writes needs the owner's own GO.

## Where things stand

| | Production (`kkpkgjrweysgvhvkhzun`) | Acceptance (`nxossqhdfltcqdwvbewi`) |
| --- | --- | --- |
| Latest migration | `20261206120001` (282) | `20261212100001` (312, same as `main`) |
| Frontend | last recorded promotion: `main` `5b2691fb` (2026-12-07) | current `main` on preview / local |

The backend and `edge/` have no change between `5b2691fb` and `main`.

## What the push contains (30 migrations)

- Gallery, PDF, video, gallery size, product code, delivery areas per type, pickup address, warranty, units, card images, reviews:
  `20261207100001`, `20261208100001`-`150001`, `20261209100001`-`140001`, `20261209190001`, `20261209210001`.
- View-As (four): `20261208160001`, `20261208160002`, `20261209200001`, `20261209220001`.
- Unified product (ADR-0042): `20261209150001`-`180001`, `20261210090001`-`150001`.
- View-As sweep schedule, which installs `pg_cron`: `20261210160001`.
- Seller logo and brand pages: `20261212090001`, `20261212100001`.

All sort after Production's latest, so one plain `db push` with **no `--include-all`**.

## What users will see change (read-only counts, 2026-12-10)

| Fact on Production | Count | Effect |
| --- | --- | --- |
| Organization products in the old catalog | 31 (**23 published**) | **They leave the B2B catalog** when the new frontend goes live; sellers enter them again |
| Old saved (shortlist) rows | 13 | No longer shown |
| RFQ lines naming an old product | 26 | History; they stay |
| Organization offers / independent products / independent offers | 0 / 0 / 0 | none |
| Marketplace products (published) | 1 (1) | Becomes approved, visible in B2B to all audiences |
| Marketplace videos | 0 | The video move has no rows to move |

> **Update 2026-12-10:** `20261210160001` (pg_cron and the View-As session sweep) was added after this plan was written, so the
> push is **28** migrations up to `20261210160001`, not 27.

## Owner decisions (2026-12-10)

1. **The 23 published old products: sellers enter them again.** No copy migration. They leave the B2B catalog when the new frontend
   goes live, so tell the sellers before the release.
2. **View-As: the release waited for PR #389** (server-held tokens). It merged on 2026-12-10 and adds no migration or permission
   contract, so the push is still 27 migrations up to `20261210150001`; take the frontend from `main` at `274db8f1` or later.
   Leaving View-As off needs nothing new. Turning it on also needs `VIEW_AS_ORIGIN` (a second web address) and the secret
   `VIEW_AS_TICKET_KEY`, which are not set. It has not been run in a browser against a hosted project.
3. **Video: on in this release** (owner, 2026-12-10). So the release waits until video runs and is tested on Acceptance
   ([plan](VIDEO_ACCEPTANCE_PLAN_20261210.md)), and then needs the Production video setup (media Worker video routes, bucket CORS,
   transcode worker, app flags and ticket key). That setup is not written yet.

Already approved earlier: `main` has `SITE_MEDIA_UPLOAD_ENABLED="true"` for Production, so the next frontend version turns site media
upload on.

## Blockers (work before any apply)

- **No Production snapshot** is pinned for 282. Take one, restore-test it, pin it in `PRODUCTION_RESTORE_VERIFIED_SNAPSHOTS`.
- **No forward-fix** exists for these migrations. They create tables and change data, so recovery after the push is a snapshot
  restore, which **loses everything written after the snapshot**.
- **Video** must be tested end to end on Acceptance, and its Production setup is not written yet.

## The plan in the scripts

`prod-unified-product` in [`acceptance-gate.mjs`](../../scripts/hosted-db/acceptance-gate.mjs): 282 applied before, the 30 versions,
pre contract `20261206120001`, post contract `20261212100001`, no forward-fix. The list of changed catalog objects is measured by the
CI workflow `unified-product-apply-proof` on a throwaway database.

## Order of the release

1. Merge the gate plan (CI green).
2. Back up Production and restore-test the backup; pin the label.
3. Preflight, read-only:
   ```powershell
   & "C:\Program Files\Git\bin\bash.exe" scripts/hosted-db/production-preflight.sh prod-unified-product
   ```
4. Apply, on an explicit GO, from a clean checkout equal to `origin/main`:
   ```powershell
   & "C:\Program Files\Git\bin\bash.exe" scripts/hosted-db/production-apply.sh --plan prod-unified-product --sha (git rev-parse origin/main) --backup-label <label>
   ```
5. Right after the push, upload the frontend: workflow `cloudflare-production.yml`, `stage = frontend-upload`,
   `media_mode = match-live`. Read the live version, add the new one at 0%, check it, then promote by hand.
6. Check on the real domain: sign in; showroom My products, B2B catalog, saved, offers; a new product through admin approval to a
   buyer; a quote request; the engineer request; a product link and its PDF as a customer.
7. Count again with [`legacy-product-counts.sql`](legacy-product-counts.sql). Deleting old rows is a **later**, separate migration.

Frontend rollback: `wrangler rollback <previous version> --env production`. It does not undo the database.

## Not verified

- **Whether the frontend live today works on the new database.** Only checked: it does not call the one dropped function
  (`marketplace_seller_gallery_list`). Video, offers and product screens of the old frontend were not tested.
- On Acceptance: a new product from entry to admin approval to buyer, saving, a quote request, the engineer request and the
  buyer's PDF were not tried in a browser.
- The View-As migrations reached Acceptance by hand under other version numbers (function bodies, triggers, policies and table
  objects were compared; grants and admin permission rows were not).
- Storage settings and backup coverage for the gallery, PDF and video files on Production were not checked.
