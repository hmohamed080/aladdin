## Subscription plans: built on `feat/subscription-plans`, migration applied nowhere (2026-12-19)

- `20261219100001_subscription_plans.sql` (7 tables, draft seed only, `plans_published` + five `admin_plans*` RPCs, `plans.view` / `plans.manage`) is **not applied to any database**, local, Acceptance or Production. Permission contract: `supabase/permissions/20261219100001.json`, written by hand.
- Its pgTAP file `480_subscription_plans_test.sql` has not run (no Docker on the owner's machine); it runs in CI on the pull request.
- Until the migration is applied and an Administrator publishes the draft, `/plans` has no content to show.
- Not prepared: the Acceptance and Production apply plans in `scripts/hosted-db`. The pinned forward-fix `account-approval-restore-previous.sql` refuses once a later migration is applied.

## Acceptance and Production at 333: seller description and account approval released (2026-12-19)

This entry supersedes the history numbers of the entries below (Production 322, Acceptance 321) and the "not applied" lines of the org-type, birthday, seller-description and account-approval work.

- Both databases (Acceptance `nxossqhdfltcqdwvbewi`, Production `kkpkgjrweysgvhvkhzun`) are at history **333**, latest `20261218140001`; read back by SQL on 2026-12-19: the five migrations `20261218100001` .. `20261218140001` are present, `marketplace_public_seller` returns `description`, `admin_organization_approval_set` and `admin_organization_verification_revoke` refuse an Administrator who belongs to the organization, the five admin RPCs exist and `verification_status` has `revoked`.
- How they were applied (by the owner): Acceptance with `seller-description` (328 -> 329) and then `account-approval` (329 -> 333); Production in ONE push with `prod-seller-account-approval` (328 -> 333), because `supabase db push` sends every unapplied local migration and `main` already carried both releases. `prod-seller-description` and `prod-account-approval` stay in the registry but cannot be used from `main`.
- Frontend: `main` `3e42e837` (account approval cards, Network pages, seller description, the earlier merged PRs). Production version `814d17f8-675e-477c-8da5-a1bef0eda98f` (workflow run 50471824580, `frontend-upload`, `match-live`, flags verified) was promoted to 100% by the owner on 2026-12-19 (deployment `f7b09eae`); previous version `c4323931-ca7a-4cfa-b03d-605be6c57ed2`. The Acceptance preview (`main-aladdin-frontend-preview`) runs the same commit (version `32cc903a`).
- Preview checked by hand on 2026-12-19 (Admin and Showroom test accounts): approval and badge cards on the organization and user pages, revoke and re-approve of a test organization (restored), the "directory" column of the Admin users list, no person approval cards for a business account, the Showroom Network pages open. Production behaviour was not exercised.
- Removed: the temporary workflows `seller-description-apply-proof` and `account-approval-apply-proof`. Older proof workflows (engineer, marketplace-seller, pdf-ceiling, site-media, unified-product) stay because two plan tests read them.
- Open: other e2e specs still name the removed `/settings/profile` (`installer-profile-completion`, `pr88-admin-showroom`, `pr89-media`, the audit sweep).

## Production at 322: video position, product colours, audit action and colour library applied (2026-12-16)

- Production (`kkpkgjrweysgvhvkhzun`): 318 -> 322 (`20261214100001`, `20261214110001`, `20261215090001`, `20261215100001`), applied by the owner with `production-apply.sh --plan prod-marketplace-seller`. Acceptance holds the same 322.
- The script ended `FAIL` at `post: permissions inventory` AFTER a successful push: the Supabase Management API connection dropped. Verified afterwards: `verify-permissions-readonly.sh production 20261215090001` PASS (1245 functions), history 322, both columns and CHECKs, `product.colors_set` allowed, the four new functions authenticated-only, 74 colour options.
- Not run: the script's table-count, structure and catalog-diff post checks.
- Frontend: the owner promoted version `d593681b-ed77-4212-9105-683c512650dd` (`main` `89c98b12`, includes the `/b2b` retirement) to 100% on 2026-12-16; previous version `bd1b73b6-ba42-4b83-ac6f-d184091afbaf`.

## Acceptance at 321: product colours, video position and `product.colors_set` applied (2026-12-15)

- Acceptance (`nxossqhdfltcqdwvbewi`): 318 -> 321 with `20261214100001`, `20261214110001` and `20261215090001`, applied by SQL in one transaction with their history rows (the stored statements are the files from `main` at `e0a774e6`), on the owner's request, not through `acceptance-apply.sh`. Latest `20261215090001`.
- Checked afterwards (read-only): both columns and both CHECKs exist; `product.colors_set` is in `ck_audit_action_known`; the four new functions are `SECURITY DEFINER`, executable by `authenticated` only (as in `supabase/permissions/20261215090001.json`; 1245 functions on both sides); no product has colours and no video has a position yet.
- Functional check as the seller's member and as another organization's user, inside a transaction that was rolled back: save and read colours, set and read the video position, the audit row is written (two rows: the save and the rejected-invalid-input save), another organization is refused (`mp:not_permitted` / `mp:not_found`), `anon` has no execute. An entry without a valid colour is dropped by `app.normalize_product_color_items` (it does not raise).
- Not checked: the screens as a signed-in seller (needs a browser session).
- Production (`kkpkgjrweysgvhvkhzun`) is unchanged at 318, latest `20261213130001` (the earlier "315" in this file is stale). `prod-marketplace-seller` in `scripts/hosted-db/acceptance-gate.mjs` still assumes 315 and five pending migrations and must be reworked before any Production run.
- The `Cloudflare production` Worker no longer uploads source maps (PR #446); the preview Worker has not since PR #442.

## Personal projects applied to Acceptance (Personal Account registration open) from `feat/personal-home-redesign`, NOT on `main` or Production - 2026-12-13

- Applied by SQL with its history row, on the owner's request, not through `acceptance-apply.sh`. The files are now `20261213100001`/`100002` (`main` took `20261213090001` for the PDF ceiling), and the Acceptance history rows were renamed to match (owner approved). Details in `AGENT_WORK_LOG.md`.
## Unified product released to Production with media edge delivery and video (history 312, latest `20261212100001`) - 2026-12-13

This entry supersedes the "NOT applied" and "Production untouched" lines of the unified product, gallery, PDF, video and View-As entries below.

- Database (`kkpkgjrweysgvhvkhzun`): 30 migrations applied, 282 -> 312, after snapshot `aladdin-production-20261212T143007Z` (backup restore-tested).
- Workers: frontend version `e5077f27` (main `304ad6d0`) at 100%, rollback `1b5968e8` (video off); `aladdin-media-edge` at `media.aladdindecore.com` and `aladdin-video-transcode-production` deployed, secrets set by the owner; Hyperdrive connections 10.
- Flags: `MEDIA_EDGE_DELIVERY_ENABLED="true"`, `VIDEO_ENABLED="true"`.
- Checked on the live site: private images load from the media Worker; an image with an expired ticket loads through `/api/media`; one test video was uploaded, ready in about 3.5 minutes, approved, played by the seller and on the public product page, then deleted (manifest answers 404).
- Not checked: the storage purge of the deleted video, whether the backup covers video files, an expired attachment link on the live site.
- Sellers must re-enter the old organization products (no copy migration).
- The PDF ceiling migration `20261213090001` is applied to Acceptance and, with the two personal migrations, to Production (both at history 315). Personal Account registration is open on Production. Frontend version `02c328ca` (`c735ec0b`) was uploaded to Production at 0% traffic; promotion is the owner's step.

## One market product card everywhere: committed on `style/market-task1210`, NOT pushed or deployed - 2026-12-10

- Repository state: frontend only; no migration, no hosted change. Details in `AGENT_WORK_LOG.md`.

## Market cart page and product card changes: committed on `style/market-task1210`, NOT pushed or deployed - 2026-12-10

- Repository state: frontend only; no migration, no hosted change. Details in `AGENT_WORK_LOG.md`.

## Unified product on Acceptance (history 309, latest `20261210150001`); Production untouched at `20261206120001` - 2026-12-10

This entry supersedes the "NOT applied to any hosted database" lines of the unified product, gallery, PDF, video, link and delivery entries below, for **Acceptance only**.

- Acceptance (`nxossqhdfltcqdwvbewi`): the history of the hand-applied View-As migrations was repaired to the four repository versions (function bodies, triggers, policies and table objects compared first; grants and admin permission rows not compared), then all 22 pending migrations and later `20261210150001` were applied with `supabase db push`. The hosted gate scripts were not used.
- Checked in a browser as a showroom: My products, product edit, offer product picker, B2B catalog and detail; saved, offers and offer management open (empty). Not checked: saving, a quote request, a new product through admin approval, the engineer request, the buyer's PDF.
- Production (`kkpkgjrweysgvhvkhzun`): read only. Nothing applied or deployed; latest `20261206120001`, View-As objects absent.
- Owner decisions: the Production release waits for PR #389; sellers re-enter the old organization products (31 on Production, 23 published; no copy migration). The Production plan is in PR #395.

## Unified product, step 4 (catalog writes, optional price, audience): implemented in the repository, NOT applied to any hosted database - 2026-12-09

- Repository state (`feat/unified-product-form`, on top of the step 3 branch): migration `20261210090001_unified_product_catalog_writes.sql`, its contract, pgTAP 474 (and audience rows added to 472/473, seller RPC count 62 in 125), ADR-0042 step 4. Steps 1 and 2 are in `main`; none applied to Acceptance or Production.
- Hosted deployment: none. pgTAP only in CI. The form itself is not built yet (next PR).

## Unified product, step 3 (B2B image door): implemented in the repository, NOT applied to any hosted database - 2026-12-09

- Repository state (`feat/unified-product-b2b-images`): migration `20261209180001_unified_product_b2b_images.sql` (private read door for B2B-visible product images, `b2b_product_images`), its contract, pgTAP 473, ADR-0042 step 3. Steps 1 and 2 are in `main`; none applied to Acceptance or Production.
- Hosted deployment: none. Verification: pgTAP only in CI; the frontend does not call the new list yet; the public image door is unchanged.

## Unified product, step 2 (B2B readers and references): implemented in the repository, NOT applied to any hosted database - 2026-12-09

- Repository state (`feat/unified-product-b2b-references`): migration `20261209170001_unified_product_b2b_references.sql` (B2B catalog reader, RFQ items naming a unified product, shortlist), its contract, pgTAP 472, ADR-0042 step 2. Step 1 (#379) is in `main`; none of it is applied to Acceptance or Production.
- Hosted deployment: none. Verification: pgTAP only in CI; no screen uses the new functions yet; images of B2B-only products are not served to buyers yet.

## Unified product, step 1 (warehouse channels, admin review, B2B visibility): implemented in the repository, NOT applied to any hosted database - 2026-12-09

- Repository state (`feat/unified-product-foundation`): migrations `20261209150001_unified_product_stock_channels.sql` and `20261209160001_unified_product_review_b2b_visibility.sql`, their permission contracts, ADR-0042. Earlier gallery, PDF, video, link, delivery, pickup, warranty and units migrations are in `main` and still not applied to Acceptance or Production.
- Hosted deployment: none. Verification: pgTAP 471 and the guarded checkout patches only in CI; no browser check; contracts derived from the previous one; the hosted gate plan is deferred by the owner. No screen uses the new functions yet.

## Delivery areas per product type: implemented in the repository, NOT applied to any hosted database - 2026-12-09

- Repository state (`feat/delivery-areas-per-product-type`): migration `20261209110001_marketplace_delivery_type_areas.sql`, its permission contract, ADR-0040 and the per-type section of the Delivery areas screen. Earlier gallery, PDF, video, gallery-size and product-link migrations are in `main` and still not applied to Acceptance or Production.
- Hosted deployment: none. Verification: Vitest and tsc locally; pgTAP 469 and the guarded patches only in CI; no browser check; contract hand-derived; the hosted gate plan is deferred by the owner.

## Marketplace video in the gallery: implemented in the repository, NOT applied to any hosted database - 2026-12-09

- Repository state (`feat/showroom-gallery-video-library`): migration `20261209100001_marketplace_video_gallery.sql` (gallery-owned videos, `marketplace_product_videos` link, reviewer queue, buyer rule through the link), its permission contract, ADR-0039, the Video tab, the product video section and the reviewer page by video. Migrations `20261208150001` (product code) and the earlier gallery, PDF, video and gallery-size ones are merged in `main` and are still not applied to Acceptance or Production.
- Hosted deployment: none. Verification: Vitest and tsc locally; pgTAP 191 and the guarded function patches only in CI; no browser check; contract hand-derived; the hosted gate plan is deferred by the owner and does not cover this migration yet.

## Marketplace gallery, PDF, video, gallery size and product link: implemented in the repository, NOT applied to any hosted database - 2026-12-08

- Repository state (`feat/admin-gallery-file-limit`, on top of `main` with PRs #366 gallery, #367 PDF and #369 video slice 3a merged): migration `20261208140001_admin_gallery_file_limit.sql` adds `upload_limit_settings.gallery_max_files` (default 2000, 10..20000), the `gallery_limit_changed` event action, `admin_upload_gallery_limit_set(integer,text)`, the extended `admin_upload_limits_get()`, and makes `marketplace_gallery_file_request_upload` read the limit from the setting instead of the fixed 2000. Admin UI, server action, i18n, types, `permissions/20261208140001.json`, pgTAP `410` F1-F8 and ADR-0037 are in the branch. PR #371 (`feat/product-link-code`, migration `20261208150001`, product code and link) is a separate open branch and is not part of this state.
- Hosted deployment: none of the migrations `20261208100001` (PDF), `20261208120001` (one video in five slots + buyer video), `20261208140001` (gallery size) or `20261208150001` (product code, PR #371), nor the earlier gallery migration, has been applied to Acceptance or Production. Acceptance and Production remain as recorded in the entries below. The owner decided to apply all of them together in one go at the end.
- Verification level: unit and component tests ran locally; the pgTAP suites (including `410` F1-F8 and the patched request function) run only in the CI `supabase-rls` job (no local Docker stack). The permission contracts were derived by hand from the previous contract and the CI gate is the authority. No browser verification was possible because Acceptance lacks these migrations.
- Open before the hosted apply: the hosted gate plan (CI-measured plan, snapshot, forward-fix, sha256) is deferred by the owner and the gate-plan test on `main` is known to fail since the gallery merge; it must be redone for the combined apply. After the apply, the UI and the real product link must be verified on the real domain.

## Production frontend promoted (2026-12-07); site media upload switched ON in `wrangler.jsonc` (needs its own release)

- Frontend version `bf9ddfcd-030f-4c6e-b07f-385aa5e28ce5` (workflow run 47824585051, `main` `5b2691fb`, `match-live`, flags verified) was uploaded, added at 0% by the owner and then promoted to 100% by the owner. Previous live version `667c183a-bed8-48ab-ac73-860fbdc255e5` (rollback: `wrangler versions deploy 667c183a-bed8-48ab-ac73-860fbdc255e5@100% --env production --yes`). The 0% header test was NOT done: an uploaded-only version is outside the deployment, so the override is ignored (found by comparing build ids). After the promotion a read-only smoke of the live domain answered 200 on `/`, `/market`, `/for/*`, `/auth/sign-in|sign-up`, `/api/health`, 403 on `/showroom/sign-in`, 404 on an unknown `/site-media/` id. Admin sign-in on Production was not tested.
- R2 least-privilege probes run by the owner (2026-12-07): PASS reported for the Acceptance and the Production app credentials (only one result line was pasted; both were stated as passed). The Production probe wrote and deleted one throwaway object in `aladdin-site-media`.
- On the owner's approval this branch sets `SITE_MEDIA_UPLOAD_ENABLED="true"` for Production (`wrangler.jsonc`); it takes effect only after a new frontend version carrying it is uploaded and promoted by hand. The backup covers `aladdin-site-media` (restore run 47810245070 read the bucket, 0 objects).
- Preview, tested 2026-12-07 (Acceptance data): editing, saving and publishing the `individuals` audience page and the landing page from Admin works and the public page shows it; both were reverted to the shipped design. `check-r2-credential-scope.mjs` now also runs directly on Windows.

## Production plan `prod-engineer-site-media` (272 -> 282) APPLIED by the owner - 2026-12-07

- **Applied 2026-12-07 by the owner** with `production-apply.sh --plan prod-engineer-site-media --backup-label aladdin-production-20261207T011500Z`: the script reported `engineer-account-smoke` post OK and PASS (history 282, permissions match `20261206120001`, catalog diff limited to the plan's functions, media/storage counts verified). Read-only check afterwards (Supabase): 282 applied, latest `20261206120001`, 9 new tables with RLS, `site_media` 0 rows, `site_pages` 7 rows (seeded by the migration). **The matching frontend is NOT deployed yet** (owner: `cloudflare-production.yml`, `frontend-upload`, check at 0%, promote by hand); `SITE_MEDIA_UPLOAD_ENABLED` stays `"false"` on Production. Read before the apply: 272, latest `20261205090001`, no new tables, default ACL gives `service_role` nothing. One plain push of ten migrations (eight Engineer, site content, site media); document `docs/operations/ENGINEER_SITE_MEDIA_PRODUCTION_PLAN_20261207.md`. **Not applied.** Production snapshot `aladdin-production-20261207T011500Z` (272, backup run 47727688772, restore run 47810245070, restore PASS) is pinned (PR #360), so the gate accepts it; a restore loses Production writes after 01:14Z 2026-12-07, so take a fresher one if activity is heavy. Preflight and apply remain owner-run with an explicit GO.

## Acceptance at 282 with site media applied; Production untouched - 2026-12-07

- Acceptance: the owner ran `acceptance-apply.sh --plan engineer-site-media` (273 -> 282, latest `20261206120001`). The push succeeded: 1133 functions match the contract, six new tables with 0 rows (`engineer_collection_entries`, `engineer_collections`, `engineer_request_context`, `known_devices`, `profile_unavailable_periods`, `site_media`), post smoke read-only OK.
- The script then FAILED at `post: catalog diff`: the plan expected 88 `service_role` grants that Acceptance never has (hosted default ACL gives `service_role` nothing on tables `postgres` creates; CI measured them). Zero unexpected changes. The final PASS line was never printed. Fix: PR #356 (`hostedExpected`), not merged yet.
- Fixed by PR #356 (merged). The stable preview was redeployed from `main` `1bd33fef` and the real upload test passed on 2026-12-07 (PNG/JPG/WebP accepted; fake `.png`, GIF and over 5 MB refused; a view-only admin refused by the server; test pictures deleted, library back to 66).
- Still open: the pinned snapshot is the 273 one (stale after the push); `check-r2-credential-scope.mjs` and the read-only post checks are owner-run and not done; refusing to delete a used picture and the signed-out view were not tested. Production: not applied, default ACL not checked, needs its own plan and a snapshot at 280 or later. Upload code is off in Production (`SITE_MEDIA_UPLOAD_ENABLED="false"`). Plan: `docs/operations/SITE_MEDIA_ACCEPTANCE_PRODUCTION_PLAN_20261206.md`.

## Acceptance migration `20261206090001` (site content) - 2026-12-05

- With the owner's approval, after the checks of PR #345 passed: `20261206090001_site_content` applied to Acceptance through the Supabase connector in one guarded transaction (history 272 -> 273), not through `acceptance-apply.sh`. The stored statement is identical to the migration file. Not applied to Production.
- Read back: 7 pages, no draft, no published version, no event; the three tables have RLS and no client grant; the 13 functions have the reviewed grants; the public read returns null, so every page still shows the built-in design.

## Production plan `prod-admin-users-location` (271 -> 272) prepared, not applied - 2026-12-05

- [Plan and runbook](ADMIN_USERS_LOCATION_PRODUCTION_PLAN_20261205.md) for `20261205090001`. Nothing was applied or deployed. Restore-tested snapshot pinned: `aladdin-production-20261205T030940Z` (271).
- Read-only on 2026-12-05: Production 271, Acceptance 272; the other functions of `public` and `app` are equal apart from whitespace, with equal grants.

## Production read - 2026-12-05 (after 13:34Z)

- Read only: `aladdin-frontend-production` version `bc0b381b-d438-44bc-8341-36948ede50bf` (uploaded 13:10Z) is at 100%, promoted 13:34Z. Production database: 271 migrations, latest `20261130090001`; one Marketplace product, unpublished.

## Acceptance migration `20261205090001` and preview deploy - 2026-12-05

- `20261205090001_admin_users_directory_org_location` applied to Acceptance through the Supabase connector in one guarded transaction (history 271 -> 272), not through `acceptance-apply.sh`. Not applied to Production.
- Stable preview deployed from `main` `767b7b9a` (version `bd04fbd0-7c77-42ce-9126-389315efb3f1`), smoke passed.

## Preview backup dispatch off, preview slots removed - 2026-12-05

- `aladdin-frontend-preview` no longer has `BACKUP_GITHUB_TOKEN` (live version `1daf4f70`, current `main` code), so Acceptance Admin backup dispatch refuses as not configured. The Production Worker's secret was not changed.
- Per-PR previews come from Workers Builds; the preview-slot workflows are removed.

## Cloudflare Workers Builds connected - 2026-12-05

- `aladdin-frontend-preview` (all branches) and `aladdin-frontend-production` (`main`) are connected to this repository and only upload versions. No traffic moved; production release stays manual. [Settings](../guides/cloudflare-frontend.md#workers-builds-cloudflares-git-connection).

## Preview Worker build variable for Marketplace sample content - 2026-12-05

- `NEXT_PUBLIC_MARKETPLACE_DEMO=true` was added to the build variables of `aladdin-frontend-preview` on the owner's request. It has an effect only on code that honours it for `staging` builds (branch `feat/preview-marketplace-demo` until merged). Production was not changed.

## Local development against Acceptance (one machine) - 2026-12-05

- The Acceptance Turnstile widget now also allows `localhost`. One developer machine runs the web app against Acceptance without Docker, so Acceptance data can change from local use. No deploy, migration or Production change.

## PR #317 merged (`7e03a318`) - 2026-11-30 16:47Z

- Owner approval; all 7 checks passed on `645dd5e6`, which contained the latest `main`. Plan `prod-return-notes` is on `main`; **not applied**, nothing deployed.
- `main` merged into the maintained open PRs (316 with this record, 242, 209, 195, 158, 154, 151, 149, 142); #296 could not be updated (conflicts). Their checks were not read.

## Production plan `prod-return-notes` (269 -> 271) prepared, not applied - 2026-11-30

- [Plan and runbook](MARKETPLACE_RETURN_NOTES_PRODUCTION_PLAN_20261130.md) for `20261129170001` and `20261130090001`. Nothing was applied or deployed.
- Read-only on Production: 269 / `20261129130001`; the 7 functions, 2 constraints and 14 return templates match the scratch pre-state; both "pre" smoke facts pass.
- Pinned after 16:26Z: `aladdin-production-20261130T155446Z` (backup run 46455578128, restore run 46457408419 `RESULT: PASS`, 269 migrations, 234 tables / 34065 rows). Read-only on Production 16:29Z: ledger shows both succeeded, no run unfinished, still 269.

## Return decision fixes retested on Acceptance - 2026-11-30 15:15-15:30Z

- F30, F32, F33, F34, F41 and F42 passed on frontend `606f45a2` / database 271; per-item evidence and limits are in the [test log](MARKETPLACE_ACCEPTANCE_TEST_LOG.md). New open finding F43 (template variable names).
- Test data created: exchange requests `RT-000009` (cancelled), `RT-000010` (rejected by the showroom, complaint, rejected by the admin), `RT-000011` (approved, waiting for the items).
- `MP-000018` still `new`, last updated 2026-11-29 14:55Z (timer test T40).

## Acceptance frontend deployed from `1b5e807c` - 2026-11-30 15:11Z

- Owner approval; CI on `main` passed first (`migration-policy` skipped on a push). Workflow [run 46446785618](https://github.com/hmohamed080/aladdin/actions/runs/46446785618) succeeded. Version `606f45a2-bdfb-4f36-bddd-eb78412378ba`; rollback `ebe3a777-3fb4-47d8-8f8f-612c8e2e7b50`.
- Workflow smoke: `/api/health`, `/`, `/auth/sign-in`, `/legal/terms` 200, `/showroom` 307. Unauthenticated requests answer 302 to Cloudflare Access.
- Seen in the owner's browser behind Access: `/api/health` ok; the sign-in form, the home page and the terms page rendered.
- F30, F32-F34, F41 and F42 **not** retested yet (they need signed-in roles). The ready-message editing hold ends with this deploy.

## Acceptance at 271: plan marketplace-return-notes applied - 2026-11-30

- Applied by the owner from `main` `1b5e807c`; owner pasted the `post` smoke `OK` and `PASS`. The content of that commit equals the PR head whose 7 checks passed; CI on `main` was still running when read.
- Read back 15:03Z: 271 / `20261130090001`, 41 ready messages (3 approve, 3 reject), 10 templates take `request_kind`. `MP-000018` still `new`.
- Frontend **not** deployed from this commit; F30, F32-F34, F41, F42 not retested. Do not edit ready messages in the admin screen before the deploy.

## PR #315 merged (`1b5e807c`) - 2026-11-30 14:56Z

- Owner approval; all 7 checks passed on `2e71161c`, after one review finding was fixed. Plan `marketplace-return-notes` is on `main`; **not applied**.
- `main` merged into the maintained open PRs except #296 (conflicts). Their checks were not read.

## Plan marketplace-return-notes (Acceptance 270 -> 271) prepared, not applied - 2026-11-30

- [Plan and runbook](MARKETPLACE_RETURN_NOTES_ACCEPTANCE_PLAN_20261130.md) for `20261130090001`. Nothing was applied or deployed.
- Read-only on Acceptance: 270 / `20261129170001`; the 6 functions, the preset constraint and the 11 templates to be changed match the scratch pre-state.

## PR #314 merged (`38a6f527`) - 2026-11-30 14:04Z

- Owner approval; all 7 checks passed on `84afb814`. Migration `20261130090001` is on `main`; **not applied**, nothing deployed.
- `main` merged into eight maintained open PRs (242, 209, 195, 158, 154, 151, 149, 142); #296 could not be updated (conflicts). Their checks were not read.

## Return decision fixes (F30, F32-F34, F41, F42) in code, not applied - 2026-11-30

- Branch `fix/mkt-exchange-notice-wording-20261130`; migration `20261130090001` and frontend changes. **Not** applied to Acceptance or Production, **not** deployed.
- Owner decisions 2026-11-30: F30 message field (Arabic, English) plus ready messages; F32 and F33 confirmation step; F34 no showroom complaint on its own rejection, the buyer keeps it; F41 fix.
- Acceptance needs a new apply plan (270 -> 271) before the frontend deploy. A Production frontend from this code needs the Production database brought up to the same migration first.

## F38, F39 and F40 retested on Acceptance - 2026-11-30 13:06-13:14Z

- Owner approval for the test round and for signing out the test admin. The admin is **signed out** in Chrome now; the test buyer and showroom were signed out afterwards.
- New test data: order `MP-000023` (cash, delivered, collected) and exchange `RT-000008` (exchanged).
- **F40 passed:** one `marketplace.return.exchanged` notice to the buyer, seen in English and Arabic; opening it led to `RT-000008`.
- **F39 passed** for what was seen: "Request type" on the buyer's detail and list (English) and detail (Arabic), and on the showroom's list and detail before approval (English). Showroom and admin Arabic views not seen.
- **F38 passed** for what was seen, with the dark theme on: market, product, cart, checkout, confirmation, order list and detail, the cancel panel with its note field, return form and return page stayed light.
- Stock read 13:14Z: on hand 5 -> 4, reserved 1 (`MP-000018`), with the sale, the restock and the replacement movements. `MP-000018` still `new`; not opened.

## Acceptance frontend deployed from `0dc3643a` - 2026-11-30

- Owner approval; workflow [run 46423654600](https://github.com/hmohamed080/aladdin/actions/runs/46423654600) succeeded. Version `ebe3a777-3fb4-47d8-8f8f-612c8e2e7b50`; rollback `7de9e459-f815-4144-9ffe-9ececfa548b6`. Unauthenticated requests answer 302 to Cloudflare Access.
- Seen 13:02-13:05Z in a browser signed in as admin: `/api/health` ok; `/`, `/legal/terms`, `/market`, `/market/orders`, `/market/returns`, the admin returns queue and `RT-000007` loaded. `/auth/sign-in` redirected the signed-in user to `/admin`, so the form itself was **not** seen.
- F38: with the dark theme on, `/market`, `/market/orders` and `/market/returns` kept the light surface (screenshot of the order list). The order detail page was **not** seen. F39: the admin view of `RT-000007` shows "Request type: Exchange for a replacement" (English); buyer, showroom and Arabic views **not** seen. F40: **not** retested (0 notices of the new kind; it needs a new exchange).
- Database read 13:04Z: `MP-000018` still `new`.

## Acceptance at 270: plan marketplace-exchange-notice applied - 2026-11-30

- Applied by the owner, from `main` `0dc3643a` (CI on `main` passed). Owner reported `PASS`; the preflight output was pasted, the apply output was not.
- Read back at 12:56Z: 270 / `20261129170001`, 41 templates, the new template and event type present, the function notifies the buyer with the same grants, no such notification yet. `MP-000018` still `new`, timer active, expiry 2026-12-02T14:55Z.
- Frontend **not** deployed from this commit yet; F38-F40 not retested.

## PR #313 merged (`0dc3643a`) - 2026-11-30 12:44Z

- Owner approval; all 7 checks passed on `9835de1e`. Plan `marketplace-exchange-notice` is on `main`; **not applied** (Acceptance read 12:46Z: 269 / `20261129130001`). `main` merged into the nine maintained open PRs; their checks were not read.

## Plan marketplace-exchange-notice (Acceptance 269 -> 270) prepared, not applied - 2026-11-30

- [Plan and runbook](MARKETPLACE_EXCHANGE_NOTICE_ACCEPTANCE_PLAN_20261130.md) for `20261129170001`. Nothing was applied or deployed.
- Read-only on Acceptance: 269 / `20261129130001`; the function and constraint to be changed match the scratch pre-state.
- **PR #296 must not merge before this apply.**

## PR #310 merged (`45afd019`) - 2026-11-30 12:16Z

- Owner approval; all 7 checks passed on `70d7b809`. `20261129170001` is on `main` and applied nowhere. It needs its own Acceptance plan (269 -> 270). A Production frontend deploy from this `main` needs a Production database plan for it first.
- Read at 12:03Z, unauthenticated: Production `/`, `/api/health`, `/auth/sign-in`, `/market` answered 200; `/admin/backups` redirected to sign-in.
- **PR #296 now fails the migration order rule:** its `20261129160001`-`160008` are older than `20261129170001` (checked with `scripts/migration-policy.mjs`). They need renumbering (applied status on hosted databases read: Acceptance and Production are at `20261129130001`).
- `main` merged into #296, #242, #209, #195, #158, #154, #151, #149, #142; their checks were not read.

## Audit read 2026-11-30 11:35-11:40Z: Production is at 269; PR #310 unblocked by that, still not merged

- **Production** database, read-only: 269 migrations, latest `20261129130001` (both `20261129090001` and `20261129130001`), 40 notification templates, nothing of `20261129170001`. The entry below that says "prepared, not applied" is superseded for the database. Who applied it, the apply output and the post checks are **not recorded here**.
- **Production** frontend: workflow `Cloudflare production` succeeded on `6b9a91e7` at 10:27Z, version `f9702fdd-991f-4353-8ab8-492615ef43c6`. The live site was not checked.
- **Acceptance** database, read-only: 269 / `20261129130001`. Frontend last deployed by workflow from `6340119d`, version `7de9e459-f815-4144-9ffe-9ececfa548b6`. Unauthenticated requests to `/api/health`, `/`, `/auth/sign-in` and `/legal/terms` now answer 302 to a Cloudflare Access login.
- **T40** (`MP-000018`), read-only: still `new`, 1 unit reserved, 3 reminders recorded (2026-11-29T21:00Z, 11-30T03:00Z, 09:00Z), timer active, next 14:55Z, expiry 2026-12-02T14:55Z.
- PR #310's first CI run failed one frontend test (the new template had no name on `/admin/notification-templates`); fixed on the branch.

## Production plan `prod-notes-backup-console` (267 -> 269) prepared, not applied - 2026-11-30

- [Plan and runbook](BACKUP_CONSOLE_PRODUCTION_PLAN_20261130.md): the Marketplace notes and the Backups console migrations in one push. Nothing on Production changed.
- Read-only on Production, 2026-11-30: 267, latest `20261128150001`; both "pre" smoke queries pass. Backup settings at 08:22Z: 01:30 Cairo, Production switch on, version 3, no run unfinished. Today's scheduled backup was requested at 04:16Z (06:16 Cairo).
- Pinned snapshot: `aladdin-production-20261129T105528Z` (267, restore test PASS).
- **PR #296 and PR #310 add migrations and must not merge to `main` before the apply**, or the plan must be replaced.

## Acceptance: "saved" message fix deployed and retested - 2026-11-29

Supersedes, for the Acceptance frontend, the "not deployed" lines in the entry below.

- PR #311 merged (`6340119d`); CI on `main` passed.
- **Frontend** deployed by the agent on the owner's GO ([run](https://github.com/hmohamed080/aladdin/actions/runs/46284820364)): version `7de9e459-f815-4144-9ffe-9ececfa548b6`, rollback `e575e416-4ed6-407b-a04a-500095e6ec2e`. Smoke: `/`, `/api/health`, `/auth/sign-in`, `/legal/terms` 200; `/showroom` 307.
- **B2 repeated in Chrome: pass.** 01:45 then 01:30 saved without a reload; «تم حفظ الجدول.» stayed visible both times (versions 6 and 7). Arabic pause labels for 1, 6 and 24 hours are correct; English was not rechecked live.
- Read-only 16:41Z: weekly, Sunday, 01:30, not paused, version 7; 2 settings audit records for the retest; 269 migrations; 22 runs, none unfinished. The 22nd is a skipped check at 16:32:15Z, not requested by a person, from before the deploy and the retest.

## Acceptance at 269: Backups console phase 1 applied, deployed and tested - 2026-11-29

Supersedes, for the database and the frontend, the "prepared, not applied" entry below.

- **Applied** by the owner: plan `backup-console`, 268 -> 269 (`20261129130001`), from `main` `d7e16d27`. Preflight and apply ended `PASS`, post smoke `OK` (output pasted by the owner). Read back at 15:04Z: 269; the three new functions have the planned grants.
- **Frontend** deployed from `d7e16d27` ([run](https://github.com/hmohamed080/aladdin/actions/runs/46278563096), success): version `e575e416-4ed6-407b-a04a-500095e6ec2e`, rollback `638255eb-e3bd-48fc-b3a3-ee71cbabe4ea`. It also carries the frontend of #303, #304 and #307. Whether the old page was opened between apply and deploy (checklist step 5) is not recorded.
- **Tested** the same day by an agent at the owner's request ([results](BACKUP_CONSOLE_ACCEPTANCE_PLAN_20261129.md#test-results-2026-11-29)). One finding: no "saved" message after a successful save; fixed in the repository, **not deployed**.
- **Settings** read at 15:50Z: weekly, Sunday, 01:30 Cairo, not paused (as before the test), version 5. 21 runs, none unfinished; the test started no run.
- Production is not part of this and needs its own plan and the owner's GO.

## Marketplace notes F38, F39, F40 fixed in code (not applied, not deployed) - 2026-11-29

- Owner decision: fix the three in one PR. Branch `fix/market-dark-exchange-notify-20261129`.
- New migration `20261129170001` (buyer notification `marketplace.return.exchanged`). It is **not** on Acceptance or Production. Once merged, each needs its own plan: no gate plan covers it yet, and a Production plan that ends before it must be extended.
- F38 and F39 reach Acceptance only with a frontend deploy. Retest all three after apply and deploy. Details in the [test log](MARKETPLACE_ACCEPTANCE_TEST_LOG.md).

## Acceptance second marketplace round: T06, T20, T24, T25 run, T40 running - 2026-11-29

- Signed-in with test data only (`MP-000018` to `MP-000022`, `RT-000007`), frontend `638255eb`. Read back after the round: 269 / `20261129130001`; when that apply happened relative to the round is not recorded here.
- T20, T24, T25 passed; T06 passed with notes F39 and F40. F38 (dark mode on buyer pages) is new. Details in the [test log](MARKETPLACE_ACCEPTANCE_TEST_LOG.md).
- **Do not touch `MP-000018`** (T40): timer `order_seller_start` active, first reminder 2026-11-29T20:55Z, expiry 2026-12-02T14:55Z. It holds 1 reserved unit of `TEST-DRF-001`.

## Acceptance marketplace-notes applied (268), frontend deployed, retest passed - 2026-11-29

Supersedes, for Acceptance, the "prepared, not applied" entry below.

- **Applied** by the owner: plan `marketplace-notes`, 267 -> 268; the script ended `PASS` (permissions `20261129090001`, catalog diff 6 objects, post smoke OK; output pasted by the owner). Read back live: 268 / `20261129090001`, 40 notification templates.
- **Frontend** Acceptance version `638255eb-e3bd-48fc-b3a3-ee71cbabe4ea` from `main` `af5c03cc` (dispatch run 46262216691, on the owner's approval); the workflow smoke answered 200 on `/api/health`, `/`, `/auth/sign-in`, `/legal/terms`.
- **Retest passed** (`MP-000017`, `RT-000006`): F31, F35, F36, F37. Details in the [test log](MARKETPLACE_ACCEPTANCE_TEST_LOG.md).
- Production was not touched by this work. Open: the Production database does not hold `20261129090001`; a later release needs a new plan.


## Acceptance read at 268; plan backup-console (268 -> 269) prepared, not applied - 2026-11-29

- Read-only on Acceptance, 2026-11-29: 268 applied, latest `20261129090001`. This supersedes the "marketplace-notes prepared, not applied" status below for the database; who applied it, and the frontend retest, are not recorded here.
- `backup-console` ([plan](BACKUP_CONSOLE_ACCEPTANCE_PLAN_20261129.md)) adds the three functions of Backups console phase 1. Nothing was applied or deployed. It must be applied before PR #296 is merged, or be replaced by a combined plan.

## Production: 2026-10-25 legacy media loss traced (read-only) - 2026-11-29

- Cause of the storage 400s on portfolio images: the files do not exist. 168 portfolio rows (148 published, 58 owners), 148 current avatars (155 rows) and 4 certificate rows (3 owners) point at no file; every one predates 2026-10-26.
- Evidence: local pre-release dumps show `storage.objects` = 321 at 2026-10-25 08:51Z (including these files) and 6 at 12:11Z, all 6 created 11:50-11:52Z. The portfolio and avatar deletion matches the owner decision of 2026-10-19 (ADR-0018 Revision 2: delete, do not migrate). The database half of that purge never ran (`media_historical_purge_journal` is empty, rows still `ready`). The 4 certificates, which that decision kept, disappeared in the same window; who or what removed the objects is not established. No copy of the bytes was found.
- **Cleaned 2026-11-29** (owner decision): the owner ran `app.workers.historical_media_purge --cutoff 2026-10-25T11:50:00Z --execute`; 323 removed and finalized (168 portfolio, 155 avatar), none unconfirmed. Read back at 10:01Z: journal 323 purged; 1,075 ready portfolio items and 168 current avatars, none without an R2 object.
- **Certificates cleared 2026-11-29** (owner decision): the owner deleted the 4 file-less rows with a guarded SQL statement in the Production SQL editor (no audit-log entry). Read back at 10:05Z: `professional_certificates` has 0 rows.
- Open: tell the 3 owners to upload again. No certificate had been uploaded to R2 on Production before this; watch the first one.

## Production Marketplace released: frontend `09d37006` at 100% - 2026-11-29

Supersedes, for Production, the "frontend not released" lines in the entries below.

- **Frontend:** the owner promoted `09d37006-dd2f-4bd8-95c7-c80a13ae089a` (upload of `de4fd758`, `match-live`, both Marketplace flags) straight from 0% to **100%** at 12:26:51Z with `wrangler versions deploy`. The runbook's 10% step was skipped on the owner's command: Cloudflare routes each request on its own during a split, unless version affinity is set. Rollback target `1babd2c0-ded2-4e44-a73e-982e62179485` (closes the Marketplace again).
- **After the promotion** (read 12:27-12:31Z): `/`, `/market`, a product page, cart, checkout, sign-in and sign-up answered 200; `/market/orders`, `/settings/addresses`, `/showroom`, `/home` redirected anonymous requests to sign-in; anonymous API smoke `MARKETPLACE V2 HTTP SMOKE: OK`. No signed-in check ran after the promotion.
- **Checked on the 0% version** (version override, owner's accounts): seller pages open; delivery setup complete for one seller; product published; buyer added it to the cart, saved an address, saw the delivery fee and dates, verified the mobile by WhatsApp inside checkout (12:16:31Z, runbook C9), and the confirm button became enabled. **No order was placed** (owner decision): order creation, the seller's view and cancellation are unproven on Production.
- **Data** (12:31Z): 267 migrations, latest `20261128150001`; 0 Marketplace orders; the one test product is unpublished; 1 approved seller, with no branch street address (the invoice's seller address comes from it); 32 of 1109 profiles verified.
- **Timers Worker:** `marketplace_timers_run` answered 200 after the promotion; reminders and cancellation are not yet proven.
- **Not in this version:** PR #300 (cart label, and migration `20261129090001`, not on Production) and PR #305 (verification page). Test on Acceptance before the next upload.
- **Open findings:** an anonymous `GET /settings/addresses` redirects correctly but logs a Worker error (reproduced); checkout shows delivery as free before an address is chosen; "add address" from checkout leads to settings with no link back seen; large verification files fail (PR #303 adds logging only); Postgres `permission denied` on `notifications`, `conversations` and `my_workspaces` with 401 answers (seen before and after the promotion, cause not established).
- Open owner decisions: D5 (code limits; released with 6 an hour and 10 a day per user), D9 (leaked password protection).

## Production database at 267 and timers Worker running; frontend not released - 2026-11-29

Supersedes, for Production, the "not applied" and "not deployed" lines in the entries below.

- **Applied** by the owner from `main` `f63d593c`: plan `prod-marketplace-orders`, 246 -> 267, backup label `aladdin-production-20261129T075658Z`. Script ended `PASS` (permissions `20261128150001`, catalog diff limited to the plan, orders, clarity and retest post smokes OK; output pasted by the owner).
- Read back live: 267 migrations, latest `20261128150001` (09:10Z); anonymous API smoke OK with the Marketplace `open=true`; `/`, sign-in, sign-up and `/market` answered 200, `/showroom` and `/home` redirected to sign-in; no 5xx and no Postgres error in the Supabase logs from 09:00Z to that read. No signed-in check ran.
- **Timers Worker** `aladdin-marketplace-timers-production` deployed by the owner with both secrets (version `b2520c26-b994-4ad8-9c03-8e5ac81e2588`). Tick read live at 09:20Z: `ok processed=0 ... errors=0`; Production logged the call with HTTP 200. Reminders and cancellation are not yet proven.
- **Frontend** still `1babd2c0-ded2-4e44-a73e-982e62179485` (read 08:57Z). The Marketplace flags are in a pull request, not released.
- Open: seller setup (on the uploaded version: the settings pages exist only with the flags; two approved sellers read 2026-11-29 have no payment or delivery settings and no branch address); a post-apply backup and restore test; phone verification inside checkout on the 0% version; D5, D9. PR #300 stays unmerged until the frontend upload.

## Acceptance plan marketplace-notes (267 -> 268) prepared, not applied - 2026-11-29

- PR #300: migration `20261129090001` (F31, F35, F37), the cart change for F36, and the [plan](MARKETPLACE_NOTES_ACCEPTANCE_PLAN_20261129.md). Nothing was applied or deployed. Acceptance read-only on 2026-11-29: 267 / `20261128150001`.
- Owner decision 2026-11-29: PR #301 (snapshot pin) was merged first; PR #300 is merged only **after the Production database apply** of `prod-marketplace-orders` (246 -> 267), because that gate refuses a `main` holding this migration. A later release extends the Production plan for it.
- Update 2026-11-29: Production read live at 267 / `20261128150001`; the `Cloudflare production` dispatch on `de4fd758` succeeded (run created 10:26Z; traffic share not read here).

## Production snapshot at 246 restore-tested and pinned; apply not run - 2026-11-29

- Snapshot `aladdin-production-20261129T075658Z`: owner's backup run 46240248949 and restore test 46241334449, `RESULT: PASS` (213 tables / 33617 rows exact, 1361 media files). Production read live at 08:31Z: 246 migrations, latest `20261124120001`.
- Pinned in `scripts/hosted-db/acceptance-gate.mjs` (this change). PR #297 (the plan) is merged. Nothing was applied or deployed on Production.
- Next: preflight, then the owner's GO ([runbook](MARKETPLACE_ORDERS_PRODUCTION_PLAN_20261128.md)).

## Timers Worker running on Acceptance; WhatsApp delivery audited - 2026-11-29

- `aladdin-marketplace-timers-acceptance`, cron every 5 minutes, deployed on the owner's instruction (2026-11-28, version `f99468fc-8cdf-420d-8590-d92e1b153ae8`). The owner set `SUPABASE_SERVICE_ROLE_KEY` on 2026-11-29; both secret names read back. **First tick seen live** (07:00:44Z, version `94ff1e13-b0f4-4816-8a9b-9c66564ad593`): `marketplace-timers ok processed=0 reminders=0 cancelled=0 errors=0` and `marketplace-sessions-purge ok purged=0`. No timer was due (all 9 `done`), so reminders and automatic cancellation are **not yet proven**. The Production timers Worker does not exist.
- WhatsApp delivery read as **on** in Acceptance and Production on 2026-11-28 about 16:45Z (permit, D1 switch, fresh attestation, database switches). No Acceptance send in the Worker journal; Production shows 8 accepted sends 2026-11-21 to 2026-11-25. Handset delivery not proven. Table in the [Production runbook](MARKETPLACE_ORDERS_PRODUCTION_PLAN_20261128.md), 6.2. This corrects every "still off: the timers Worker and WhatsApp sending" line below.

## Production Marketplace orders plan prepared (246 -> 267), not applied - 2026-11-28

- Plan `prod-marketplace-orders` and its [runbook](MARKETPLACE_ORDERS_PRODUCTION_PLAN_20261128.md) are on branch `feat/production-plan-marketplace-266-20261128`. Nothing was applied, deployed or written on any hosted project.
- **Production**, read live on 2026-11-28 (read-only): 246 migrations, latest `20261124120001`, 21 pending on `main` `52789fe7`; 0 Marketplace orders and products; 1 approved seller; Marketplace switch open; 31 of 1108 profiles with a verified mobile; the database records WhatsApp delivery switched on 2026-11-10 (app switches not read).
- Includes `20261128150001` (PR #298), applied to Acceptance with its frontend and retest (PR #299).
- Blocking the apply: no restore-tested Production snapshot taken at 246 is pinned. Owner decisions: ordering is on from the first day (D1); the timers Worker is approved for Production and configured, not deployed (D4); complaint and return review is as on Acceptance: Super Admin holds it and can assign it to someone at any time (D6); the Marketplace switch stays open (D2). Release rule (owner, 2026-11-28): Production gets what Acceptance has today; later problems are fixed on Acceptance first. Open: D5 (phone check) and D9, in the runbook.

## Email change: a code from each address (PR #296; nothing hosted changed) - 2026-11-29

- Supersedes the one-code flow of 2026-11-28 (owner, 2026-11-29). The app asks for the account password (`account_password_confirm`, operation `email.change`, added by migration `20261205150008` + permission contract), then Supabase Auth mails a code to the current address and one to the new address; the email changes only after both. `config.toml` has `double_confirm_changes = true`.
- **No database trigger on Auth's email-change write** (owner, 2026-11-29: removed from `20261205150008` before it was applied anywhere). The password step is the app's own; completing a change still needs the code from the current address.
- **Hosted secure email change is ON on both projects and stays ON.**
- Local real-Auth check: `scripts/verify-email-change-two-codes.mjs` (loopback only). No hosted email change has been tried.
- Before merge (owner, 2026-11-29): [rollback plan](ENGINEER_RELEASE_ROLLBACK_PLAN_20261129.md) is written; its two restore files are not.
- Hosted history read on 2026-11-30 (read-only): Acceptance and Production each at 269, latest `20261129130001`; no Engineer migration on either, under the current or an earlier version number.
- **Release order (each step needs the owner's approval):** (1) confirm secure email change and "Confirm email" are on for the target project; (2) compare the hosted "Change email address" template with `supabase/templates/email_change.html` (reworded 2026-11-29; the hosted body was not re-read since) and make sure both recipients get `{{ .Token }}`; (3) the owner decides the email sending limit for this flow; the change is not released before that; (4) give the Engineer migrations a reviewed hosted apply plan; (5) merge on the owner's instruction, apply, then promote the app; (6) owner test on Acceptance: new-address code first, then again current-address code first, then one code only (sign-in must still use the old email).
- Limits: both mailboxes are needed, so a person who lost the current one goes through support.

## Hosted Auth email-change template switched to codes (Acceptance and Production) - 2026-11-28

- **Changed in the Supabase dashboard on the owner's GO, on Acceptance (`nxossqhdfltcqdwvbewi`) and Production (`kkpkgjrweysgvhvkhzun`):** the "Change email address" subject and body now match `subject` in `supabase/config.toml` and `supabase/templates/email_change.html` on PR #296 (`{{ .Token }}`, no link). After a reload, each stored body matched the repository file by SHA-256 and the subject matched.
- Before the change both projects had Supabase's default link-only template (subject "Confirm your new email address"); "Reset template" is the dashboard's way back to the default (not exercised). No email-change call was found on `main` or in its history (searched `frontend/src` and `supabase/functions`).
- Read on both, unchanged: secure email change **on**, email code length 6, expiry 3600 s.
- **"Email address changed" notification, turned on later the same day on both (owner request):** subject and body now match `[auth.email.notification.email_changed]` in `supabase/config.toml` and `supabase/templates/email_changed.html`; after a reload the toggle was on, the body matched by SHA-256 and the subject matched. Before: off, with Supabase's default content (subject "Your email address was changed"). To undo, turn the toggle off. This is a notice after an email change, whichever client made it; it does not confirm or block the change.
- **No test email was sent.** The code screen is not deployed anywhere; delivery is unverified until PR #296 is released.


## Acceptance at 267: marketplace-retest applied, frontend 827fea7b - 2026-11-28

Supersedes, for Acceptance only, the migration count and frontend version in the entries below.

- **Acceptance** (`nxossqhdfltcqdwvbewi`): 267 migrations, latest `20261128150001`. Plan `marketplace-retest` (PR #298) applied by the owner from `main` `52789fe7`; post smoke OK. Read-only check afterwards: history 267, the money helper answers.
- **Acceptance frontend**: `aladdin-frontend-preview` version `827fea7b-0203-4ddd-b4e8-7c32eb65b8e3` (workflow run 46163825801, `main` `52789fe7`); smoke answered 200 (`/showroom` 307). Rollback target: `c905580f-cc66-4dab-91fe-7ed4f52bff49`.
- No signed-in browser check has run against this build. Still off: the timers Worker and WhatsApp sending. **Production** is unchanged.

## Marketplace retest fixes in a branch (F07, F09, F27-F29) - 2026-11-28

Nothing hosted changed; the Acceptance versions in the entry below stay current.

- Migration `20261128150001` (functions only: invoice seller address fallback, money text in notifications, waybill payment status; permission contract `20261128150001`) is **not applied**. Acceptance plan `marketplace-retest` (266 -> 267) is prepared and not run: [runbook](MARKETPLACE_RETEST_ACCEPTANCE_PLAN_20261128.md).
- F28 and F29 are frontend only. F30 (no reason on an admin return decision) waits for an owner decision.
- A Production plan prepared for 246 -> 266 must add this migration if it merges first.

## Acceptance at 266: marketplace-clarity applied, frontend c905580f - 2026-11-28

Supersedes, for Acceptance only, the migration count and frontend version in the entries below.

- **Acceptance** (`nxossqhdfltcqdwvbewi`): 266 migrations, latest `20261128120001`. Plan `marketplace-clarity` (PR #294) applied by the owner from `main` `98f60d52`; post smoke OK.
- **Acceptance frontend**: `aladdin-frontend-preview` version `c905580f-cc66-4dab-91fe-7ed4f52bff49` (workflow run 46152497141, `main` `98f60d52`); smoke answered 200 (`/showroom` 307). Rollback target: `ac701361-fdd1-4931-81cd-3b6fc0eb4fec`.
- Signed-in browser check: `/` offers "My account" only; the `MP-000013` waybill collects nothing and labels the address.
- Still off: the timers Worker (no reminders, escalations or automatic cancellation) and WhatsApp sending. **Production** is unchanged.

## Marketplace clarity apply plan prepared; Acceptance frontend ac701361 - 2026-11-28

Supersedes the frontend version and the migration status of the entry below.

- **Acceptance frontend** is `aladdin-frontend-preview` version `ac701361-fdd1-4931-81cd-3b6fc0eb4fec` (workflow run 46145935028, `main` `b2060bdc`, PR #293); smoke answered 200 (`/showroom` 307). Rollback target: `3fa20123-a84f-4e8c-836f-b49d4ca70412`.
- Migration `20261128090001` is merged and **not applied**. `20261128120001` (waybill) is in a branch. Acceptance plan `marketplace-clarity` (264 -> 266) is prepared and not run: [runbook](MARKETPLACE_CLARITY_ACCEPTANCE_PLAN_20261128.md).
- The timers Worker is still not deployed; deploy it only after this apply.

## Marketplace test-round fixes prepared; current Acceptance frontend - 2026-11-28

- **Acceptance frontend** is now `aladdin-frontend-preview` version `3fa20123-a84f-4e8c-836f-b49d4ca70412` (workflow run 46131423561, `main` `89b147f6`); rollback target `75fd1b92-2915-4a60-9b46-11018f39dfa1`. Ordering is on.
- Migration `20261128090001` is in a branch only: **not merged, not applied** to Acceptance or Production, and has no apply plan yet. The frontend of that branch also runs against the current Acceptance database (new fields are optional).
- The timers Worker is still not deployed, so no reminder, escalation or automatic cancellation runs.

## Engineer account port and registration opening (PR #296 open; not merged or deployed) - 2026-11-28

- Branch `feat/engineer-account-port-20261128`: the Engineer account ported onto `main` `98f60d52` (through #294); migrations `20261205150001`-`20261205150008`; permission contracts `20261205150001`-`20261205150006` and `20261205150008`. `main` through #341 is merged in; the Engineer migrations run after `20261205090001`.
- **No hosted change.** Acceptance and Production still refuse a fresh Engineer registration.
- Acceptance apply tooling (plan `engineer-account`, 273 -> 281, flagged `outOfOrder`: Acceptance holds `20261206090001` `site_content` from open PR #345, which sorts after the Engineer versions on `main`) is written and statically tested only; see [the draft plan](ENGINEER_ACCEPTANCE_PLAN_20261205.md). Restore-tested snapshot `aladdin-acceptance-20261206T015522Z` (273 migrations, restore run 47630420021: PASS) is pinned in the gate. PR #345 is merged (`0f3ee655`); the plan's pre/post permission contracts are fixed. Next: preflight and apply, each on the owner's GO. Nothing applied; Acceptance read at 273 / `20261206090001` on 2026-12-06.
- When released: apply the migrations, then promote the app immediately (see the review marker in `20261205150005`).

## Acceptance: UI fixes deployed; ordering switched on in the repository - 2026-11-28

- **Acceptance frontend**: `aladdin-frontend-preview` version `75fd1b92-2915-4a60-9b46-11018f39dfa1` (workflow run 46129164915, `main` `29ec0a98`, PR #291); smoke answered 200 (`/showroom` 307). Rollback target: `d96b440e-66fd-4ec4-b81b-0719186dd6aa`. A signed-in browser check confirmed the five fixes it covered (header account link, single currency, returns toggle above Save, "1 product", delivery fee of a free-shipping product).
- `NEXT_PUBLIC_MARKETPLACE_ORDERING` = "true" for the preview only (workflow and `wrangler.jsonc`). It takes effect with the next preview deploy of this change; record that version here. Rollback of ordering alone: roll back to the version above.
- Still off on Acceptance: the timers Worker (no reminders or automatic cancellation), WhatsApp sending, video. **Production** has neither Marketplace flag and is unchanged.

## Acceptance at 264: Marketplace orders applied and frontend deployed - 2026-11-28

Supersedes, for Acceptance only, every older entry below that says the 2026-11-24/26 migrations are not applied there.

- **Acceptance** (`nxossqhdfltcqdwvbewi`): 264 migrations, latest `20261126120002`. Plan `marketplace-orders` (246 -> 264, PR #289) applied by the owner from `main` `45e19ebb` with restore-verified snapshot `aladdin-acceptance-20261126T140613Z` (backup run 45835425956, restore run 45847352834). Preflight, post gate, contract `20261126120002`, catalog diff and `post` smoke passed. Read-only check afterwards: 11 orders, all `legacy` and finished; 36 notification templates; upload limits 50 / 150 / 1024 MB; no timers.
- **Acceptance frontend**: `aladdin-frontend-preview` version `d96b440e-66fd-4ec4-b81b-0719186dd6aa` (workflow run 46124438330, `main` `45e19ebb`); `/api/health`, `/`, `/auth/sign-in`, `/legal/terms` answered 200 in the workflow smoke. Previous version (rollback target): `48d796b8-febc-4261-8058-41e2eca6fa67`.
- Still off on Acceptance: ordering (`NEXT_PUBLIC_MARKETPLACE_ORDERING` unset), the timers Worker, WhatsApp sending, video. No signed-in browser check has run against this build.
- **Production** is unchanged by this: 246 migrations, latest `20261124120001`.
- Backups: both hosted projects run Auth `v2.199.0`; `restore-test.sh` pins that image (PR #288) and the kit in `aladdin-backups` was built from `main` `ef086fff` (carries PRs #277, #279, #288).

## Marketplace returns and exchanges, PR 15 (draft PR, not deployed) - 2026-11-25

Migrations 20261125130001-150003 exist only in the branch. Nothing applied to Acceptance or Production. New permission `marketplace_returns.review` (grantable). Buyer pages stay behind `NEXT_PUBLIC_MARKETPLACE_ORDERING`.

## Marketplace timers and payment complaints, PR 14 (draft PR, not deployed) - 2026-11-24

- Migrations `20261125120001-3` exist only on the PR branch; applied nowhere hosted. The timers Worker `edge/marketplace-timers-worker` is not deployed and no secret or variable is set; `scripts/marketplace-timers.mjs` is the manual alternative. Ordering stays behind `NEXT_PUBLIC_MARKETPLACE_ORDERING`. Admin queue `/admin/marketplace/payment-complaints` needs the grantable permission `marketplace_payment_complaints.review`.

## Marketplace order pages, PR 13 (draft PR, not deployed) - 2026-11-25

Migrations 20261125110001-130003 and pgTAP 330 exist only on the PR branch (stacked on PR 12). Nothing applied to Acceptance or Production. Ordering stays behind NEXT_PUBLIC_MARKETPLACE_ORDERING.

## Marketplace checkout and order model, PR 12 (draft PR #267, not deployed) - 2026-11-24

- Migration `20261125100001` exists only on the PR branch; applied nowhere hosted. Checkout v2 (`/market/checkout`, thank-you page) stays behind `NEXT_PUBLIC_MARKETPLACE_ORDERING`. Orders placed through it have `source = 'v2'`; older orders keep their statuses and legacy RPCs.
- Merges after #258 then #257; PR 13/14/15 build on its schema through the contract (PR #260).

## Marketplace saved addresses, PR 10 (draft PR, not deployed) - 2026-11-24

- Migration `20261125090001` (buyer addresses) exists only on the PR branch; applied nowhere hosted. Page `/settings/addresses` follows `NEXT_PUBLIC_MARKETPLACE_PREVIEW` and is not linked publicly; ordering stays behind `NEXT_PUBLIC_MARKETPLACE_ORDERING`. `NEXT_PUBLIC_MAPS_PROVIDER` / `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` are unset everywhere (map provider = none). The phone verification authority is unchanged and still OFF.

## Marketplace cart and sign-in, PR 11 (draft PR, not deployed) - 2026-11-24
- Branch `feat/mkt-cart-signin-20261124`: migration `20261125090002` (account cart, guest-cart merge, own-showroom rule on the cart and on `marketplace_orders`) is NOT applied to Acceptance or Production (rolled-back transactions on the local isolated stack only). Everything is behind `NEXT_PUBLIC_MARKETPLACE_ORDERING` = "true" (default off) and the Marketplace preview flag; the cart ends at a disabled "continue to checkout" until PR 12. Acceptance remains at 237 migrations, latest `20261122090002`; main's latest migration is `20261123160002`.

## Marketplace saved addresses, PR 10 (draft PR, not deployed) - 2026-11-24

- Migration `20261125090001` (buyer addresses) exists only on the PR branch; applied nowhere hosted. Page `/settings/addresses` follows `NEXT_PUBLIC_MARKETPLACE_PREVIEW` and is not linked publicly; ordering stays behind `NEXT_PUBLIC_MARKETPLACE_ORDERING`. `NEXT_PUBLIC_MAPS_PROVIDER` / `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` are unset everywhere (map provider = none). The phone verification authority is unchanged and still OFF.

## Marketplace v2 + seller slug + localized stock notification: live on Production and Acceptance - 2026-11-25
- **Acceptance** (`nxossqhdfltcqdwvbewi`): 246 migrations, latest `20261124120001`. `marketplace-v2` (244) was applied earlier; `marketplace-slug` (244 -> 246, migrations `20261124090001` and `20261124120001`) applied by the owner on 2026-11-25 from `main` `d33afa66` (post gate ok, 954 functions match contract `20261124120001`, catalog diff exactly 4 objects). Frontend of `d33afa66` deployed to the preview Worker. Browser check passed: the stock notification shows the English product name in English and the Arabic name in Arabic (earlier notifications keep their old text).
- **Production** (`kkpkgjrweysgvhvkhzun`): 246 migrations, latest `20261124120001`. Plan `prod-marketplace-v2` (237 -> 246, 9 migrations) applied by the owner on 2026-11-25 from `main` `d33afa66` with restore-verified snapshot `aladdin-production-20261124T133628Z`. Post gate ok: 954 functions match the contract, catalog diff exactly 318 objects, 6 new tables, 8 notification templates (2 stock templates seeded localized), 15 owner-message presets, `marketplace_open` = true (the Marketplace is OPEN), `media_verification_ready` = true (image verification mandatory), no Marketplace video rows. Existing data unchanged (1 seller, 0 products); the slug backfill wrote 1 organization (`fff`).
- **Production frontend**: `aladdin-frontend-production` version `1babd2c0-ded2-4e44-a73e-982e62179485` (built from `main` `d33afa66`, `frontend-upload` with `media_mode=match-live`, media flags verified equal to the live version) promoted by the owner to 10% and then 100% on 2026-11-25. HTTP smoke (`marketplace-v2-smoke.mjs http`, `SMOKE_TARGET=production`) OK; the live `/api/health`, `/`, `/market` and `/auth/sign-in` answer 200.
- Not verified from the repo: the Worker video flags (`VIDEO_ENABLED` not `"true"`, `VIDEO_ROUTES` off) are an owner check in Cloudflare. Ordering/checkout stays off (browse-only). Known cosmetic bug: editing the quantity in the product list shows "stock changed since you opened the page, try again" although the change is saved.
- Recovery on Production: forward-fixes in order `marketplace-stock-notify-restore-previous.sql`, `marketplace-slug-remove.sql`, `marketplace-v2-remove.sql` (guards refuse after user-written Marketplace rows exist); rows written after the push are recoverable only from the backup.
- Open drafts that will hit the drift guard when merged: #257 (`20261125090002`), #258 (`20261125090001`), plus #267-#269 (order model); each needs its own plan update.

- Open drafts that will hit the drift guard when merged: #257 (`20261125090002`), #258 (`20261124100001`), plus #267-#269 (order model); each needs its own plan update.

- Open drafts that will hit the drift guard when merged: #257 (`20261124110001`), #258 (`20261125090001`), plus #267-#269 (order model); each needs its own plan update.

## Stock notification fix stacked on the gated plans (draft PR, nothing applied) - 2026-11-24
- Migration `20261124120001_marketplace_stock_notify_localized.sql` (EXPAND-only, no new permission) is NOT applied to Acceptance or Production. `marketplace-slug` = Acceptance 244 -> 246 (2 migrations), `prod-marketplace-v2` = Production 237 -> 246 (9 migrations, post contract `20261124120001`). Undo order: marketplace-stock-notify, marketplace-slug, marketplace-v2. Apply is owner-run on an explicit GO.

## Seller slug folded into the gated plans (draft PR, nothing applied) - 2026-11-24
- Owner decision (final): COMBINED plan. `prod-marketplace-v2` is now EIGHT migrations, Production 237 / `20261122090002` -> 245 / `20261124090001` (the seven marketplace-v2 + `20261124090001` seller public slug, PR #252); forward-fix order slug then marketplace-v2. New Acceptance plan `marketplace-slug` (244 -> 245, pre contract `20261123160002`, post `20261124090001`), to be applied to Acceptance BEFORE Production. `marketplace-v2` stays valid as the historical, already applied Acceptance plan.
- Measured on a scratch replay (`scripts/hosted-db/marketplace-slug-scratch-proof.mjs`): the slug migration changes 3 catalog objects (2 functions, 1 trigger) and writes `organizations.slug` for approved sellers that have none (existing slugs never change). New pinned forward-fix `forward-fix/marketplace-slug-remove.sql` (refuses before any change when it cannot prove safety; backfilled slugs are data and stay). New read-only smoke `marketplace-slug-smoke.sql/.mjs`, run by `acceptance-apply.sh` (marketplace-slug) and `production-apply.sh` (prod-marketplace-v2) before and after the push.
- Runbooks: `docs/operations/MARKETPLACE_SLUG_ACCEPTANCE_PLAN_20261124.md`, `docs/operations/MARKETPLACE_V2_PRODUCTION_PLAN_20261124.md` (amended). The real drift command passes for both plans on this checkout. Nothing applied to Acceptance or Production; Acceptance is recorded at 244 and Production at 237 (not re-read live).

## Marketplace v2 PRODUCTION apply plan prepared (draft PR, nothing applied) - 2026-11-24
- Plan `prod-marketplace-v2` in `scripts/hosted-db/acceptance-gate.mjs` (target `production`): the same seven migrations as `marketplace-v2`, Production 237 / `20261122090002` -> 244 / `20261123160002`, derived from the Acceptance plan (same measured 315-object diff, same pinned forward-fix). Runbook: `docs/operations/MARKETPLACE_V2_PRODUCTION_PLAN_20261124.md`. Run through `production-preflight.sh` / `production-apply.sh` (now accept `prod-marketplace-v2`; smoke before and after the push); Production HTTP smoke needs `SMOKE_TARGET=production`.
- Production is recorded at 237 (prod-catchup applied 2026-11-23, section below); that value was NOT re-read live. The pinned Production snapshot (210) is refused: a restore-tested Production snapshot taken at >= 237 must be pinned first (none is; `aladdin-production-20261123T162323Z` has no recorded restore test). Nothing applied to Production or Acceptance; Acceptance `marketplace-v2` must succeed first (evidence list in the runbook).
- `prod-catchup` can no longer run from current main (its drift check refuses the seven newer migrations); it is already applied, so that is expected.

## Marketplace v2 Acceptance apply plan prepared (draft PR, nothing applied) - 2026-11-23
- Plan `marketplace-v2` in `scripts/hosted-db/acceptance-gate.mjs`: the seven Marketplace migrations merged to main on 2026-11-23 (`20261123090001`, `100001`, `120001`, `130001`, `150001`, `160001`, `160002`; PRs #238-#241, #246, #249), Acceptance 237 -> 244, permission contract `20261123160002`. Runbook: `docs/operations/MARKETPLACE_V2_ACCEPTANCE_PLAN_20261123.md`. **Not applied** to Acceptance or Production; the owner runs `acceptance-apply.sh` with an explicit GO.
- Needs a fresh restore-verified Acceptance snapshot (>= 237 migrations): **none is pinned**, the newest pinned one has 232 and is refused. Forward-fix `forward-fix/marketplace-v2-remove.sql` (guarded, object-level; the enum value and `media_verification_ready` are not undone). Acceptance itself is unchanged: 237, latest `20261122090002`.

## Marketplace product review, PR 6 (draft PR, not deployed) - 2026-11-23
- Branch `feat/mkt-product-review-20261123`: migration `20261123100001` (product-level review RPCs, owner message presets, image replacement, image verification always mandatory) is NOT applied to Acceptance or Production (local isolated stack only). Admin page `/admin/marketplace/media` is now "Product review" (one card per product, images in a scrollable strip); the media on/off card is gone. First emitter of `app.notify_from_template` (`marketplace.product.rejected`, owner only, on rejection only). Nothing deployed.
- Acceptance (`nxossqhdfltcqdwvbewi`) is at 237 migrations, latest `20261122090002` (registration gate applied 2026-11-23, see the section below). The frontend matching `main` `b7de7c6b` is deployed to the preview Worker (version `41b77bf4-53b4-408d-9891-b527c540b0c6`). Production is untouched (last recorded 207).

## Registration gate on Acceptance (ADR-0031 PR 1 + security fix) - 2026-11-23
- Applied to Acceptance by the owner with `acceptance-apply.sh --plan registration-gate` from `main` `b7de7c6b` (PRs #226, #227, #229): `20261122090001` (Admin users registration state) and `20261122090002` (central registration gate in `app.api_pre_request`). Function-only, so no backup was needed. Post-push gate: 237 applied, none pending, permissions match contract `20261122090002` (900 functions), catalog diff exactly the five plan functions, media/storage counts verified.
- Recovery if ever needed: the pinned forward-fix `scripts/hosted-db/forward-fix/registration-gate-restore-previous.sql` (sha256 `39f99de6d09a5a7d1b5e0250091ec2eadaa37c56c55b3e382857fe43daf22d18`, owner GO only).
- Post-apply refusal smoke test PASSED (owner-run, 2026-11-23, `registration-gate-smoke.mjs` with a real access token of a `consent_pending` account): a table UPDATE/DELETE/INSERT, a state-changing RPC and the `graphql_public` schema were refused with HTTP 403 `registration_incomplete`; a read, `my_registration_state` and `my_account_status` still worked. The optional finished-account check was not run live (covered by pgTAP 143 and the local 78-check sweep).
- Not covered: phone sign-up UI (WhatsApp/OTP authority is OFF), Google/Facebook OAuth in a browser. Known step-6 gap: `invitation_accept` creates an active membership that the grandfather clause treats as registered without a consent check.
- Production is untouched. Throwaway Acceptance test account `xinewi8470@anonmart.com` (finished registration) remains; the owner may delete it.

## Production frontend version - 2026-11-23
- `aladdin-frontend-production` serves version `1718d6d5-1ee7-4b47-9bfb-70ecb3448c4d` at 100% (10% at about 10:10 UTC, 100% at about 10:14 UTC), built from `main` `5427eedb` by `cloudflare-production.yml` (`frontend-upload`, `match-live`) and promoted by hand from the dashboard. It contains Next.js 16.4.6 (#228), `prefetch={false}` on the Terms/Privacy links that open in a new tab (#230) and the anonymous Landing page edge cache (#231, `LANDING_EDGE_CACHE_SECONDS=300`, response header `x-landing-cache`). Rollback target: the previous version `56c08eae` (dashboard Deployments, or `wrangler rollback --env production`).
- Checked after activation (from a single machine, anonymous): 20 of 20 requests to `/` returned `HIT`; `/auth/sign-in`, `/legal/terms`, `/legal/privacy` and `/market` returned 200; requests with a Cookie, a query string or an `RSC` header were never cached. NOT measured: the effect on `_rsc` requests, on `Network connection lost` errors, on Worker CPU, and logged-in pages. That needs 24 hours of traffic compared with the 24 hours before (about 30% `_rsc`, 63 errors, median CPU about 240 ms).

## Marketplace public catalog v2 (draft PR, not deployed) - 2026-11-23
- Branch `feat/mkt-public-catalog-20261123`: migration `20261123150001` (browse / delivery / seller / status public reads) is NOT applied to Acceptance or Production (local isolated stack only). Requires PR 7 #241 and PR 8 #240 merged first for the full feature (it degrades without them). Nothing deployed.

## Marketplace product video (draft PR, not deployed) - 2026-11-23
- Branch `feat/mkt-product-video-20261123`: migrations `20261123160001` (enum value `marketplace`) and `20261123160002` (media_videos gains the marketplace scope, review columns, the append-only `marketplace_video_events` trail, seller list RPC, three admin review RPCs, org.manage authorization, cap trigger follows the `product` video limit) are NOT applied to Acceptance or Production (isolated local stack only). Video delivery stays OFF (`VIDEO_ENABLED=false`, Worker `VIDEO_ROUTES="off"`), so nothing changes live until the video path itself is activated (ADR-0020).
- Buyer playback of a Marketplace video is NOT enabled: `media_edge_video` admits only the seller's managers (org.manage) and `marketplace_media.moderate` reviewers. The public product page adds the buyer rule later.
- Not verified: real R2 upload, the transcode worker on a Marketplace row, the media Worker serving it, and any browser run.

## Marketplace seller approval v2 (draft PR, not deployed) - 2026-11-23
- Branch `feat/mkt-seller-approval-v2-20261123`: migration `20261123090001` (status `rejected`, reversible revoke, owner request RPC, owner-message presets, owner-only notifications through the templates) is NOT applied to Acceptance or Production (local isolated stack only, rolled-back transactions). Pages: `/admin/marketplace`, `/admin/notification-templates` (preset editor), `/showroom/marketplace`.
## Marketplace seller delivery and payment settings (draft PR 8, not deployed) - 2026-11-23
- Branch `feat/mkt-delivery-payment-settings-20261123`: migration `20261123120001` (preparation days, per-area duration / next-day / free-shipping minimum, per-product free shipping, InstaPay full payment, append-only settings audit, `app.marketplace_seller_commerce_missing` readiness contract) is NOT applied to Acceptance or Production (local isolated stack only, tested in rolled-back transactions). The publication gate is untouched (PR 7 consumes the readiness function). Seller pages: `/showroom/marketplace/delivery` and `/showroom/marketplace/payments`.

## Marketplace publication gate v2 and product form (draft PR, not deployed) - 2026-11-23
- Branch `feat/mkt-publication-gate-20261123` (Marketplace PR 7): migration `20261123130001` is NOT applied to Acceptance or Production (local isolated stack only). Adds the Marketplace open/close switch (`marketplace_open`, Super Admin permission `marketplace_platform.manage`, audited), per-product low-stock threshold with in-app owner notifications, stock-out withdrawal from the storefront, auto-unpublish on seller suspension, payment and delivery as publish conditions, changeable product type, 5 media slots. The Marketplace video upload path is still OFF. Existing published products of a seller without a payment method or delivery are unpublished on their next save.

## Marketplace browse-only and seller slug (draft PR, not deployed) - 2026-11-24

- Branch `feat/mkt-browse-only-slug-20261124`: migration `20261124090001` is NOT applied to Acceptance or Production (local isolated stack only). Adds the public slug of an approved seller (trigger + backfill). `NEXT_PUBLIC_MARKETPLACE_ORDERING` (unset = browse-only) hides add-to-cart and the cart entry; no variable was set anywhere.

## Marketplace notification templates (draft PR, not deployed) - 2026-11-21
- Branch `feat/mkt-notification-templates-20261121`: migration `20261121090003` (templates, history, `notifications.content`, six `marketplace.*` event types) is NOT applied to Acceptance or Production (local isolated stack only). Admin page `/admin/notification-templates`. No emitter calls it yet (PR 5 and PR 6).

## Site-wide media policy (draft PR, not deployed) - 2026-11-21
- Branch `feat/mkt-media-policy-20261121` (ADR-0030, Proposed): 10 MB image / 100 MB video per-file caps, re-encoded originals without personal metadata, video original deleted only after verification, rejected Marketplace images purged after 2 days. Migration `20261121090001` is NOT applied to Acceptance or Production (local isolated stack only). Nothing deployed.

## Redis moved from preview to production only (draft PR, not deployed) - 2026-11-15
- Owner decision: preview `REDIS_CACHE_ENABLED=false`; only production uses Redis (whole 500,000 commands a month). The live preview keeps its current Redis settings until a version with this config is deployed. Preview acceptance runs then exercise the in-memory / Postgres fallback, not Redis.

## Redis enabled for Production (draft PR, not deployed) - 2026-11-15
- Owner-approved. `frontend/wrangler.jsonc` production: `REDIS_CACHE_ENABLED=true`, `REDIS_REST_URL=https://alert-bedbug-148148.upstash.io` (the preview's database), `REDIS_KEY_ENV=production`; `REDIS_REST_TOKEN` joins `secrets.required`. The Production Worker does NOT have the secret yet: a deploy is refused until the owner runs `wrangler secret put REDIS_REST_TOKEN --env production` (normal read-write token).
- Live Production is unchanged until a version with this config is deployed and promoted. Budget: the 500,000 commands a month are shared with the preview. Rollback: `REDIS_CACHE_ENABLED=false`.

## Legacy URLs blocked at Cloudflare; retired entry redirects removed (draft PR) - 2026-11-15
- Production Cloudflare zone `aladdindecore.com` has the custom WAF rule "Block legacy website paths" (rule 1) (Block, active, first): the old site's `/b2b_web_site/`, `/b2c/accounts/`, `/uploads/albums_images/`, `/b2b/api/uptime-home`, and the retired `/installer/`, `/temporary/craftsman/`, `/showroom/sign-*` URLs answer 403 at the edge. Bot Fight Mode is off. Undo: delete or disable the rule.
- Same zone, added 2026-11-16 (owner-approved): custom rule 2 "Block common scanner paths" (Block): paths containing `/wp-`, `xmlrpc`, `phpmyadmin`, `/.env`, `/.git`, `/.aws`, `/.docker`, `/.ssh`, `/.anthropic`, `/.vscode`, `/.DS_Store`, `client_secrets.json`, `/api/dev/`, or ending `.php .asp .aspx .jsp .sql .bak .yml .yaml` answer 403 at the edge (`/.well-known/` is not matched). Rate-limiting rule "Rate limit auth POST": more than 20 POSTs to `/auth/*` from one IP in 10 s are blocked for 10 s (the Free plan only allows 10 s windows). Min TLS is 1.2. Undo: delete or disable the rule.
- Branch `chore/remove-retired-entry-redirects-20261115` removes the six redirects for the retired entry pages from `next.config.ts` (they 404 once deployed). Not merged, not deployed; Acceptance and Production still redirect until then.

## Account identity Phase 1 planning (draft PR-0, docs only) - 2026-11-10
-## Account identity Phase 1 Acceptance preflight (v1.5) - 2026-11-11
- Live (read-only, 10:14Z): Acceptance `nxossqhdfltcqdwvbewi` 207 applied, latest `20261107090006`, no gaps; Production the same list. Pending on Acceptance vs `main` `2aa365a5`: only `20261110090001` (media ids-only keys). M1 `20261110090002` is on #171 only. This supersedes the 203 / `20261107090002` numbers in the 2026-11-08 section below.
- Acceptance schema equals a clean replay of the 207 migrations (catalog fingerprint, 12/12 sections) and function permissions match contract `20261107090006` (753). Counts: auth users 23, `media_storage_locations` 18, `storage.objects` 1; `app.backup_environment` 1 row (`acceptance`, initialized 2026-11-11 12:29:19Z; `backup_runs` 0, `backup_settings` 1), schedules off. Newest restore-verified Acceptance snapshot is `aladdin-acceptance-20261108T094450Z` (backup run 42468447400 PASS, restore run 42469078723 PASS; 167 tables, 2584 rows, 203 migrations, 9 R2 files; objects confirmed present 2026-11-11, bucket has no lock rule). It is a historical recovery reference only: it predates the four 2026-11-07 migrations and all data changes after 2026-11-08 09:44Z, so it is NOT a current full recovery point. M1 and the media migration are function-only (no stored row rewritten) but change runtime behaviour; each recovers by a locally tested forward-fix pinned in `acceptance-gate.mjs` (PR #179; media forward-fix has a guard and is valid only before the Track C copy rehearsal), so no backup is required for them. A fresh restore-tested backup is mandatory before M2, M3, Auth metadata cleanup, audit-log redaction, the Track C media copy and Production.
- Nothing applied, deployed, merged or dispatched by this work. Scripts re-pinned in draft PR #179; runbook `docs/operations/account-identity/P1-ACCEPTANCE-RUNBOOK.md`.

 2026-11-11 (v1.4): #173 is the combined application PR (contains all commits of #171 and #172); #172 is superseded and must not merge alone; recommended order #171 (M1, DB only), merge `main` into #173, #173, close #172 (owner actions, not executed). Verified from the repo: no workflow applies a hosted migration or deploys Production on a push to `main` (Cloudflare/Supabase/Vercel dashboard integrations are OPEN owner checks). M1 must be applied to an environment before the new app is deployed there; gates (a)-(g) in master plan 3.10 all OPEN; ordered Acceptance checklist in 3.11 (nothing executed). Hosted state untouched.
- Branch `docs/p1-username-dob-plan-20261110` from `main` `1b00ff4`: plan v1.1, impact inventory, migration design, PR matrix under `docs/operations/account-identity/`. No code, SQL or migration; nothing applied or deployed.
- 2026-11-10 follow-up (W2, docs only): PR-1 is #171 (`20261110090002` after the 2026-11-11 rename; CI green on `b30ad71d` ran under the old label `20261110090001`, run `42848064753`, so it must be re-proven on the renamed head); #128/#129 are on HOLD; the audit_log redaction design is approved but not executed anywhere (draft SQL and tests under `docs/operations/account-identity/drafts/`, local proof 39 of 39); Auth `identity_data` copy of `birth_date` cannot be cleaned by a supported API (owner decision); the 13 local permission-gate deviations are a CLI 3.0.0 image artifact (the pinned CLI 2.110.0 passes). Evidence: `docs/operations/account-identity/P1-EVIDENCE.md`. Nothing applied or deployed.
- Hosted state read-only (subagent-reported): Production and Acceptance both 207 migrations ending `20261107090006` (the "4 pending" note in the migration rollout section below is stale). Planned migrations M1 `20261110090002`, M2 `20261111090001`, M3 `20261111090002` are design only.

# Runtime State

## Migration rollout preparation (PRs #148 merged, #153 open) — 2026-11-08
- Live history read-only at 07:50Z: Acceptance (`nxossqhdfltcqdwvbewi`) 203 applied, latest `20261107090002`, pending `090003-090006` (plain push). Production (`kkpkgjrweysgvhvkhzun`) 203 applied, latest `20261107090003`, pending `20261105090001` (older than latest, needs `--include-all`) plus `090004-090006`. End state on both: 207, none pending. Nothing applied by this work.
- Acceptance snapshot `aladdin-acceptance-20261108T094450Z`: backup run 42468447400 PASS, restore test PASS (aladdin-backups run 42469078723); the earlier `20261108T060819Z` (restore run 42461215127) is superseded. Historical reference, not a current recovery point (see line 4). The Acceptance migration apply steps still need their own owner GO each (media, then M1).
- **Production approval prerequisite (open blocker):** a recovery rehearsal of a fresh Production snapshot, with the 4 pending migrations applied to the restored copy and permissions verified. `scripts/hosted-db/production-rehearsal.sh` is pinned to an old branch/SHA and the old 26-migration baseline, so it must be adapted first. See `docs/operations/MIGRATION_DRYRUN_RUNBOOK_20261108.md` section E.
- 2026-11-08 09:40Z: Acceptance read-only dry-run PASS (owner-run); apply plan, post-validation and gate status in the runbook sections F-H. Acceptance push waits on: merge of #153, backup freshness decision, owner GO.
- Tooling: `p2-gate.mjs`/`production-p2-push.sh`/`production-recovery-snapshot.sh` updated to 203 / 4 pending (#148); `acceptance-preflight.sh` and `verify-permissions-readonly.sh` added (#153), tested offline only, never run against a hosted project.
- Known gap: the `supabase-rls` permission gate is local-container only; hosted permissions are checked with `verify-permissions-readonly.sh`. No scripted restore into a new hosted Production project exists.

## Showroom social links (draft PR) — 2026-11-05
- Branch `feat/showroom-social-links-20261105` (from `main` `f823d88c`): migrations `20261107090001` and `20261107090002` plus the frontend. Draft PR opened 2026-11-07; not applied to Acceptance or Production; both migrations are expand-only. Deploy order when approved: migrations first, then the frontend. Rollback: revert the frontend, the migrations may stay.
- Review fix wave (local): links limited to showrooms in the RPCs, action and wizard; completion item mirrors the address rule; i18n and accessibility fixes. pgTAP now 145 files / 6513 tests PASS.
- Local verification: pgTAP 145 files / 6499 tests PASS, migration policy PASS, permission contract 695 exact PASS, Playwright journey 6 passed on a private local stack. Details in the work log.

## Persistent Showroom shell (draft PR, not merged) — 2026-11-05
- Branch `fix/persistent-workspace-shell-20261105` from `main` `f823d88c`. Frontend routing only: `/b2b/*` and `/showroom/*` now live under the `(workspace)` route group so the Showroom shell stays mounted when a link crosses between them ([ADR-0025](../decisions/ADR-0025-persistent-showroom-shell.md)). No URL, migration, permission, hosted or deploy change.
- Verified locally: typecheck, lint, production build, focused and full Vitest (see the work log for the 5 failures and why each is or is not this change). Not verified in a browser; the new Playwright spec is unrun.

## WhatsApp OTP admin-controlled limits (stacked PR on #127, code only) — 2026-11-02

- Branch `feat/whatsapp-otp-admin-settings-20261103` (worktree `D:/projects/aladdin-b1-recon`) adds Super Admin control of the Daily Send Limit, the Hard Ceiling and the 70 % / 90 % alert thresholds from `/admin/whatsapp-otp`: Worker D1 migration `0002`, signed `/v1/admin/*` routes, a cron-driven alert outbox, Supabase migration `20261103090001` and the app page, action and `/api/internal/whatsapp-otp/notify` callback.
- **Nothing hosted changed.** No migration applied, no Worker deployed, no secret created or rotated, no message sent. Production Worker and D1 are untouched (D1 inspected read-only: empty table, no `d1_migrations`).
- The `OTP_DAILY_SEND_LIMIT` variable is gone; the limit lives only in D1. Until a Super Admin sets it, sending answers `503 budget_unconfigured`.

## WhatsApp OTP Phase C CLOSED on Acceptance — 2026-11-02 (everything OFF)

- **Pilot PASS:** the Worker delivered a real OTP from Meta sender `1458603463983505` (template `aladdin_otp`, `ar`) and an end-to-end sign-up was verified (grant consumed, `auth.users` 14, profile `phone_verified_at` set). Root cause of the earlier Meta code 10: the System User token lacked the granular `whatsapp_business_messaging` permission for the sender's WhatsApp Account; fixed by assigning the account and regenerating the token. Details: [work log 2026-11-02](AGENT_WORK_LOG.md).
- **Current hosted state (Acceptance only):** Worker `aladdin-whatsapp-otp-preview` active version `4d41419c-3854-4b29-ad53-e9ec81d732fc` (100%, code `31b1d7ff`, sender `1458603463983505`, `WHATSAPP_DELIVERY_ENABLED=false`); delivery-ON build `56a4ffe6-f51b-42f2-aa98-40e791ffa8e1` is uploaded and inactive. `WHATSAPP_ACCESS_TOKEN` (Secrets Store) holds the new correctly-scoped token (modified 2026-11-02 13:29Z). DB `false|false|off`, limits `5 / 6 / 60 s`; frontend `c97050e6` with `PHONE_OTP_DELIVERY=off` and both `PHONE_*_ENABLED=false`. D1 journal: 4 `failed`, 2 `accepted`.
- **Repo:** branch `integration/whatsapp-otp-worker-r2-20261031`; sender change committed as `bb4cf537` on top of `31b1d7ff`; PR #127 stays Draft and unmerged. Production, Auth providers and `main` untouched.
- **Open:** one throwaway Acceptance test account (`pilotwa1106`) remains (owner decision to delete); approved display name "Aladdin" still pending activation; no webhook/delivery receipts (app unpublished); the old sender is untested with the new token; Production activation and PR merge need explicit owner approval.

## WhatsApp OTP Phase C: C3/C4 attempt interrupted, back to OFF — 2026-11-01

- C3 ran at 14:41-14:43Z; the owner's accidental *Create Account* click at **14:47:04Z** created one challenge, closed `delivery_failed` in 0.2 s (Worker delivery stayed `false`; no message; D1 0 rows; `auth.users` 13; 0 grants). The hourly pilot start is spent until **15:47:04Z**.
- Safe state restored 14:50Z (frontend `7ff6c04d`): DB `false|false|off`, app flags `false`, `PHONE_OTP_DELIVERY=off`. Pilot limits `1 / 1 / '1 hour'` are still set (originals `5 / 6 / '1 minute'`). C5 not approved.
- Findings F1 (client resend countdown ignores `resendAvailableAt`), F2 (code screen says sent after a delivery failure) and F3 (read-only C4) are in the [Phase C plan](../security/WHATSAPP_OTP_PHASE_C_PILOT_PLAN.md#preparation-incident-and-findings--2026-11-01-c4-attempt-no-message-sent).

## WhatsApp OTP Phase B CLOSED; Phase C prepared, not approved — 2026-11-01

- **Phase B CLOSED on Acceptance** (`nxossqhdfltcqdwvbewi`): `20261030090001` and `20261030090002` applied by a plain `supabase db push` (199 applied / 199 repo); `aladdin-frontend-preview` runs the integrated build from `b29a3169` with the seven `PHONE_*` secrets; final frontend version `dbe1a188-1583-410b-a5b5-f06bbd92f402`; rollback code target `da4eb8c9-f4f2-4434-9184-d92d9b18a90f`. Worker `aladdin-whatsapp-otp-preview` unchanged at `6eb9364d`, `WHATSAPP_DELIVERY_ENABLED="false"`. Evidence: [Phase B results](../security/WHATSAPP_OTP_PHASE_A_CLOSURE_AND_PHASE_B_PLAN.md#phase-b--actual-results-closed), [JSON](evidence/whatsapp-otp/phase-b-results-20261101.json).
- **Current state: everything OFF.** DB `false|false|off`; `PHONE_VERIFICATION_ENABLED=false`, `PHONE_SIGNUP_VERIFICATION_ENABLED=false`, `PHONE_OTP_DELIVERY=off`; Worker delivery `false`. Two retained dry-run challenges (both `delivery_failed`) and 6 config audit rows; `auth.users` 13; D1 journal 0 rows. Phone sign-up shows "isn't available right now" on the preview.
- **Not verified:** hosted authentication paths (email login, phone-alias login, OAuth) were not exercised; B6 was UI checks only. The Worker's `503 delivery_disabled` is inferred from `delivery_failed`.
- **Phase C is prepared, not approved:** [Phase C pilot plan](../security/WHATSAPP_OTP_PHASE_C_PILOT_PLAN.md). It needs two approvals (preparation with Worker OFF; then the explicit `WHATSAPP_DELIVERY_ENABLED=true` window). The Worker has no per-recipient quota, so the pilot caps the database limits (`signup_phone_hourly=1`, `user_hourly_starts=1`, `resend_cooldown='1 hour'`); the dry-run challenges make the earliest start **14:40Z**.
- Nothing merged (PR #127 draft); Production, Auth providers and `main` untouched.

## WhatsApp OTP Worker Phase A closed; Phase B awaiting approval — 2026-11-01 (superseded by the Phase B CLOSED section above)

- Branch `integration/whatsapp-otp-worker-r2-20261031` (reviewed code head `39523e4b`; 199 migrations, latest `20261030090002`). Nothing merged to `main`; Production untouched.
- **Phase A CLOSED:** Worker `aladdin-whatsapp-otp-preview` active version `6eb9364d-aa89-4e30-9005-a516ac0cd29f` (100%), code version `3e02b69b-865f-4eb1-854a-d22f7359a8dd`. `IDEMPOTENCY_DB` → D1 `da65d5e4-8344-4078-9c2d-8a4bb4907f79`; `OTP_SIGNING_SECRET` and `WHATSAPP_ACCESS_TOKEN` → Secrets Store `acfaa67f391e499db6fde398022f50ce`; `OTP_ALLOWED_RECIPIENTS` present. Vars: `OTP_ENVIRONMENT=acceptance`, `OTP_RECIPIENT_MODE=allowlist`, `WHATSAPP_DELIVERY_ENABLED=false`, Graph `v25.0`, template `aladdin_otp`, language `ar`, sender `1415528588305492`.
- The only Worker trigger is `https://aladdin-whatsapp-otp-preview.bstalent9.workers.dev`: `workers.dev` enabled, `routes: []`, zero routes on the `aladdindecore.com` zone, no custom domain. Signed preflight PASS with `delivery_enabled:false`, `environment:acceptance`, `allowlist_entries:1`. Rollback target `6dffc68b` (previous secret state) or `3e02b69b` (code, then re-apply signing secret/allowlist).
- **Acceptance read-only history (2026-11-01):** project `nxossqhdfltcqdwvbewi`; 197 applied / 199 repo; latest `20261029090002`; only `20261030090001` and `20261030090002` missing; no applied-not-in-repo; no out-of-order; `plain_push_possible:true`; `--include-all`/repair not needed.
- **Acceptance current state:** alias users 0; profiles with phone 4 / verified 0; legacy `public.phone_verification_challenges` approx. 0 rows; authority objects absent. Auth phone provider OFF, Send SMS hook OFF, before-user-created hook OFF, CAPTCHA ON, Google/Facebook ON. The 13 disputed functions keep `anon:false`, `service_role:false`, `authenticated:true`.
- **Phase B prepared, not executed.** Plan: [Phase A closure and Phase B plan](../security/WHATSAPP_OTP_PHASE_A_CLOSURE_AND_PHASE_B_PLAN.md). It applies only the two dormant migrations, deploys the integrated build to `aladdin-frontend-preview` (current active version `da4eb8c9-f4f2-4434-9184-d92d9b18a90f`, the rollback target), sets the seven `PHONE_*` secrets with flags false, runs one dry run that must end in Worker `503 delivery_disabled` + challenge `delivery_failed`, then returns all switches to off. Edge delivery stays `false`; no Auth, Production or merge change.
- **Local rehearsal PASS:** `supabase/tests/r2/acceptance_order_rehearsal.sh` on the exact 197-version local history; plain forward push applies the two; existing email/alias logins, profiles and old history rows unchanged; switches `false|false|off`; alias guard deferred/inert.

## Instagram-style auth (PR #113 branch, not deployed) — 2026-10-28
- Branch `claude/project-thread-1bi6x0` ([ADR-0025](../decisions/ADR-0025-one-field-sign-in-whatsapp-sign-up.md)): one-field sign-in (mobile number, username or email), centred sign-up with birthday and username, mobile sign-up for every account type verified by a WhatsApp code (Meta Cloud API), Google/Facebook on `/auth`, the installer/showroom phone pages removed (redirects). Plus [ADR-0026](../decisions/ADR-0026-account-basics-onboarding.md): a one-time "Complete your account" screen (`/onboarding/basics`) asking phone, governorate + town and specialties when missing; migration `20261029090001` not yet on any hosted project (reviewed 2026-10-29: owner-only branch fallback, persona-matched specialties).
- Migration `20261028090001_sign_up_birthday_and_phone_codes.sql` is in the repo only: **not applied** to Acceptance or Production (owner approval pending). The preview needs it before sign-up works there.
- Worker secrets `WHATSAPP_ACCESS_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID` are not set yet (owner step); until then mobile sign-up says it is unavailable. `WHATSAPP_OTP_TEMPLATE=aladdin_login_code` is in `wrangler.jsonc`.
- Acceptance has Google/Facebook switched off, so the preview shows no provider buttons; Production has both on.

## 2026-10-28 — WhatsApp OTP Acceptance D1 provisioned (not deployed)

- Cloudflare D1 database `aladdin-whatsapp-otp-acceptance` (`da65d5e4-8344-4078-9c2d-8a4bb4907f79`) verified in the Aladdin account.
- Added `IDEMPOTENCY_DB` binding in the isolated preview Worker's `wrangler.jsonc` to that database, without deploying the Worker.
- Applied the exact two DDL statements from `edge/whatsapp-otp-worker/migrations/0001_hook_events.sql` to the dedicated D1 via Cloudflare API. Confirmed `whatsapp_hook_events` table and `whatsapp_hook_events_created_at` index with a read-only sqlite_master query. No OTP data inserted.
- Existing `WHATSAPP_DELIVERY_ENABLED=false` remains. No Supabase Hook or Cloudflare Worker deployed, no Meta messages sent; Production untouched.
- Next gates: remote D1 idempotency smoke test, Wrangler dry-run and CI checks, signed-hook secret creation and retention policy, current-phone-identity compatibility before activation.


## 2026-10-28 — WhatsApp OTP replay-security progress (code only)

- On Draft PR #114, isolated Worker now requires a signed Supabase HTTP Hook, a preview-only allowed-recipient list and a D1 `IDEMPOTENCY_DB` with atomic unique event-hash reservation; it records `reserved`/`accepted`/`failed` before/after a single Meta attempt. Duplicate webhook IDs never resend OTP; if storage is absent or unavailable, the request fails closed.
- D1 migration `edge/whatsapp-otp-worker/migrations/0001_hook_events.sql` committed. **No remote D1 database created or bound, no hook secret set, no Preview Worker deployed.** `WHATSAPP_DELIVERY_ENABLED=false` remains.
- Dedicated GitHub workflow `WhatsApp OTP Transport CI` completed **successfully** on PR run #2 (`40684963776`), covering typecheck and mocked replay/security tests. This is not a real D1/concurrency or live Meta integration test. General project CI still pending at that checkpoint.
- Release blockers remain: Acceptance D1 provisioning and migration, verified live D1 tests, account identity compatibility for installer/showroom phone-password aliases, Supabase CAPTCHA/rate limits, controlled end-to-end Acceptance only, separate approval for deployment/activation.


## 2026-10-28 — WhatsApp OTP preview-only groundwork (NOT HOSTED)

- Branch `feat/whatsapp-otp-transport-20261028` created from protected `main` at `f823d88cc80e14daebc0fe50949724ee0120bd70`, separate from the live production services.
- Proposed isolated Worker under `edge/whatsapp-otp-worker/`: signed Supabase HTTP Hook verification, Egyptian E.164 validation, Meta Arabic Copy Code sender, delivery OFF by default (`WHATSAPP_DELIVERY_ENABLED=false`), sanitized failures. Owner-supplied Meta Phone Number ID configured as non-secret preview variable; owner-created Meta System User token remains only in Cloudflare Secrets Store and is referenced by a not-yet-deployed binding. No credentials committed.
- Local prototype typecheck and seven mock tests passed; repo-wide CI on branch not yet verified.
- **Blockers:** synthetic email-alias Phone + Password login is not Supabase Phone Auth; no identity migration approved. Durable webhook replay/idempotency guard not yet implemented.
- Hosted Acceptance `nxossqhdfltcqdwvbewi`, hosted Production `kkpkgjrweysgvhvkhzun`, and all Cloudflare Workers: **no write/deploy/secret/hook changes made by this work**.
- Meta Arabic `aladdin_otp` was manually tested by owner prior to this branch. English approval and Meta System User token pending.

## Backups and IDs-only R2 keys (code only, not active hosted) — 2026-10-29
- Branch `claude/project-thread-yjnwej`. Production still has no automated backup: the last one is the manual 2026-10-25 "Phase A" in `aladdin-production-db-backups/phase-a/`. Supabase Free has no daily backups, and database dumps never hold Storage bytes.
- `ops/backups/` is the tested source of the private repo `aladdin-backups` (not created yet). Activation order: read-only preparation (age keys, current bucket settings, `phase-a/` listing); after the Acceptance GO, the bucket lock and lifecycle, two R2 tokens, the repo and its environments, then `ACCEPTANCE_BACKUP_SCHEDULE=daily` for a 7-night trial; then a separate Production GO (`PRODUCTION_BACKUP_ENABLED=true`). `aladdin-production-db-backups` (WEUR, Standard, created 2026-10-15) has none of this kit's lock or lifecycle rules; its current rules were not readable from the session (owner step A2).
- 2026-10-31: backup buckets are per project (`aladdin-production-db-backups`, `aladdin-acceptance-backups-weur`, the latter not created yet); the aladdin-backups repo holds only the inactive build. Guaranteed full-restore window for R2 media is 59 days (see `ops/backups/README.md`). Nothing hosted changed.
- 2026-11-01 **Acceptance manual backup and restore: PASS** (daily backup run 41297677151, restore test run 41299245228 on snapshot `aladdin-acceptance-20261101T102928Z` with CLI 2.119.0, freshness run 41299846162; 7/7 R2 originals). Schedules off, Production disabled, PR #118 draft. See `ops/backups/README.md`.
- 2026-11-01: the R2 media backup excludes provably retired originals (`ops/backups/r2-eligibility.sql`, ADR-0027 amendment); nothing hosted changed.
- Migration `20261103090001_media_id_storage_keys.sql` (ids-only `u/`/`o/` keys for new R2 uploads, [ADR-0027](../decisions/ADR-0027-r2-id-keys-and-backups.md)) is applied nowhere hosted. Production media stays on Supabase Storage (`R2_STORAGE_ENABLED=false`), so it changes nothing there until R2 is switched on.

## Live site on Cloudflare Workers — 2026-10-27
- `aladdindecore.com`, `www` and `next` are served by Worker `aladdin-frontend-production` (Custom Domains, attached by the owner 17:23–17:40Z). It binds `aladdin-backend-production` and uses the live Supabase project `kkpkgjrweysgvhvkhzun` (193 migrations). R2 and Redis are off in production.
- DNS: Cloudflare zone `c90ddcdec7bacd2485e1e5bcbac8afce` (nameservers johnathan/mona.ns.cloudflare.com, registrar GoDaddy). Zoho MX/SPF/DKIM unchanged; wildcard `*` still CNAME to Vercel, DNS only. No DMARC.
- Preview Worker `aladdin-frontend-preview` (Acceptance) is behind Cloudflare Access for the team.
- 2026-10-28: owner chose to retire Vercel at once ([ADR-0024](../decisions/ADR-0024-vercel-retired.md)); there is no Vercel rollback anymore. Repo files removed on this branch; the owner removes the Vercel project, the Vercel GitHub app and the `*` CNAME in the dashboards.

## Owner Sales delegation fix (draft, not applied anywhere hosted) — 2026-10-26
- Migration `20261026090001_owner_sales_delegation_capabilities.sql` (branch `claude/owner-sales-delegation`): owners of showroom_dealer / supplier / manufacturer / importer organizations also receive `sales.read`, `sales.write`, `sales.assign`, `sales.manage`, so the Sales Rep / Sales Manager presets can be delegated through the unchanged `membership_set_capabilities`. Includes the DB-owner-only, audited, idempotent `app.owner_sales_delegation_backfill()`.
- Not applied to Acceptance or Production. Acceptance scope (read-only, 2026-10-26): 1 eligible owner without the keys. Production scope not inspected.

## Cloudflare Production config (Phase D, draft PR) — 2026-10-26
- `main` = `61c9fd3` (#105, #106 merged). Live site: Vercel, the `5720d0c` build (owner promotion, 08:34Z); Vercel auto-assign is off.
- Branch `claude/cloudflare-production-config`: code and docs only. The frontend `production` env now binds `BACKEND` → `aladdin-backend-production`, pins `TURNSTILE_ALLOWED_HOSTNAMES` to `aladdindecore.com,www.aladdindecore.com`, sets R2/Redis to `"false"` explicitly and declares its three required secrets. New manual workflow `cloudflare-production.yml` (stages `check` / `backend` / `frontend`, `main` only, environment `cloudflare-production`, upload gated by `CLOUDFLARE_PRODUCTION_ENABLED`) and guard `frontend/scripts/check-cloudflare-production.mjs` (refuses acceptance values).
- **Not done:** no production Worker exists, no secret set, no GitHub environment created, no DNS or zone change. Cloudflare has no zone for `aladdindecore.com`; DNS still on Vercel nameservers.

## Sign-in CAPTCHA verification (ADR-0023, draft follow-up to #105) — 2026-10-26
- Code, tests and docs only, on `claude/auth-turnstile-verification` (stacked on #105). Nothing merged or deployed.
- Hosted Supabase Auth CAPTCHA protection: **ON for Acceptance and Production since 2026-10-28** (owner). Token-less and fake-token password grants answer `captcha_failed`; the owner's browser smoke test passed.
- Local `config.toml`: `[auth.captcha]` off by default; CI's Auth CAPTCHA E2E turns it on with test secrets.

## Rebuilt Installer + Next 16.4.3 branch — 2026-10-24

- Branch `claude/project-thread-724t0d` = PR #101 + `main` (#96) + Installer work + Next 16.4.3; supersedes PR #102 (`chore/next-16`), which must not be merged or pushed to any database. 191 migrations; Installer migrations are `20261024090002..11`.
- Acceptance has `20261024090001` applied (2026-10-24, 181 migrations) and is **GO**: the hosted fingerprint matches `scripts/hosted-db/local-noseed-fingerprint.txt` in 14 of 15 categories, and the only difference is the expected `roles` (Acceptance-only `media_edge_worker` LOGIN role, no password). Security advisors show nothing new (6 anon SECURITY DEFINER = the reviewed public RPC allowlist; 9 mutable search_path helpers also exist on Production). Production has 165 migrations, latest `20261020090001` (PR #96 applied).
- 2026-10-24 (later): Acceptance now has the Installer migrations `20261024090002..11` (owner approved; the owner ran the md5-guarded script in the SQL Editor because the MCP approval prompt cannot be shown in the project app). 191 migrations; every recorded statement's md5 equals the repository file. Fingerprint: 14 of 15 categories equal the local no-seed replay at `20261024090011`; `roles` differs as before (`media_edge_worker`). Advisors: no new lint type; the additions are the five private `app` tables (RLS on, no policy, by design) and the contracted cover/portfolio RPCs (3 anon public-profile reads, 14 authenticated).
- 2026-10-25 12:13Z **Phase A done:** fresh read-only Production backup + rehearsal PASS (restore exact, 26 migrations apply, only the 9 known CRLF function bodies differ), encrypted backup recovery-checked and copied to R2 `aladdin-production-db-backups/phase-a/`. Production still 165 migrations; Phase B (apply) awaits the owner's GO.
- 2026-10-25 12:59Z **Phase B done:** owner pushed the 26 migrations (`20261021090001…015`, `20261024090001…011`) to Production `kkpkgjrweysgvhvkhzun` from `2ce6e10`; Production now 191 migrations, latest `20261024090011`. `production-post-migration-check.sh`: PASS (only the 9 known CRLF bodies differ). Advisors: all new findings belong to objects from the 26 migrations; no 5xx in logs. Production app code unchanged (Vercel `main` @ `a9723a0`); no main merge, deploy or DNS change. Owner smoke test with a real account pending; Phase C needs its own GO.
- 2026-10-25 (run 5, commit `6f62eeb`): the Production rehearsal **PASSED** on the owner's PC with `--resume-backup ~/aladdin-production-rehearsal-20261025-114703` (Production not contacted, backup checksums unchanged). Restore exact in all 15 fingerprint categories; 26 migrations applied (exit 0); schema equals the 191 baseline apart from CRLF line endings already in 9 Production function bodies. Production itself is still 165 migrations; applying the 26 needs the owner's GO.
- 2026-10-25: the Production rehearsal (`scripts/hosted-db/production-rehearsal.sh`) now runs the throwaway stack on Production's own Auth/Storage/Postgres versions (from `supabase link`) and refuses to restore unless every Auth/Storage table and column matches Production. Local test: PASS (faithful restore). The owner's Windows rerun is pending; Production is still 165 migrations, 26 pending.
- FastAPI preview is live: Worker `aladdin-backend-preview` (Cloudflare Containers, Acceptance only). The frontend preview, deployed from this branch (which now includes #98), binds it as `BACKEND`; `/api/backend/health` returns `{"status":"ok","env":"staging"}`. No authenticated backend route exists yet, so sign-in refusal through the backend is untested.

## FastAPI on Cloudflare Containers (draft PR, ADR-0022) — 2026-10-22

- Branch `claude/project-thread-ea9qxg`, stacked on the frontend Workers branch `claude/cloudflare-workers-2ibvgs` (#97), which now contains the #100 database baseline (180 migrations). #98 adds no migrations. New Worker `edge/backend-worker` (`aladdin-backend`, environments `preview`/`production`) runs `backend/Dockerfile` in a Cloudflare Container; the frontend Worker prefers a `BACKEND` service binding over `BACKEND_ORIGIN`. **Nothing is deployed**; the frontend `wrangler.jsonc` does not bind `BACKEND` yet, so behaviour is unchanged; Vercel still serves FastAPI.
- 2026-10-24: owner chose to hold the preview until the frontend preview's HTTPS works (Option B). Gates and the two separate approvals (Workers Paid, then the Acceptance-only preview): [fastapi-preview-prerequisites.md](fastapi-preview-prerequisites.md). pyjwt upgraded to 2.15.1 (audit). Costs and measurements in ADR-0022.

## Consolidated database baseline (draft PR) — 2026-10-22

- Branch `claude/project-thread-lz98jd` (from the Workers branch, PR #97 head): 180 migrations = main's `20261020090001_registration_data_sync` (byte-identical) plus the PR stack, with the 15 PR-only migrations renamed to `20261021090001`..`15` so they run after main's. Mapping, verification and the Production plan: [database-baseline-2026-10-22.md](database-baseline-2026-10-22.md).
- Hosted: unchanged. Acceptance `nxossqhdfltcqdwvbewi` has 105 migrations (drifted, rebuild pending approval); Production `kkpkgjrweysgvhvkhzun` must be rehearsed with `scripts/hosted-db/production-rehearsal.sh` before any push.
- Backups must use `scripts/hosted-db/` (`db dump` alone loses storage policies, the auth trigger and exact grants).

- 2026-10-24: acceptance was rebuilt to the 180 baseline by the owner; its ACL fingerprint failed because of hosted default privileges. Fix migration `20261024090001_revoke_platform_default_privileges` (181 files) is tested locally, not yet applied to acceptance. Acceptance is **NO-GO** until it is applied and the fingerprint matches. A `media_edge_worker` LOGIN role exists on acceptance only, with no password.
## Cloudflare migration, PR #97 — 2026-10-22 (later)

- Branch `claude/cloudflare-workers-2ibvgs`: Next.js 16.4.2; R2/DNS/cutover, cost, security, Redis and video audits merged in. Status report and GO/NO-GO: [cloudflare-migration-status-2026-10-22.md](cloudflare-migration-status-2026-10-22.md). **Production NO-GO.**
- 2026-10-24: preview Worker `aladdin-frontend-preview` is reachable and serves pages (smoke run 40077176318). Runtime secrets (Supabase acceptance, R2, Upstash REST, Turnstile) are not set yet. GitHub Actions is the only preview deploy path; the dashboard Workers Builds connection is to be disconnected by the owner. #97 contains #100's 180-migration baseline. Vercel still serves everything; DNS unchanged.

## Cloudflare R2, credentials, DNS and 15-stage cutover (read-only audit) — 2026-10-22

- Branch `claude/cf-r2-cutover-2ibvgs` (local, from PR #97 `claude/cloudflare-workers-2ibvgs`), docs only. Nothing hosted was changed.
- Cloudflare account, read 2026-10-22:
  - **Worker:** one, `aladdin-frontend-preview`, deployed on `bstalent9.workers.dev`.
  - **R2 buckets:** `aladdin-r2-acceptance-20261011-private`, `aladdin-r2-acceptance-20261011-public` and `aladdin-production-db-backups`. All are WEUR, Standard class. Their CORS, lifecycle and public-access settings are not readable through the MCP tools.
  - **Not present:** Hyperdrive, the media Worker, and a production media bucket.
- DNS for `aladdindecore.com` is still on Vercel: 11 records, Zoho MX, SPF and DKIM, **no DMARC**, wildcard to Vercel. Export: [dns-records-aladdindecore-2026-10-22.md](dns-records-aladdindecore-2026-10-22.md).
- New docs:
  - [R2 audit and prepared rules](r2/README.md), not applied;
  - [credentials checklist](cloudflare-credentials-checklist.md);
  - [cutover plan](cloudflare-frontend-cutover-plan.md), now 15 stages.

## Installer profile completion and release scope — 2026-10-24

- **State.** Branch `integration/approved-features-20261019` = `9cc8eb87` + one local checkpoint commit (not pushed). Base `origin/main` `a9723a01`. The branch carries PRs #88, #89, #91, #92 and #94 plus the Cloudflare Workers commits up to `68110d26` (PR #97 has since moved to `548bfc98`). Configured upstream is PR #91's branch; do not push to it.
- **Database.** New local-only migration `20261024090000_installer_profile_completion` (191 migration files on this branch against 165 on `main`). It reads `public.portfolio_projects`, which only exists via `20261021090009`, so it cannot be applied to a database without the earlier stack migrations. Hosted staging was last audited at 164 migrations (max `20261017134139`).
- **Smallest viable release scope.** Not today's checkpoint alone, and not the whole integration branch. The installer feature imports code and tables from the stacked PRs #88, #89, #91, #92 and #94 (`secondary-phone`, `server/storage/*`, `lib/storage/browser-upload`, `server/cache/*`, `server/video/*`; migrations `secondary_phone_reservations`, `rc2_verified_media_storage`, `historical_media_purge`, `media_videos`). A simulated cherry-pick of `9cc8eb87` onto PR #94's tip has no conflicts and needs none of the 15 Cloudflare/hydration commits between them. So: merge #89 → #91 → #92 → #94 (with #88's content already merged into them), then the installer commit and the checkpoint. PRs #97 and #98 (Cloudflare Workers, FastAPI on Containers) are not required.
- **Port hazards (checked 2026-10-24, nothing attempted).** `origin/main` is not an ancestor of PR #94's tip: `main` has three commits the stack lacks (PR #96: `772f1c6b`, `5e511736`, `a9723a01`). Merging the stack into `main` conflicts in four files (`admin/users/[id]/page.tsx`, `showroom-shell/settings/settings.tsx`, `server/queries/profile-identity.ts` — `main` signs avatars from the Supabase bucket, the stack uses `readableMediaUrl` — and `AGENT_WORK_LOG.md`). Migration `20261020090001_registration_data_sync` exists on both with different contents: `main`'s patches the pre-#88 text of the admin functions unconditionally, the integration copy (added by `9cc8eb87`) patches only where that text is still present. One of them must win, which edits a migration already merged on `main` (owner decision; hosted databases have not applied it). The checkpoint itself applies on the stack plus the installer commit with three trivial conflicts (both docs files and the ESLint ignore line).
- **Flags to keep off:** `R2_STORAGE_ENABLED`, `R2_PRODUCTION_WRITES_APPROVED`, `MEDIA_EDGE_DELIVERY_ENABLED`, `VIDEO_ENABLED`, `REDIS_CACHE_ENABLED` (all default false).
- **Verification baseline:** typecheck, lint, Vitest (4,297), pgTAP on a clean DB (6,284 tests, 140 files), migration policy and permission gate pass; Playwright installer completion spec passes on desktop and mobile. See [AGENT_WORK_LOG.md](AGENT_WORK_LOG.md).
- **Local environment.** The dev server on :3210 is a long-lived `next dev` using about 6.7 GB; never run the Playwright suite against `frontend/.env.local`'s database (its global setup truncates sales tables and rewrites memberships in the container named by `E2E_DB_CONTAINER`, default `supabase_db_aladdin`).

## Cloudflare Workers frontend (draft PR, ADR-0021) — 2026-10-20

- Branch `claude/cloudflare-workers-2ibvgs` (stacked on the video branch): the frontend also builds for Cloudflare Workers with OpenNext (`pnpm cf:build`), runs in workerd locally, and CI builds both. **Nothing is deployed to Cloudflare**; Vercel still serves `aladdindecore.com` and FastAPI; DNS is still on Vercel nameservers.
- Pending owner approval: workers.dev preview on the isolated acceptance project, Workers Paid ($5/month), DNS move, traffic switch ([cutover plan](cloudflare-frontend-cutover-plan.md)).

## Redis, video and palette (draft PRs #92, video PR, #93) — 2026-10-19

- **Stack:** #88 → #89 → #91 → #92 (Redis) → video branch `claude/video-r2-2ibvgs`. Palette #93 is independent, based on `main`. Nothing merged or deployed.
- **New migration (local only):** `20261021090015_media_videos` (renamed from 20261019150000 so it sorts after the revocation migration 20261021090014; permission contract `supabase/permissions/20261021090015.json`).
- **Flags (all off):** `REDIS_CACHE_ENABLED=false`, `VIDEO_ENABLED=false`, Worker `VIDEO_ROUTES="off"`; R2 and edge flags unchanged.
- **Decisions:** [ADR-0019](../decisions/ADR-0019-redis-cache-and-rate-limits.md), [ADR-0020](../decisions/ADR-0020-video-r2-hls.md) — both Proposed. FastAPI next phase: [plan](../architecture/fastapi-next-phase.md), not started.
- **Hosted dependencies pending approval:** managed Redis, transcode host, R2 CORS and lifecycle rules, Worker video routes, the migration.

## Media/backend continuation (stacked on PR #89) — 2026-10-19

- **Branch** `claude/media-backend-continuation-2ibvgs`, stacked on PR #89 (`claude/r2-rc2-integration-vdrldz`) with PR #88's latest commits merged in. Not merged anywhere; no hosted change.
- **New migrations (local only):** `20261021090011_historical_media_purge`, `20261021090012_rls_platform_check_initplan`, `20261021090013_data_api_session_revocation` (177 migration files on this branch, counting #88 and #89). Staging (`kkpkgjrweysgvhvkhzun`) still has 164, max `20261017134139`; its `pgrst.db_pre_request` hook is active (`pgrst_hooks.pre_request`).
- **Revocation and backend config (2026-10-19, same branch):** migration `20261021090014_storage_realtime_session_revocation` (178 files) adds restrictive session-live policies to `storage.objects`, `leads` and `follow_up_tasks`. The backend derives its environment from `VERCEL_ENV`: once this branch deploys, Production `/api/backend/health` answers **503 `misconfigured`** until `SUPABASE_URL` and `SUPABASE_ANON_KEY` are set for the backend (names: [ADR-0024](../decisions/ADR-0024-vercel-retired.md)); the web app is unaffected.
- **Flags unchanged:** `R2_STORAGE_ENABLED=false`, `R2_PRODUCTION_WRITES_APPROVED=false`, `MEDIA_EDGE_DELIVERY_ENABLED=false`.
- **Infrastructure facts (audited 2026-10-19):** one Vercel project `aladdin-staging` (Hobby) serves `aladdindecore.com`; DNS on Vercel nameservers; functions ran in `iad1` (this branch sets `cdg1`). FastAPI live at `/api/backend/health` only, `APP_ENV` unset. Cloudflare account has R2 buckets (`aladdin-production-db-backups`, `aladdin-r2-acceptance-20261011-private/-public`), no Workers, no Hyperdrive. Supabase staging Storage: avatars 144 objects / 8.4 MB, portfolio 163 / 259.6 MB (to be purged), certificates 4 / 7.9 MB (kept).
- Decision: [ADR-0018 Revision 2](../decisions/ADR-0018-r2-edge-media-delivery.md#revision-2--2026-10-19-full-media-architecture).

## R2 media storage and edge delivery (PR #89) — 2026-10-18

- **Branch and PR.** The R2 work is on draft **PR #89** (`claude/r2-rc2-integration-vdrldz`, head `26edd40`), which is open and **not merged**. It includes PR #88. The local snapshot branch `local/r2-rc2-snapshot` has the same head, 29 commits ahead of the local `origin/main` ref (`9d9a1b6`). On `main`, media is still served from Supabase Storage.
- **Decision.** [ADR-0018](../decisions/ADR-0018-r2-edge-media-delivery.md) is **Proposed** and needs owner approval. It refines [ADR-0017](../decisions/ADR-0017-rc2-private-media-integration.md).
- **Flags (code defaults).** `MEDIA_EDGE_DELIVERY_ENABLED=false`, so edge delivery is off and every image URL goes to the app proxy (`/api/media/<ns>`, `/p/media/<itemId>`). `R2_STORAGE_ENABLED=false` and `R2_PRODUCTION_WRITES_APPROVED=false`. `MEDIA_EDGE_PUBLIC_ENABLED` defaults to `true`; it only has an effect once edge delivery is on.
- **In the code on PR #89:**
  - the Worker `edge/media-worker/` (`/m` private with a ticket, `/c` conditional public);
  - ticket issuance in `frontend/src/server/storage/edge-ticket.ts`;
  - 320/768/1600 WebP variants and pre-upload resizing;
  - the migration tooling `scripts/media-storage.mjs` and the usage report `scripts/usage-report.mjs`;
  - local JWT verification for session reads ([auth-session-reads.md](../frontend/auth-session-reads.md));
  - migrations `20261021090005`–`20261021090008` and `20261021090009_media_edge_authorization.sql`.
  This is 173 migration files in total.
- **Hosted steps: none done.** Each needs owner approval:
  - the Worker login role `media_edge_worker` (member of `media_edge`);
  - Hyperdrive with query caching disabled;
  - the private R2 bucket and its `pending/` lifecycle rule;
  - the Cloudflare zone and media hostname (decision D4);
  - Workers Paid (D5);
  - the `TICKET_KEYS` Worker secret;
  - the Vercel env vars `MEDIA_EDGE_ORIGIN`, `MEDIA_EDGE_TICKET_KID`, `MEDIA_EDGE_TICKET_SECRET`, `MEDIA_EDGE_DELIVERY_ENABLED` and `R2_*`.
  Steps: [`edge/media-worker/README.md`](../../edge/media-worker/README.md).
- **Hosted database.** The media migrations have **not** run on any hosted project. Staging (`kkpkgjrweysgvhvkhzun`) had 164 migrations up to `20261017134139` when audited on 2026-10-18. PR #88, `20261021090003`–`20261021090004`, `20261021090005`–`20261021090008` and `20261021090009` are all pending there. No media has been copied to R2.
- **Supabase egress.** About **0.29 GB is left of the 5 GB** Free quota this cycle (4.71 GB used, owner-reported 2026-10-18). The full bulk copy needs about 0.273 GB, so only an avatar and certificate rehearsal (about 16 MB) fits before the cycle resets or the plan is upgraded to Pro. Going over the quota returns HTTP 402 on every API call. Runbook: [media-monitoring.md](media-monitoring.md).
- **Security item to check.** On the local stack, `PUBLIC` has `USAGE` on schema `net` and `EXECUTE` on some pg_net functions (`net.http_delete(...)`, `net.worker_restart()` and helpers), so `anon` can call them. The hosted projects have not been checked. Check them and revoke these grants from `PUBLIC` in a separate reviewed change, before the Worker login role is created.
- **Validation.** Not re-run in the 2026-10-18 docs session. To check: `pnpm --filter @aladdin/media-worker test` and `typecheck` for the Worker. pgTAP `99_media_edge_authorization_test.sql` tests that the next request is denied after delete, unpublish, delisting, suspension, ban and sign-out.

## Showroom V2 and Admin follow-ups (PR #88) — 2026-10-18

- Same branch and PR as business verification below. Adds: Admin Users "User Type" column/filter (`admin_users_directory`, migration `20261021090003`); Admin Staff search/empty copy; Offers and My Offers re-enabled; unverified secondary phone reservations with password receipts and a Support cooldown override (`20261021090004`, `/admin/phone-cooldowns`, permission `phones.cooldown_override`, Super Admin only by default).
- None of `20261021090001`, `20261021090002`, `20261021090003`, `20261021090004` is applied to any hosted project. Owner approval required.
- R2 RC2 worktree (device, uncommitted) was snapshotted and merged onto main + this PR in a separate local branch (not pushed). R2 migrations renamed to `20261021090005`–`20261021090008` so they sort after main's newest; exact permission contracts added for every intervening migration.
- Validation: real local Supabase stack (supabase/postgres 17): pgTAP 123 files / 5,447 checks pass, exact permission gate passes, concurrency scripts pass. Browser E2E not yet run.

## Business verification (Verified badge) — 2026-10-17

- Branch `claude/showroom-v2-admin-verification-vdrldz` (draft PR) from `main` @ `9d9a1b6`. Adds `/showroom/verification`, `/admin/business-verification` and `/admin/business-verification/[id]`, and the document stream `/business-verification/file/<org>/<file>`.
- Migrations `20261021090001` and `20261021090002` are NOT applied to any hosted project. They must be applied in that order, after any migration already on the target, and only with the owner's approval. New private bucket `business-verification-documents`, new permission `verification.approve`.
- `organizations.is_verified` still means "approved/active" for every gate; `organizations.business_verified_at` drives the Verified badge. No backfill: existing organizations show no badge until a business verification is approved (Decision B). `verification.approve` does not approve applications.
- Validation: typecheck, lint, Vitest, build and pgTAP (local shim) passed; browser journeys not run here.
## 2026-10-17 — Approved local RC2 R2 integration

The owner authorized a dedicated integration branch based on exact RC2 main8bde19c4 and163 migrations. Original R2 worktree is preserved. Scope includes forward-only schema/permission reconciliation, actual-byte receipts, mixed providers and private application delivery for existing personal media plus RC2 product images and organization logos; preserve every current tenant/audience/org.manage/ordering rule. No hosted resource, cleanup, deployment, push or merge is authorized. Both R2 flagsfalse. Architecture: [ADR-0017](../decisions/ADR-0017-rc2-private-media-integration.md). Integration in progress; acceptance results must be recorded before completion.

## Terms of Service published — 2026-10-18

- `/legal/terms` now publishes the real Terms of Service (EN/AR, public, contact `info@aladdindecore.com`), replacing the placeholder; the `LegalPending` component is removed. All three legal pages are live content. [Details](../frontend/legal-pages.md).
- Validation: typecheck clean, lint 0 errors, Vitest 3,795 passed, production build passed.

## Showroom/Installer entry pages: Google, Facebook, email — 2026-10-17

- Branch `claude/auth-oauth-email-g90ajg` (draft PR) from `main` @ `282210b`. Adds Google/Facebook OAuth (`/auth/callback`), email + password sign-in and email + OTP sign-up to `/showroom/*` and `/installer/*` sign-in/up; phone + password unchanged and still the default tab. [Details](../frontend/entry-auth-methods.md).
- Migration `20261017134139_account_entry_allowed.sql` applied to hosted Supabase `aladdin-staging` (version `20261017134139`); anon has no execute grant. The owner configured the Google and Facebook providers in Supabase.
- `/legal/privacy` now publishes the real Privacy Policy and new `/legal/data-deletion` publishes the Data Deletion Instructions (EN/AR, public, contact `info@aladdindecore.com`) for Meta app review. [Details](../frontend/legal-pages.md).
- Validation: typecheck clean, lint 0 errors, Vitest 3,793 passed, production build passed. pgTAP and E2E not run (no Docker here).

## Admin Core dashboard promoted onto the Admin routes — 2026-10-17

- Branch `claude/integrate-admin-dashboard-h17a9d` from `main` @ `8bde19c` (PR #85 merged): merges `feature/admin-core-user-org-operations-redacted` (head `f2b2382`) and moves the dashboard from `/admin/preview/*` onto `/admin`, `/admin/users`, `/admin/organizations`, `/admin/review`, `/admin/points`, `/admin/staff`, `/admin/analytics`, `/admin/audit`, `/admin/settings`. `/admin/preview/*` 308-redirects to the same path without `/preview`.
- `/admin/verifications` (the classic page) stays and stays in the rail: verification, referral and organization approvals are still decided there (Review Center Approve/Reject remain Preview dialogs). The per-area banner still says which areas are live, live-read or Preview.
- No migration or schema change: main already carries the ten Admin migrations byte-identical (PR #74); `supabase/` and `database.types.ts` equal `main`.
- Validation: typecheck clean, lint 0 errors, Vitest 284 files / 3,749 passed, production build passed. E2E and hosted smoke not run in this session.

## Isolated showroom full-stack continuation — 2026-10-06

- Worktree `D:/projects/aladdin-wt-showroom-fullstack-v2`, branch `feature/showroom-fullstack-v2`, base `origin/main` at `a33aa018f0d2d308f9b14d235c4e4ad97b5ef1de`.
- Phase 0 audit only; application code, routes, migrations and production behavior unchanged. [Audit and continuation plan](../frontend/showroom-fullstack-v2.md).
- Git main includes installer production foundation PR 71 and workspace-switch correction PR 72. The older PR 70 status below is historical, not the current local Git state; remote deployment was not checked.
- Existing dirty showroom preview remains untouched in its original worktree. No showroom files ported yet. Next: Phase 1 authenticated isolated shell and workspace adapter, then phases 2–10.
- Port 3023 unavailable during discovery. Docker has multiple other active project stacks; none reset/stopped. Isolated DB runtime still to be configured. No push, PR, deployment or hosted DB action.

## Current continuation — 2026-10-05: installer UI final polish on PR #70

- Installer UI final polish is on **PR #70** (`feature/installer-ui-final-polish` → `main`), PR head `b696ac38f095769456f6afefe2bca9f087d7c908`. It is open and not yet merged.
- Scope remains **preview/UI-only**: the approved four-colour installer theme (`frontend/src/styles/installer-theme.css`, scoped to `.installer-surface`, with a `flat` variant that Settings selects via `data-installer-theme="flat"`), the responsive/mobile pass across the installer previews, the Settings preview, and the rounded installer phone/country selector. No auth, Supabase, backend or unrelated-persona changes.
- **Production `/home/*` routes have NOT been promoted yet.** Nothing in this PR touches them.
- Checks on the PR: CI passed, `supabase-rls` passed, the Vercel preview is Ready.
- Validation recorded before the PR: full frontend tests passed (161 files / 1877 tests); targeted installer tests passed (17 files / 89 tests); typecheck clean; lint 0 errors (one pre-existing `sidebar-shell.tsx` hook warning).
- **Next phase after merge:** promote the approved installer previews to the production routes using real production data and actions instead of preview fixtures.

## Local preview continuation — 2026-10-05: installer settings

In `C:/Users/scorp/.codex/worktrees/installer-experience-pr-clean/aladdin` on `feature/installer-experience-pr-clean`, `/preview/installer-settings` is available for review. It contains local-only personal details, security demonstrations, notification switches and inert account actions. Its explicitly approved four-color theme is scoped to the new route; production settings/auth and Supabase remain untouched. The old installer source worktree and main checkout were not edited. No push, deploy or PR authorized. See the newest work-log entry for validation.

## Current continuation — 2026-09-28 (latest): post-rollout auth cleanup

- Canonical password auth (PR #66) is **merged and smoke-tested on Production**: General = Email + Password (`/auth/sign-up`, `/auth/sign-in`, `/auth/forgot-password/*`, `/auth/finish-registration`); Installer = Phone + Password (`/installer/sign-up`, `/installer/sign-in`).
- Branch `chore/post-auth-rollout-cleanup` from `main` @ `233b738`: stale "preview"/passwordless comments and docs cleaned; `.env.example` now says `SUPABASE_SERVICE_ROLE_KEY`, `AUTH_PASSWORD_PREVIEW_GRANT_SECRET` and `TURNSTILE_SECRET_KEY` are **required** in staging/production; settings copy for email accounts no longer claims "Aladdin has no passwords". No behavior, schema, RLS, auth-provider or hosted change; no migration.
- Route audit + legacy-code classification (still required / compatibility / dead): [auth-password-preview.md §Post-rollout audit](../frontend/auth-password-preview.md#post-rollout-audit-2026-09-28). Legacy redirects `/preview/auth-password/*` and `/temporary/craftsman/*` stay ≥ 90 days.
- Local branch `feature/auth-password-preview` in the main checkout is **not** merged (32 unique commits + uncommitted work) — do not delete it.

## Current continuation — 2026-09-28 (latest): PR #66 carries main + the installer link

- Branch `feature/canonical-password-auth` (PR #66) now contains `main` @ `52bee52` (PR #67). Canonical `/auth/sign-in` (Email + Password) keeps the secondary installer link to `/installer/sign-in`, forwarding only an unchanged-valid `next`. Installer phone auth unchanged. Not merged; nothing deployed.
- Known before merge: the `auth-password-preview` refresh E2E omits the required Full Name on re-submit (test bug from `ef2a69f`); the product/hosted items in the PR description still apply.

---

## Current continuation — 2026-09-28: approved installer previews isolated for promotion

- Branch `feature/installer-experience-promotion`, cleanly based on `origin/main` `52bee525d1e705a9272308e127dc61048475c3a0`. The original `feature/auth-password-preview` worktree and its unrelated dirty auth/Supabase files remain untouched.
- Preserved preview routes: `/preview/installer-dashboard`, `/preview/installer-job-opportunities`, `/preview/installer-my-work`, `/preview/installer-network`, `/preview/installer-reviews`, and `/preview/installer-account`, with their shared installer shell, fixtures, assets, provenance and tests.
- Latest-main reconciliation is limited to the installer preview: the approved topbar presentation and the newer auth test hooks both remain. No production installer route was added or modified; preview routes and mock fixtures were not deleted.
- Validation: frontend typecheck ✓ · lint 0 errors (one pre-existing `sidebar-shell.tsx` hook warning) · installer tests 22/22 ✓ · production build ✓. Browser QA on all six routes: Arabic RTL, sidebar and topbar/search present, no broken images, no error overlay, and 0 console errors.

## Current continuation — 2026-09-28: mask_email kept; phone accounts out of the email migration flow

- Branch `claude/vigilant-cori-471vck`. Decision: keep `app.mask_email` (migration `20260927090001`, SQL unchanged — comment wording only) **and** `userFacingEmail()` as defense in depth. The password preview's `/migrate` and `/change-password` pages and actions now turn phone-alias accounts away on the server (`/home/settings`, or `/onboarding` without app access) before the alias is read into any response.
- Settings sign-in copy now matches the account (`/home/settings`, `/b2b/settings`): phone + password text for phone accounts, the one-time-code text for email accounts. *(Superseded by the canonical password-auth rollout on 2026-09-28 — email accounts now read the email + password text.)*
- Rule recorded: raw authentication identifiers are internal; `user.email` is not a user-facing contact identity (ARCHITECTURE_GUIDE 2026-09-28, `frontend/AGENTS.md`).
- Hosted not inspected (no credentials/linked project in this environment); `20260927090001` exists only on this unmerged branch; nothing applied remotely; no PR; nothing deployed.
- Validation: typecheck ✓ · lint 0 errors · unit 1788/1788 · pgTAP `64` 13/13 · Playwright installer-phone-auth 24/24, account-registration 13 + 1 skipped (by design), password-preview migration 4/4; the 26 Turnstile-blocked preview tests fail identically on `origin/main` (sandbox).

## Current continuation — 2026-09-27 (latest): installer phone + password routes permanent

- Branch `claude/vigilant-cori-471vck`. Permanent routes `/installer/sign-up`, `/installer/sign-in`; `/temporary/craftsman/*` 308-redirect there. Shared `/auth/*` unchanged except a secondary installer link on `/auth/sign-in`; `signOut` returns phone accounts to `/installer/sign-in`. See [installer phone auth](../frontend/installer-phone-auth.md).
- No schema/migration change in this step. Hosted Supabase untouched; nothing deployed; no PR.
- Open (separate decisions): `app.mask_email` migration vs app-level filter; hidden `pilot` consent receipt; Terms/Privacy content; phone OTP password recovery; hosted migrations + Vercel secrets.

## Current continuation — 2026-09-27 (later): craftsman auth UI approved

- Branch `claude/vigilant-cori-471vck`. Temporary craftsman sign-up/sign-in **visual implementation approved** by the product owner; no further visual passes.
- **Pending auth item:** craftsman forgot-password stays hidden until phone OTP (SMS/WhatsApp) recovery exists — see [temporary craftsman auth](../frontend/temporary-craftsman-auth.md). Email recovery flows unchanged.
- Next step under review: route promotion/replacement plan (no change made). Hosted Supabase untouched; nothing deployed; no PR.

## Current continuation — 2026-09-27: temporary craftsman phone + password auth

- Branch `claude/vigilant-cori-471vck` on `main` @ `e6c75d3`. Not merged; no PR; nothing deployed.
- New routes: `/temporary/craftsman/sign-up`, `/temporary/craftsman/sign-in` (Arabic RTL, noindex). `/auth/*` and the email-OTP flow unchanged. See [temporary craftsman auth](../frontend/temporary-craftsman-auth.md).
- Migrations: 76 local (`20260927090001_mask_craftsman_login_alias` added — `app.mask_email` only). **Hosted `aladdin-staging` not inspected (no Supabase/Vercel credentials or network access in this session); nothing applied remotely; hosted Auth unchanged.**
- Validation: pgTAP 2452/2452 (65 files) · typecheck ✓ · lint 0 errors · unit 1759/1759 · production build ✓ · Playwright (local Supabase, Turnstile stand-in) craftsman 12/12, account-registration 14/14, registration-persona 12/12, installer-dashboard desktop ✓ / mobile ✗ (pre-existing: fails identically on `e6c75d3`).
- Open: hosted migration preflight, Vercel secrets check, approved imagery, admin-assisted password reset for these accounts.

## Current continuation — 2026-09-27: canonical password auth (`feature/canonical-password-auth`)

- Branch `feature/canonical-password-auth` from `main` @ `e6c75d3`; PR to `main` open, **not merged**, nothing deployed.
- Canonical auth is now Email + Password at `/auth/sign-up`, `/auth/sign-in`, `/auth/forgot-password/*`, `/auth/finish-registration`; `/preview/auth-password/*` are redirects (migrate/change-password remain). Sign-up collects Full Name (confirmed via `profile_set_display_name` after OTP) and the account type from a dropdown. No new migration.
- Pre-merge: Supabase Auth Redirect URL `https://aladdindecore.com/auth/forgot-password/reset`; passwordless-account messaging; project-memory guides still say passwordless (needs approved update). *(Resolved 2026-09-28: core guides updated in PR #66; remaining supporting docs marked superseded in `chore/post-auth-rollout-cleanup`.)*

## Current continuation — 2026-09-24 (later): registration persona assignment + /settings/profile

- Branch `claude/tender-bell-h0ec72`, 25 commits on `8fcb81c` (later passes: `…090012` declared-persona lock, `…090013` Coming Soon DB enforcement, final trade labels, application-scoped CAPTCHA via Cloudflare Siteverify — `TURNSTILE_SECRET_KEY` must be set in Vercel before the preview is exposed; pgTAP 2447/2447); `main` and `feature/auth-password-staging-prep` untouched. Not merged; no PR.
- Migrations: 75 local (`…090011_registration_persona_assignment`, `…090012_lock_declared_persona`, `…090013_coming_soon_account_types` added). **Hosted `aladdin-staging` untouched; nothing applied remotely; hosted Auth unchanged.**
- pgTAP 2372/2372 (61 files) from a clean `db reset`; `database.types.ts` regenerated — identical. Unit 1646/1646; typecheck ✓; lint 0 errors; production build ✓.
- Registration Tradespeople/Sales now yield a usable declared persona; business-intent accounts enter with zero organizations and edit their identity at `/settings/profile`. Locality is out of completion until a locality UX exists (column kept).
- Playwright: CAPTCHA-independent registration specs green; Turnstile-gated specs must run locally; 21 legacy-wizard-helper and 5 base-identical failures remain (see AGENT_WORK_LOG).

## Current continuation — 2026-09-24: staging-prep real-DB validation + profile-completion UI

- Branch `claude/tender-bell-h0ec72` on top of `feature/auth-password-staging-prep` @ `8fcb81c` (that branch and `main` untouched). Not merged; no PR.
- Migrations: 72 local (`…090009` audit allow-list, `…090010` profile-completion fixes added). **Hosted `aladdin-staging` still stops at `20260917090001`; nothing applied remotely.**
- pgTAP 2225/2225 (60 files) from a clean `db reset`; `database.types.ts` regenerated from the real schema.
- Frontend: typecheck ✓, lint 0 errors, unit 1621/1621, production build ✓. Playwright: registration-dependent specs cannot run in the cloud sandbox (Turnstile host blocked); 7 `account-registration`/`shared-onboarding` failures are pre-existing on `8fcb81c`.
- Open blockers: see the 2026-09-24 AGENT_WORK_LOG entry (registration E2E, Tradesperson intent-only persona, org-less identity editing, locality sign-off, hosted Confirm email).

## Current continuation — 2026-09-20: installer dashboard production promotion

- Branch `claude/aladdin-craftsman-redesign-0bb1b2`, based at `2393334` before
  this continuation. The approved installer dashboard is now the real `/home`
  surface for `installer_technician` accounts only; other personal personas are
  unchanged.
- Production data is sourced from the existing RLS-backed assignments,
  opportunities, points, reviews, network, profile, workspace, and auth seams.
  No schema change, service-role path, client-side fetch, or caller-supplied user
  id was added.
- Unsupported reference content is not fabricated: matching/distance, messages,
  training, brands, reward tiers, and person-to-person bonuses render no false
  records. Navigation, workspace switching, preferences, and sign-out are live.
- Verified: typecheck; lint (zero errors, one pre-existing hook warning); full
  unit 1,465/1,465; successful production build; targeted Playwright
  1/1 through real OTP as `hossam@example.test` against local Supabase.
- Hosted Supabase `aladdin-staging` is now at full local migration parity. The
  required pre-push snapshot is stored outside Git with restricted ACLs and
  verified checksums; all 27 hosted demo identities pass verification and the
  pre/post protected row counts are unchanged. Vercel deployment and hosted
  application smoke verification are the remaining steps.

## Current session — 2026-09-19: staging-only landing promotion

- Branch `codex/landing-staging-promotion`, base `dc2ec12`. Promoted the
  redesigned landing page to `/` on staging only: when `NEXT_PUBLIC_APP_ENV`
  equals `"staging"`, `/` renders `LandingMotion > LandingHero + LandingEcosystem`.
  Production and local `/` continue to render the existing LandingV2 page.
  `/preview/landing` remains available unchanged.
- Five supplied videos added with thumbnails (`1.jpg`–`5.jpg`) and source files
  (`1.mp4`–`5.mp4`) in `frontend/public/preview/landing/videos/`. Bilingual
  titles, descriptions, durations, and category labels in `landing-video-content.ts`.
  Working playback via `<video>` with controls; "View all videos" opens a gallery
  dialog. Arabic and English both work; desktop and mobile layouts have no
  horizontal overflow.
- CSS refinements: shared container max-width (`--landing-preview-container-max`)
  and gutter (`--landing-preview-gutter`) in globals.css for aligned section
  edges; hero artwork cropped from top via bottom-anchored positioning; ecosystem
  and footer padding/typography refinements.
- Typecheck clean; lint 0 errors (1 pre-existing sidebar hook warning);
  1468 tests passed across 124 files; 982 documentation links checked, 0 broken.
- Pre-existing dirty CSS files (globals.css, landing-ecosystem.module.css,
  landing-footer.module.css, landing-hero.module.css) preserved with their
  changes.

## Current continuation — 2026-09-19: rounded hero artwork

- Base `3202456`: clipped the visible preview artwork to rounded corners inside
  its transparent side gutters, removing the angular upper-right remnant.
- Edge screenshot inspected at 1488px; 834px has no horizontal overflow.
  Typecheck and diff whitespace checks pass. Production homepage untouched.

## Current continuation — 2026-09-19: approved preview header

- Base `9afac18`, branch `main`. Preview header now has one cream row with aligned
  logo/navigation/account actions, seven navigation entries and a mobile disclosure.
- Existing hero content/artwork retained; old upper cutouts cropped by preview CSS.
  No hero video, new statistics, production homepage changes or deployment.
- Edge: AR/EN 1488px header groups share y=64px center; 390px menu opens and closes
  after navigation, no horizontal overflow. FAQ opens and Escape closes it.
- Typecheck, lint (existing sidebar hook warning), three preview tests pass.
- Four pre-existing dirty CSS files remain excluded from this change.

## Current continuation — 2026-09-19: preview motion and mobile hero

- Branch `main`, base `2393334`. Added route-local heading reveals, staggered
  section entrances, hover feedback, and a readable mobile hero composition.
- Edge checks: Arabic/English at 1440/390px, consumer-first order, no overflow or
  page errors, five scroll card animations and zero under reduced motion.
- Typecheck and ten focused tests pass. Lint: zero errors, existing sidebar hook
  warning. Tests retain a simulated-DOM image geometry warning.
- The same four pre-existing dirty CSS files remain excluded from this commit.
  Production homepage unchanged by this work; no deployment or promotion.
- Approved video/testimonial content and final user visual approval remain pending.

## Current continuation — 2026-09-19: preview hero zoom fix

- Branch `main`, base `6da26c6`. Preview hero/body/footer share a route-local
  2560px maximum with 24px body gutters, using wide desktop space while bounding
  cqw-based growth during zoom-out. Process order is consumer-first in both locales.
- Browser geometry verified at 4096, 1440, and 390px; typecheck and five focused
  tests pass; lint retains the existing sidebar hook warning only.
- Four CSS files were already modified when this session began (global styles,
  preview ecosystem, footer, hero). They are preserved and excluded from this
  fix's commit. Production `/` has no new changes from this session. No deployment.

## Current continuation — 2026-09-17: reference composition pass

- Branch `main`, starting HEAD `cb7616a`, 340 commits before this local change.
- `/preview/landing` now mounts its existing hero plus the complete reference
  block (6 process positions / 5 role cards / 5 pending videos / 9 supplied logos /
  3 pending testimonials / compact CTA / footer). The old duplicate bands are
  unmounted. All presentation changes remain in the preview directories.
- Desktop/mobile browser inspection and CSS iteration completed; AR 1440/390 and
  EN 1440/834 checked. Typecheck and five focused tests pass; lint has only the
  existing sidebar hook warning. 981 documentation links checked, zero broken.
- `/`, shared components/styles, original artwork, business logic, and 62 database
  migrations remain unchanged. No push/deploy or promotion was performed.
- Missing approved videos and testimonials remain explicit slots. Final visual
  review and promotion are deferred to the user. See
  [Landing preview](../frontend/landing-preview.md).

## Current session override — 2026-09-17: isolated landing preview

- Branch: `main`; starting HEAD `14d8c55`, 0 commits ahead of `main` before
  this change. The preview is recorded in the next local commit; no push or
  deployment is performed in this session.
- Added `/preview/landing`, with route-local `noindex, nofollow` metadata.
  Presentation and bilingual copy live in `frontend/src/features/landing-preview/`;
  all six referenced image assets are private copies in `frontend/public/preview/landing/`.
- `/` still mounts the original `landing-v2` composition. Its route, components,
  assets, shared primitives, layout, global styles, tokens, and middleware are
  unchanged against the starting commit.
- Validation: TypeScript passes; frontend lint has no errors and one existing
  `sidebar-shell.tsx` hook-dependency warning; five focused tests pass (three
  preview tests and two existing homepage hero tests); Impeccable detector has
  zero findings. Documentation links: 979 checked, zero broken before this entry.
- Browser smoke check: `/preview/landing` returns HTTP 200 with no redirect and
  `noindex, nofollow` in AR/EN at 1440 and 390 widths. `/` returns HTTP 200 and
  renders only the production hero. This is baseline route verification, not
  final redesign or accessibility approval.
- Schema unchanged: 62 migration files. No database or hosted state touched.
- Local dev server: `http://localhost:3100` for review. Remaining work: redesign
  iteration, inherited content/interaction issues, full visual review, then
  explicit approval and a separate promotion task. See
  [Landing preview](../frontend/landing-preview.md).

### Current session continuation — 2026-09-17

- Preview now includes `LandingEcosystem` after the hero: bilingual participant
  flow, role/value cards, and a nine-logo supplied asset showcase. Unsupported
  `+50`, `+500`, and `+10,000` hero metrics were replaced with qualitative proof.
- Focused preview tests now assert no unsupported metrics and all nine logo images.
- `/` remains untouched; no APIs, auth, database, middleware, shared styles, or
  production assets changed.

<!-- CANONICAL PROJECT MEMORY — mutable current-state snapshot. Refresh at the end of every substantive session. -->

This is a **mutable snapshot** of the current live repository state — not an append-only history (that is [`AGENT_WORK_LOG.md`](./AGENT_WORK_LOG.md)). Overwrite it each session with verified values.

| | |
|---|---|
| **Version** | Runtime snapshot · 2026-09-08 (Hana Showroom Owner dashboard milestone, `feat/hana-showroom-dashboard`, Foundation ticket completion pass done, #46–#51 not started) |
| **Owner** | Foundation / Operations |
| **Last updated** | 2026-09-08 |
| **Updated by** | Claude — Phase 1C/1D closeout (PR #43 merged, single migration deployed, live Hana revalidation), the Showroom Owner dashboard milestone's Foundation increment, and its completion pass (editable bilingual org/branch identity + configurable timezone hierarchy) |
| **Current focus** | **Hana Mansour's account-acceptance effort (Phase 1A–1D) is closed: PR #43 merged to `main` @ `b555142` (parents `27b8943`/`f7ecac1`), hosted Supabase pushed to 57/57 migration parity with the branch-aware `sales_assignable_members` RPC, and a live sign-in as Hana confirmed every Phase 1A finding fixed in production. Verdict: HANA ACCEPTED (technical).** Work has now moved to the next item in the same account-review thread: the [Hana Showroom Owner dashboard milestone](https://github.com/hmohamed080/aladdin/issues/44) — a wayfinder map charted 2026-09-08 with 7 child tickets (Foundation → 5 parallel section tickets → cross-cutting validation/PR), tracked as GitHub issues #44–#51. Branch `feat/hana-showroom-dashboard`, created off `b555142`. The **Foundation ticket** ([#45](https://github.com/hmohamed080/aladdin/issues/45)) is in progress this session: a new `dashboard-period.ts` vocabulary (7d/30d/90d/this-month/this-quarter/custom, Cairo-timezone-correct via `Intl`), an additive bilingual-name migration (`organizations.name_ar/name_en`, `branches.name_ar/name_en/address_ar/address_en` — nullable, no write RPC yet for either table, matching the pre-existing lack of one), a new `ShowroomDashboard` composition (sibling to `BuyerDashboard`/`SupplyDashboard`, routed for `org_type = showroom_dealer`) with the six approved primary KPIs plus a new show-more/less primitive, and header fixes (branch icon, no org-name truncation on desktop). A same-session **completion pass** on ticket #45 then closed the two gaps that first pass had deliberately left as debt: `organization_update_i18n`/`branch_update_i18n` (new SECURITY DEFINER RPCs, capability-gated, no table grants reopened) give owners/managers a real write path for the bilingual columns via a new edit surface on the existing `/b2b/settings` page, and `organizations.timezone`/`branches.timezone` (nullable IANA identifiers, validated by a shared trigger) let the dashboard resolve branch → org → `Africa/Cairo` instead of hardcoding Cairo — `dashboard-period.ts`'s functions now take a `timezone` parameter throughout. Full validation green: 55/55 pgTAP files (2098 tests) after the Foundation-only pass, 114/114 Vitest files (1399 tests) after the completion pass, clean typecheck/lint/build, one full staging-seed rehearsal (`scripts/rehearse_staging_seed.py`) passing clean. One pre-existing, unrelated finding surfaced while running the Python staging-tool suite: `scripts/test_verify_staging_seed.py` has 4 failing tests ("B5 email: 2 account(s) have no primary email contact row") — confirmed unrelated to this work (nothing in `scripts/`/`supabase/staging/`/seed files was touched) and flagged as a separate follow-up task rather than fixed here. Hana's account remains **Technical implementation complete for Phase 1D / Product Owner acceptance still pending a live review** — this dashboard milestone is additional scope layered on the same account, not yet re-reviewed live. **Superseded, prior focus (2026-09-07):** **Staging readiness (item 1) is done; non-admin account review (item 2) is underway with Hana Mansour, the first account.** Phase 1A audited her account end-to-end (code-derived route inventory, capability/RLS review, live sign-in walkthrough) and returned **CONDITIONALLY ACCEPTED**: every journey worked and tenant isolation was clean, but found two real code defects (a raw internal membership id leaking into Customers/Leads instead of the assigned salesperson's name; the header theme toggle's label reading the opposite of the applied theme) and a documentation/hosted-reality drift (the demo manifest's "12/10/7/2" commerce totals and "4-person team with a pending invitation" claim do not match what hosted staging — carrying the permanent `demo-enrichment.sql` Sara Nabil chain — actually shows). Phase 1B implements the approved fixes: `listOrgMembers`/`memberNameMap` (`server/queries/sales.ts`) now resolve names through the trusted `org_members_list` RPC instead of a direct `profiles` join that RLS silently blocked for every teammate but the caller, with a safe fallback (never a raw id) when a caller can't resolve one; `ThemeSwitch`'s label is now action-phrased ("Switch to light/dark theme") through the canonical i18n system instead of the ambiguous "Theme: X" pairing; and the demo-account documentation/generator now explicitly distinguishes the local seed baseline (12/10/7/2) from the permanent hosted-enriched totals (14/12/8/3), corrects Hana's team to 2 active members + 1 pending **join request** (not an invitation), names all three quotations currently on her desk, and records the resolved F6 RFQ-count discrepancy (a research-inventory miss, not a hosted anomaly). See [`docs/operations/AGENT_WORK_LOG.md`](AGENT_WORK_LOG.md) for both sessions' full entries. **Next: a final live revalidation of Hana's account after this PR merges**, then continue non-admin account review with the remaining accounts before cross-account journeys (item 3) — see the *Staging-to-launch completion order* in [`PRODUCT_DIRECTION_GUIDE.md`](../product/PRODUCT_DIRECTION_GUIDE.md). |
| **Superseded "current focus"** | **Staging readiness reconciled; PR #40 and PR #41 merged to `main`** (2026-09-07, Phase 0E, `chore/staging-readiness-phase0`, subsequently merged as PR #42 @ `27b8943`). Phase 0 found hosted Supabase `aladdin-staging` at 35/56 migrations against a `main` expecting all 56 and closed that gap (21 migrations inspected, rehearsed, snapshotted privately, pushed, verified); Phase 0E then reconciled the documentation and verification tooling those phases exposed as stale. Full detail in `AGENT_WORK_LOG.md`. &nbsp;&nbsp;— *Prior context:* **Installer/Technician FINAL MILESTONE GATE (2026-09-05, `feature/installer-pilot`):** every gate the Pilot's own protocol required ran clean on that branch — a from-clean `supabase db reset` (**56 migrations** as of this repository's current commit; the gate itself ran against that branch's own migration count, recorded loosely below as it was originally written), full pgTAP (**2016/2016**, 52 files), `db lint` (public: 3 pre-existing warnings, none new; app: clean), a regenerated `database.types.ts` (byte-identical to committed), the professional-asset Storage security boundary (anon list/GET/HEAD/PUT/DELETE all denied on both buckets; the real `/p/media/<itemId>` proxy correctly scoped), a disposable end-to-end Installer journey with 9 cross-user/authority negative checks, the 56-state responsive/locale/theme matrix (0 flagged), the `aladdin/ui-foundation` semantic-utility guard (11/11), and full frontend validation (Vitest 105 files/1324 tests, `tsc --noEmit`, `next build`, all clean). **This milestone subsequently merged as PR #40** — the gate's own detail is preserved below for the record, but its "uncommitted, awaiting commit review" framing is stale; treat the *Current focus* line above as authoritative for what has and has not merged. &nbsp;&nbsp;— *Prior context, Points Core:* **Points Core — canonical specification (2026-08-30, `feature/points-core`):** the Points contract is settled in [`docs/database/points-core.md`](../database/points-core.md) **before any schema exists**, satisfying `supabase/AGENTS.md` (*no production tables without an approved database specification*). **This increment is specification only — no migration, table, RPC, RLS policy, seed row, Realtime wiring or frontend change; `/b2b/points` stays the shell it is today.** Settled: Points are an **append-only, USER-level ledger** (the shipped route and an asserted nav test already call them *"the caller's own standing, not an organization record"*); `organization_id` is **context, never authority**, and never reaches a `USING` clause; balance is **derived** (`SUM(points_delta)`), never a writable column; entries are immutable (`app.forbid_mutation()` triggers, as `audit_log` uses) with **no client INSERT/UPDATE/DELETE** — issuance only from inside existing commerce transitions via an internal `SECURITY DEFINER` helper, beside the `app.record_audit_event` call already there; idempotency is the **deterministic** tuple `(user_id, event_type, source_type, source_id)` behind a unique index, not a client token; corrections are **compensating entries**, and points **stay with the person** across every organization change. Colleagues, managers and owners read **nothing**; platform `support`/`administrator` read-only — a deliberate, documented divergence from the Notifications precedent, because a correction cannot be issued by someone who cannot see it. **Only one earning event has product authority** (`referral.organization_approved`, from the direction guide's write-once referral provenance *"so a future rewards feature can credit the salesperson"*); commerce candidates are Tier B, unapproved, each carrying a documented collusion risk. **No numeric point value exists anywhere in the repository and none was invented** — every amount reads PRODUCT DECISION REQUIRED. **Product closed D2 and D6 on 2026-08-30:** the approved earning-event set is **`referral.organization_approved` alone** (no Tier B commerce events — they stay deferred candidates, not flagged-off code), and a corrected balance **displays negative, never clamped or floored**. **Still open (D1, D3–D5):** point values — unresolved **even for the approved event**, so nothing may be wired · manager visibility · expiry · the Sales Score/leaderboard relationship ("Sales Score" is **undefined repo-wide**). **Awaiting product review; not committed, not merged.** &nbsp;&nbsp;— *Prior context, Design system:* **Design system — the approved visual direction is now canonical (2026-08-26, `feature/supplier-dashboard-visual-refresh`, checkpoint `d70ba3b`):** the workspace visual system reviewed live behind `user.email === "fady@example.test"` was approved and is now the Aladdin design system. The gate is gone in every form — the `designLabAtmosphere` prop chain, the `data-design-lab` attribute, the ~400-line scoped override block, and the identity read that fed it (`getPageContext` no longer calls `auth.getUser()`). Approved values moved into `tokens.css` as the tokens themselves: a `--shell` ramp (architectural blue `#24384D`, replacing the `#001537` navy) and a `--workspace-mesh*` / `--workspace-pool-*` atmosphere. `.workspace-frame` and `.workspace-body` now paint NOTHING; `.workspace-atmosphere` is the only ground, viewport-fixed. Header is sticky and translucent, keyed on `header[data-app-header="card"]` so the two bar-variant shells cannot inherit it. Sidebar: control at the top (click = toggle, hover/focus = mode menu), quick access + collapsible groups (`inert` when closed), rounded both-sides active band, fixed Settings/Upgrade. **The design LANGUAGE is global; navigation content and modules are NOT** — supplier modules stay behind `catalog.write`/`catalog.publish`, and the personal `/home` and Admin shells are pixel-identical to before by design. Measured: the approved reference is **0.0000% moved** at the fold in EN-light, AR-light and EN-dark (`design-lab/regress.mjs`). **Open:** the dashboard period selector was pulled from the heading row on review and has no replacement UI — the period still resolves from `?period=`. &nbsp;&nbsp;— *Prior context, Engagement:* **Engagement — Notifications, Chat, `message.sent` (2026-08-23, `feature/engagement-notifications-points-core`):** Notifications Core, Transactional Chat Core, the Chat application/UI layer and the `message.sent` seam are all implemented and green — see [Engagement state](#engagement-state--notifications-chat-messagesent-2026-08-23) below for the model, the migrations and the verification. **Points is not started.** Chat is transactional company correspondence anchored to an rfq/quotation/order, not a messenger: no `/chat` route, no participant list, no attachments, no Realtime. &nbsp;&nbsp;— *Prior context, Sprint 15:* **Supply-side B2B MVP:** one shared SELLING-SIDE workspace now serves Distributor (`org_type` `supplier`), Manufacturer and Importer — not three applications. `commerceStance(orgType)` (`lib/workspace/supply-side.ts`, pure + unit-tested) derives a **presentation default only**: it reorders the SAME nav sections (Overview · Supply · Network · Selling · Sourcing · Business), relabels the SAME commerce routes (`/b2b/rfqs`→Incoming demand, `/b2b/quotations`→Quotations, `/b2b/orders`→Orders) and flips which perspective tab leads. It grants no authority, hides no module and never touches `users`. `OrgContext` gained `orgType` at zero extra reads. **One** `SidebarShell` (three display modes, cookie-persisted, RTL-correct, and **strictly icon-only when compact** — see the 2026-08-18 override) and **one** `CardRail` serve every B2B org type — there is deliberately no per-type sidebar or carousel. New: supply dashboard (sibling to the extracted buyer dashboard; `/b2b/page.tsx` is a thin stance selector), `supplySummary()`, seller Product Management (KPI rail, status tabs, filters, per-product demand), `/b2b/buyers` customer network, `SupplyReport` leading `/b2b/reports`, and an honest roster KPI strip on Team. Reference `UI-UX/references/Distributor/` used for structure only — messages/Reels/invoices/wallet/commissions/carrier tracking/sales-rep targets/Egypt map were **deferred, not faked**, each because no model backs them. `seed-pilot.sql` section 11 gives all three acceptance accounts submitted demand, undecided quotations, in-progress orders, multiple customers and a draft product, using only businesses that already exist. Branch `feature/supply-side-b2b-mvp`; no `.pen` change. **2026-08-19 — supply dashboard visual fidelity.** The dashboard no longer borrows the MODULE page's shape. `Row` (proportional tracks: `lead` 1.55:1, `wide-lead` 2.5:1, `even`, `thirds`) and `Panel fill` replace `WorkPane` **on the dashboard only** — the rfqs/quotations/orders pages still use `WorkPane` and are unchanged. New `features/home/supply-attention.tsx` is the one block no module owns: a cross-stage triage queue (price → chase → order → fulfil, three per stage, six total), drawn as the reference's labelled row cards because four record types carry four different dates and four different verbs. `quotationsWithOrders()` makes "ready for order" exact rather than inferred. The pipeline panel groups all three stages with `PanelRow share` proportion bars (share of its OWN stage) and carries catalogue state in the new `Panel foot`. `QuotationTable compact` drops the counterparty column that duplicates the record cell's meta line. Two measured fixes: the attribute block needed `min-w-0` or money-carrying rows refused to shrink and broke column alignment; and names must CLAMP not truncate, because `text-overflow` clips at the element's own direction and so removed the identifying start of every Latin name in the Arabic workspace. Still no wallet/invoices/Reels/carrier tracking, and still **no comparison-period percentages** — nothing here produces one. Verified in a real browser for all three acceptance accounts at 1280/1440/1600/1920 and one 390px mobile viewport: zero truncation, zero horizontal overflow. |

## Phase & repository

| Field | Value |
|---|---|
| **Current Phase** | **Non-admin account review**, item 2 of the *Staging-to-launch completion order* in [`PRODUCT_DIRECTION_GUIDE.md`](../product/PRODUCT_DIRECTION_GUIDE.md) — first account: **Hana Mansour** (account-acceptance closed; now building her Showroom Owner dashboard) |
| **Current Sprint** | Hana Showroom Owner dashboard milestone — Foundation ticket ([#45](https://github.com/hmohamed080/aladdin/issues/45)) |
| **Current Feature** | Dashboard period vocabulary + Cairo-timezone math, bilingual org/branch name columns, the six primary KPIs, show-more/less primitive, header org/branch distinction fixes |
| **Next Phase** | Work the remaining map tickets ([#46](https://github.com/hmohamed080/aladdin/issues/46)–[#51](https://github.com/hmohamed080/aladdin/issues/51)): needs-attention, product discovery, market movement, purchases/sales summaries, activity log, then cross-cutting validation/visual QA/PR |
| **Current Branch** | `feat/hana-showroom-dashboard` (created from `main` @ `b555142`, which carries PR #43 — the merged Hana Phase 1D work) |
| **Current Milestone** | Hana Showroom Owner dashboard — map [#44](https://github.com/hmohamed080/aladdin/issues/44), Foundation ticket in progress, not yet a PR |
| **Current Remote Repository** | `origin` = `https://github.com/hmohamed080/aladdin.git` |
| **Last Stable Commit** | `b55514261904f673c4cdd2ae9f90aa7d47a6c9c1` — `main`, PR #43 merged (Hana branch-scoping correction; parents `27b8943`/`f7ecac1`) |
| **Last Stable Tag** | `v0.1.0-foundation` (repo `0.1.0`) — created on merged `main` after the closeout PR; Design System stays independently at `1.0.0` |
| **Foundation Release** | Tagged `v0.1.0-foundation` on `main` @ `64e68d6` |
| **Repository Status** | Published to GitHub (`origin`, full history, no squash/force); `main` protection recommended (ADR-0006), not yet applied |
| **Documentation Status** | Updated for Phase 1 — see [`../DOCUMENTATION_STATUS.md`](../DOCUMENTATION_STATUS.md); 0 broken links; no orphan docs |
| **Implementation Status** | **Sprint 6 validated (frontend typecheck/lint/130 tests/build; backend ruff+pytest; Supabase two clean cycles reset+lint+416 pgTAP; 6 two-session races; Playwright E2E executed & green incl. two-context Realtime; executed visual-QA matrix; production perf measured; dev+prod runtime smoke).** Adds post-create **ownership** edits — `set_customer_ownership` (branch/assignee) and `set_lead_source_branch` (source/branch/compatible-reassign), both version/updated_at-guarded, scope+capability enforced, strand-rejecting, transactionally audited; **`customer_type` immutable** (no domain approval); lead lifecycle out of bounds for the lead RPC. Adds **scoped Realtime** (Postgres Changes on `leads`+`follow_up_tasks`; refresh-only client, RLS-scoped, defers on edit, rebuilds on org/branch change). **Sprint 6.1 closeout:** the Realtime filter now narrows to the **active branch** (`branch_id=eq.<branchId>`, matching the list queries) not just the org; a two-context `realtime-scope` E2E proves scope narrowing/teardown/single-channel, sign-out removal, revoked-membership no-leak, open-form deferral, and duplicate→one-row; the visual-QA matrix runs **both roles** full 4×{en,ar}×{light,dark} + dialogs/states (fixed a 42px customer-detail overflow); **Lighthouse was executed** (sign-in Desktop 100/Mobile 98, /b2b 98, /b2b/leads 96 — all targets met); a pre-existing sign-in test flake was made deterministic. Sprint 5.1 merged (PR #8, `5a47011`). Branch `feature/sales-ownership-realtime`, PR #9 to `main` pending. No products/RFQ/quotes/projects/B2C/payments/WhatsApp/OCR/AI. |

## Live engineering state

> **Current override (2026-09-05, `feature/installer-pilot` — FINAL INSTALLER/TECHNICIAN MILESTONE GATE, uncommitted, awaiting commit review):** the destructive/security/matrix gate the Pilot protocol requires before declaring a persona complete, run on top of the Increment 14 composition work below (itself preceded by a visual-composition-correction pass reacting to a populated-build screenshot review: Account Overview cut from a 2000px+ profile-editor scroll to a ~1451px dashboard — header, summary strip, six-module grid, account action area, full stop, everything else moved to `/home/profile/edit`/`/home/settings` rather than being duplicated inline; Reviews moved onto `WorkPane` with a dense continuous `ReviewRow` list and a narrow supporting rail, `mobileOrder="aside-first"` so the summary stacks above the list on a phone; Job Opportunities tightened to `wide:grid-cols-3` with a narrower filter rail; Home's opportunity preview capped at 3 and opened to three columns — all frontend composition only, same authority). **No migration, no schema, no seed, or RLS change this session** — the gate exercises real RPCs/RLS/Storage, it does not modify any of them. **Not committed, not pushed.**
>
> **DB/security gate, from a clean `supabase db reset`:** all 61 migrations applied in order with only expected idempotent-guard NOTICEs; `supabase test db` **2016/2016 pass** (52 files); `supabase db lint --schema public` surfaced 3 pre-existing warnings (`set_customer_ownership` unused variable, `business_save` unused parameter, `job_cancel` never-read variable — all outside this branch's diff, none new), `--schema app` clean; `database.types.ts` regenerated via `supabase gen types typescript --local` after `drop extension pgtap` and is **byte-identical** to the committed file, with zero `tap_funky`/`lives_ok`/`finish`/pgtap-shaped matches. **Storage/public-media security boundary**, tested directly against the Storage REST API (not merely inferred from RLS policy text): anon `POST .../object/list/<bucket>` returns `200 []` (RLS-filtered to nothing) for both `professional-portfolio` and `professional-certificates`; anon unsigned GET/HEAD on a real, published object key returns Storage's `NoSuchKey` (visibility itself denied, not merely download); anon PUT/DELETE on that same key both return 400 and leave the bytes unchanged (confirmed via a service-role re-fetch, same byte count). The **real production access path**, `/p/media/<itemId>` (a byte-proxy — the client never receives a bucket/key/signed URL) was hit directly: 200 with the exact uploaded bytes for the one eligible published portfolio item; 404 (identical response) for a certificate id, a random uuid, that same item once unpublished, and that same item — still flagged public — once its owner's profile was delisted via `set_profile_hidden` (re-listed immediately after). Certificates have no public route at all, confirmed both by the app's own routing and by the public profile page rendering the eligible portfolio item and the one real review while never mentioning a certificate.
>
> **Destructive end-to-end Installer journey**, disposable, real RPCs/actions under RLS actor impersonation (no mocks): real OTP sign-in via Mailpit as `ahmed@example.test` → Home/Settings load, language and theme cookies both verified to actually flip on click → `individual_save_professional` + `user_trades_set` + a direct `profiles.available_for_work` write (there is no RPC — the write path is a narrow column grant, per the component's own doc comment) → a fresh job posted and published by a real org owner → `job_application_submit` → `job_application_withdraw` → re-`job_application_submit` (confirmed same application row id, not a new one) → `job_application_accept` by the poster → assignment appears `scheduled` → `job_assignment_start` → two `job_progress_add` calls to 100% (assignment stays `in_progress` — progress never self-completes) → poster `job_assignment_complete` → poster `job_review_submit` (5★, immutable) → real Portfolio and Certificate items created, real PNG bytes uploaded via the Storage REST API, finalized, the portfolio item published then unpublished (each transition re-verified live against `/p/media`) → Network (`my_network_organizations`) picked up the completed-work organization automatically, no separate write → a `network_referral_create_new` (case-B, genuinely new showroom) referral created **pending** → platform-admin `network_referral_approve` → **+100 points, exactly once** (balance 0→100) → a second `network_referral_approve` call on the same id returned the same organization id with **no second ledger row and no balance change** (idempotent by construction, not merely by convention) → network (completed-work) and referral (introduced) rows verified as two structurally distinct signals, never conflated. **Nine cross-user/negative-authority checks, all refused as designed:** Installer completing their own assignment (`not a member of the posting organization`); a non-poster-org member (Hana/Cairo Ceramics) reviewing the work; the Installer reviewing themselves; another Installer (Ibrahim) finalizing Ahmed's portfolio item (`portfolio item not found` — RLS hides the row rather than naming an owner) or reading his certificate row (0 rows, vs. 1 for the owner); the *poster's own* org member (Dina, with genuine completed work on file) reading that same certificate row (0 rows — completed work is not asset ownership); another user (Ibrahim) writing Ahmed's `available_for_work` (`UPDATE 0`); a well-formed direct `INSERT` into `points_ledger` by an authenticated, non-platform user (`permission denied for table points_ledger` — no client grant exists at all, RLS is not even reached); and a consumer persona calling `job_application_submit` (`a professional account is required to apply for work`). Persona-downgrade write-path hardening was **not independently re-derived live** this pass — it is relied on via the pgTAP suite's existing dedicated coverage (files 09/10/11/37 and others), consistent with "no repository-wide security audit."
>
> **Cleanup:** the portfolio/certificate metadata rows were deleted+purged through their own real owner RPCs and their Storage bytes deleted via the Storage API (both buckets confirmed empty afterward); the pending-then-approved referral row was deleted outright (a plain mutable row); the +100 points award was reversed through `reverse_points_entry` (a compensating entry, `event_invalidated` — balance back to 0, both the original and its reversal kept as permanent ledger history, per the product's own no-delete contract); the professional-profile fields, trade, headline/bio/languages and availability flag were all restored to their exact pre-gate `seed-pilot.sql` values. **Two rows are permanently, structurally unable to be removed, both for the same reason as the prior visual-gate session's fixture — an append-only child table's guard blocks the cascade a delete would need:** the one disposable job this gate drove through real progress + a real completed assignment (its `job_progress_updates` rows are append-only, so the job/assignment/review chain is now real, permanent Pilot history, exactly like the four such jobs the prior session left behind); and the one organization `network_referral_approve` created for the case-B referral (`audit_log.organization_id` cannot be nulled by a delete, since `audit_log` is append-only) — it sits at `pending_verification`, invisible to every discovery surface, harmless.
>
> **56-state responsive/locale/theme matrix** (7 pages — `/home`, `/home/jobs`, `/home/work`, `/home/profile`, `/home/reviews`, `/home/network`, `/home/settings` — × desktop 1440px/mobile 390px × en/ar × light/dark, every one of the 56 combinations, not a sample): automated per-state checks (`document.documentElement` overflow, `dir` vs. expected locale, console/page errors, HTTP status) flagged **0 of 56**. A further 8-state manual visual spot-check across every page, both viewports, both locales and both themes (desktop AR dark Home/Profile, desktop EN light Jobs, desktop AR light Network, mobile EN dark Settings/Reviews, mobile AR light Work, mobile AR dark Jobs) found no giant accidental whitespace, no broken theme token, no stranded mixed-direction text, and a legible mobile bottom bar in every state (the one artifact observed — the bottom nav appearing to overlap a card in a *full-page* screenshot — is a known Playwright `position:fixed` capture quirk, not a live-viewport defect). **Foundation guard:** `src/lint/foundation-guard.test.ts` **11/11**, explicitly pinning that `bg-surface-sunken`/`text-warning-fg`/`border-line`/`text-heading` are still flagged and that the current valid semantic vocabulary (`bg-surface`, `border-accent-solid/40`, `ring-offset-canvas`, gradient utilities, etc.) is not; a full repo-wide `pnpm lint` produced **0 errors** (1 pre-existing, unrelated `react-hooks/exhaustive-deps` warning). **Frontend validation:** Vitest **105 files / 1324 tests**, all pass (one legitimate test update this pass — `foundation.test.ts`'s stored-language-display guard no longer lists `profile-hub.tsx`, matching the composition pass that removed that content from it); `tsc --noEmit` clean; production `next build` clean, all 92 routes. **STOP FOR REVIEW: not committed, not pushed, Full Chat not started, no `.pen` file touched.**

> **Superseded override (2026-09-05, `feature/installer-pilot` — INSTALLER PILOT INCREMENT 14: FINAL INTEGRATION + SETTINGS + REFERENCE COMPLETION):** the last Installer/Technician composition milestone before this gate. Base `main` @ `7e45e28`; prior increment `7e2dd6c` (Increment 13, Network). **No migration, no schema, no seed, no RLS change** — every change is frontend-only (composition, i18n copy, nav, one ESLint rule).
>
> **(1) Settings is a real route** (`/home/settings`), composing only existing authorities: profile-edit entry, availability control, language switch, theme switch, masked sign-in contact + sign-out. No password, 2FA, notification-preference or Chat-settings UI — none of those has a backing model, passwordless included. **(2) Account Overview** (`/home/profile`, reference 04) rebuilt: identity+availability header → a real summary strip (reviews, average rating, completed jobs, points — all real, all reading the SAME query functions their own dedicated pages use) → a six-module grid (My work, Portfolio, My certificates, My reviews, My Points, My network) → a support/account action area (Settings + public-profile link). No fake completion score or verification rating anywhere. **(3) Home** (`/home`, reference 01) rebuilt into an operational dashboard: welcome/status header, current work, a real job-opportunities preview, a professional-snapshot KPI strip, quick access. **(4) Job Opportunities** (`/home/jobs`, reference 02) recomposed only — filters moved into their own rail beside the results; Increment 8's authority (no match %, no distance, no map, no bookmark hearts, no fabricated images) is unchanged. **(5) My Work and Reviews** got a consistency pass only (typography/spacing/header component), no redesign — lifecycle authority untouched. **(6) Network** was NOT redesigned again; its header was swapped onto the same shared `HomeHeader` component every other personal page now opens with, closing the one visual-consistency gap this pass found there.
>
> **(7) The Foundation gap from Increments 11/12** — an unknown semantic Tailwind utility (`bg-surface-sunken`, `text-warning-fg`, …) silently emitting no CSS, with nothing to catch it — is closed: `aladdin/ui-foundation` gained a fourth `no-restricted-syntax` check (`eslint/ui-foundation-guard.mjs`, split out of `eslint.config.mjs` so it stays testable without pulling in `FlatCompat`) with an allow-list transcribed from `tailwind.config.ts` and 11 focused Vitest tests (`src/lint/foundation-guard.test.ts`) pinning both the historical defects it must catch and the false positives found tuning it (`ring-offset-*`, side-plus-width border compounds, `transparent`/`white`/`black`, `bg-gradient-to-*`, a CSS property name inside a `transition-[...]` arbitrary value, and — the sharpest one — a bare `\b` boundary matching "to-" inside an unrelated English sentence). **Running it repo-wide surfaced four real, pre-existing, silently-broken classes, all fixed:** `border-border` (`primitives.tsx`, `global-search.tsx`, `sales/activity-timeline.tsx` — `borderColor` only declares `DEFAULT`/`strong`, never a `border` colour, so this compiled to nothing) and `bg-border` (`supply-blocks.tsx`, now `bg-[var(--border)]`); `border-border-strong` (`stat-tiles.tsx`) and `text-border-strong` (`onboarding/wizard.tsx`, `onboarding/progress-header.tsx`, now `text-fg-muted`) — none of these five files is Installer-pilot code; the guard is repo-wide and so is what it found.
>
> **(8) A second real defect this pass found and fixed: the mobile bottom bar.** `PersonalMobileNav` was built on "a personal account has at most five destinations, so they all fit, no overflow sheet needed" — true when written, false since Points/Reviews/Network arrived and now false again with Settings: a professional's real list is **nine**, rendered as nine equal-width columns on a 375px screen with every label past the first two truncated illegible. Fixed with `personalMobileNavKeys()` (`lib/nav/personal-modules.ts`) — a fixed five-item priority subset (home, jobs, myWork, network, profile) applied only when the full list exceeds five; Points, Reviews, Settings and Add business are not gone, each is a real entry in Account Overview's own grid or Home's Quick access. **(9) A naming collision Account Overview's new grid exposed:** the pre-existing Portfolio hub-module (`profile.portfolio.title`) and the top-level Portfolio-manager page title (`portfolio.title`) were both, independently, "My work" — the exact name the new job-assignments module in the same grid also carries. Renamed to "Portfolio" / "نماذج الأعمال" (reusing the onboarding flow's own existing phrase for the same concept, in both `en.ts` and `ar.ts`), plus its "Manage my work" button to "Manage portfolio" / "إدارة نماذج الأعمال". Neither rename touches any authority — display copy only.
>
> **Validated this session:** frontend `tsc --noEmit` ✓, `pnpm lint` ✓ (0 errors — 1 pre-existing, unrelated `react-hooks/exhaustive-deps` warning on `sidebar-shell.tsx`, confirmed via `git diff` to predate this session), full Vitest **1322/1322** ✓ (105 files), production `next build` ✓ (`/home/settings` present as a real dynamic route). Targeted security/performance source review (route gating, own-data-only queries, no new client writes, no UUID leakage, parallel fetching, no N+1s, no oversized client bundle) found no issues. Live-browser-verified signed in as the seeded `ahmed@example.test` installer: `/home`, `/home/jobs`, `/home/work`, `/home/profile`, `/home/reviews`, `/home/network`, `/home/settings` at desktop (1535px) and mobile (375px), English and Arabic, light and dark — no horizontal overflow, no stranded mixed-direction text found, RTL mirrors correctly including the Network header fix. **Six-reference comparison against `UI-UX/references/Installer-Technician/` completed** for Home, Jobs and Account Overview (line-by-line against 01/02/04); every silhouette/density difference found traces to either an explicitly-forbidden fabrication (match %, distance, bookmark hearts, card photos, learning/training, a manufacturer-brand feed, a hotline, unread-count badges — none has authority) or a deliberate shell/composition choice (this design system's small line-icon `Panel` vocabulary over the reference's bespoke colour illustrations; Settings living in the account action area rather than the module grid, exactly as this increment's own brief specified); My Work, Reviews and Network were reference-corrected in prior increments and only re-verified for consistency here, not re-compared to 03/05/06 from scratch. **Deliberately not run this session** (no schema or RLS change, so not expected to be affected, but not re-verified either): a clean `supabase db reset` + full pgTAP, the Storage API security harness, `db lint`, a fresh `database.types.ts` generation, and the doc-link checker (no dedicated script exists in this repo; the two new/changed docs — this entry and the AGENT_WORK_LOG entry not yet written — carry no new cross-doc links). No destructive end-to-end journey (sign-in → apply → assignment → portfolio/certificates → review → network → account → settings) was run against disposable UAT fixtures this session; the seeded pilot account's own real (empty) state was used for every screenshot instead. **STOP FOR REVIEW: not committed, not pushed, Full Chat not started, no `.pen` file touched.**
>
> **Current override (2026-08-18, `feature/supply-side-b2b-mvp` / PR #34 — PRE-UAT SHELL + SUPPLY-SIDE VISUAL PASS):** one correction pass on the same branch and the same PR. **No migration, no schema, no seed, no RLS, no `.pen` change.** **(1) One shared `AppHeader`** replaces three drifting header bars (B2B · personal `/home` · Admin); surface-specific pieces arrive as slots, so there is no persona clone, and it is deliberately absent from sign-in/sign-up/OTP/onboarding. **No notification bell** — no notification model exists. Language and sign-out moved out of the header row into the account menu on every authenticated surface. **(2) Global search / command palette** (`Ctrl/Cmd+K`): navigation results are LOCAL (same `allowedNavSections` the sidebar draws from, so instant); record results are server-side, debounced 250 ms, request-id guarded, RLS-scoped through the caller-scoped client, pinned to the ACTIVE organization, and capability-gated per entity group. The gate is the pure, unit-tested `lib/search/scope.ts`, asserted against `lib/nav/modules` so search cannot become a back door into a hidden module; platform-admin destinations are gated by a SERVER-resolved role, never a client flag; a personal account issues no record query at all. Bounded at 6 rows/group and a 2-character minimum, every term through `sanitizeSearchTerm`. **(3) Account menu**: identity (display name + the ONE verified contact — the auth model verifies email OR WhatsApp), work context as read-only CONTEXT rather than a second workspace switcher, profile/preferences links, AR/EN, System/Light/Dark, log out. Theme preference gained `system`, resolved by a blocking pre-paint script in `<head>` plus a `ThemeSync` listener — one theme system, not two. **(4) Collapsed sidebar**: the floating hover caption is gone (it painted over page content and raced the expand-on-hover reveal to show the same word twice); hover/focus now lights the icon's own tile, with `aria-label`, active state and the capability-derived module set unchanged. **(5) CardRail**: one arrow click = exactly ONE card, measured from real adjacent-child geometry instead of `cardWidth × cardsPerView` (which jumped to the end on a wide desktop); RTL falls out of the same measurement. **(6) Scrollbars, globally**: stepper arrows removed, dark-mode track/thumb tokenised, Firefox served via `scrollbar-width`/`scrollbar-color` — fenced behind `@supports not selector(::-webkit-scrollbar)` because **Blink IGNORES every `::-webkit-scrollbar-*` rule the moment `scrollbar-width`/`scrollbar-color` matches**, so the obvious "belt and braces" version silently disables the arrow removal. **(7) Supply-side visual fidelity** from `UI-UX/references/Distributor` (structure only, Aladdin tokens throughout, no MARBLEX branding): new shared server-safe `components/ui/workspace-layout.tsx` — `PageHead`, `KpiStrip` (ONE bordered instrument with hairline seams), `WorkPane` (wide working column + narrow context column), `Panel`/`PanelRow`, `NextSteps`, `Band`. `PageHeader` became a thin adapter over `PageHead` and MOVED OUT of the `"use client"` module so pages can pass a component glyph; `StatTiles` gained `layout="strip"`. The supply dashboard was rebuilt to the reference SHAPE (banded head, five KPIs not nine railed tiles, demand queue + status/catalogue context column, performance band, real next-steps row); RFQs/quotations/orders gained a real status donut; Reports moved from the rail to the strip on both the buyer strip and `SupplyReport`. **Still deliberately absent, each because no model backs it:** wallet · invoices/collections · Reels · chat · carrier tracking · maps · quotas · warehouse/ERP · growth badges. **Two real defects found and fixed during validation:** the **language switch never re-rendered the page** (`revalidatePath` clears the server cache but does not pull a fresh RSC payload for the ROOT layout, which owns `<html lang>`/`<html dir>` — the cookie flipped, `dir` flipped imperatively, and every string stayed in the old language; both language controls now reload the document — this is the long-standing `sales.spec` language-switch failure and was **pre-existing**), and **`truncate` on a KPI value is a correctness bug** (`EGP 289,600.00` clipped mid-string renders as a plausible SMALLER number; the strip now wraps and money on a KPI is compact at the caller). Validated this session: frontend typecheck ✓, lint ✓ (0/0), unit **266/266** ✓; new `e2e/global-shell-uat.spec.ts` **16 passed** across chromium-desktop and Pixel 5 (Distributor AR, Manufacturer EN, Importer AR, collapsed-rail hover, one-card rail, header search + account menu, locale switch, personal `/home` palette exposing no business records, Admin gating, non-staff never offered Admin, mobile); regression `supply-side-mvp` + `showroom-mvp` + `showroom-interaction` **122 passed** after four assertions were updated to the intended new behaviour. Full repository E2E, Lighthouse/performance and pgTAP deliberately **not** run (no schema or RLS change). Branch `feature/supply-side-b2b-mvp`; **PR #34 updated, NOT merged.**


> **Current override (2026-08-16, `chore/staging-demo-accounts` — STAGING DEMO-ACCOUNT READINESS, staging-only data + tooling + docs):** base `chore/vercel-services-deploy` @ `44a4cdd`. **No migration was edited, no historical seed file was edited, no RLS policy / grant / security-definer function was touched, no password or auth bypass was introduced, and nothing was pushed or seeded remotely.** The 26 seeded auth users were audited **by impersonation under RLS** (`set_config('request.jwt.claims', …)` with `role = authenticated`, in a rolled-back transaction) against a database holding **only the bundled seeds** — which is how the decisive fact surfaced: **`supabase/demo-seed.sql` is applied to local databases by hand but is NOT in `config.toml [db.seed].sql_paths`, so it is NOT in the staging bundle.** Org A therefore looked populated locally and was empty in the staging shape. **Eleven of 26 accounts had an empty or dead-end experience:** `a-owner` / `a-cairo` / `b-owner` / `sara` returned **zero rows in every module**; `onboarding_progress` and `individual_onboarding` were **empty repo-wide**, so all 14 accounts that land on `/home` opened on a blank profile at ~8% completeness; `a-cairo` held only the superseded `sales.opportunity.*` capabilities while the RLS policy requires `sales.read`, so its nav offered Customers/Leads/Follow-ups over empty lists; and the salesperson affiliation panel was empty for `a-cairo` and `laila`. **All 26 were also unable to sign in at all** — every address is `@example.test`, a reserved TLD (RFC 6761) that cannot receive mail, and the app is **passwordless (Email OTP only)**, so the address *is* the credential path. Fixed with two **staging-only, additive** layers appended inside the existing single transaction and refusal guard: **`supabase/staging/demo-enrichment.sql`** (deliberately absent from `sql_paths`, so `db reset` / pgTAP / Playwright fixtures are unchanged; capabilities are only ever GRANTED to demo memberships exactly as the product's own people-ops UI grants them, and the legacy `sales.opportunity.*` rows are preserved as real history; new rows use a reserved `fa……` UUID prefix; every existing UUID and relationship preserved) and a **generated email remap** driven by **`supabase/staging/demo-accounts.toml`** (26 accounts, **no addresses in git**) plus a **gitignored** `demo-email.toml` the owner supplies. The build **FAILS CLOSED** without a mapping and rejects reserved domains *including subdomains of `example.com`* — a hole a unit test found. `--rehearsal` writes a separately-named artifact so a practice run can never be mistaken for the cloud one. **One account is deliberately left empty:** `nour` resolves to `consent_pending` and is the brand-new-user / pending-invitation journey; the verifier knows her by name. **Also recorded, and not a defect:** `resolveWorkContext` prefers the Personal context whenever a personal persona exists, so **14 of 26 accounts land on `/home`, not `/b2b`** — the same behaviour a previous session identified behind the pre-existing `pilot-landing.spec.ts:65` failure. New tooling: `scripts/staging_demo.py`, `scripts/test_staging_demo.py`, `scripts/rehearse_staging_seed.py`, `supabase/staging/verify-staging-seed.sql` (read-only, wrapped in an always-rollback transaction). **Rehearsed end to end** (`scripts/rehearse_staging_seed.py --isolated`, a throwaway container with the real GoTrue building the `auth` schema and all 28 migrations replayed): first apply loaded **26 users / 26 profiles / 26 contacts / 12 orgs / 13 branches / 17 memberships / 250 capabilities / 14 onboarding_progress / 14 individual_onboarding / 21 products / 21 RFQs / 17 quotations / 12 orders / 7 projects / 9 customers / 10 leads / 10 follow-ups / 11 saved / 6 verifications / 1 invitation / 1 join request / 1 referral / 29 audit rows**; **all 26 accounts verified** for landing route and non-emptiness under RLS (`a-owner` all-zeros → `rfq=1 quo=1 ord=1 prj=1 cust=4 lead=4`; `sara` all-zeros → `rfq=2 quo=2 ord=1 prj=1`); **second apply REFUSED with row counts byte-identical before and after — zero rows written.** Validated this session: **pgTAP 729/729 ✓ (29 files, 0 failures)** on a clean `supabase start` — identical to the Sprint 14 baseline, which is the proof the enrichment stayed out of the local reset path; Python unit **20/20** ✓, frontend typecheck ✓, lint ✓ (0/0), unit **236/236** ✓, `check_doc_links.py` ✓ (**893 links / 106 files / 0 broken**). E2E/Lighthouse/performance gate deliberately not run (no product or schema change). Branch `chore/staging-demo-accounts`; **the seed was NOT executed, Supabase was NOT pushed, and no PR was merged.**
>
> **Superseded override (2026-08-16, `chore/vercel-services-deploy` — VERCEL SERVICES DEPLOYMENT ARCHITECTURE, documentation + config only):** base `main` @ `c1fbad1` (PR #25 merged). **No product feature was added or changed, no schema touched, and nothing was deployed remotely.** **Confirmed runtime architecture: one Vercel project running TWO Vercel Services — `frontend` (Next.js) and `backend` (FastAPI, Python runtime, entrypoint `app/main.py`) — plus Supabase Cloud.** The repository-root **`vercel.json` is now REQUIRED** and is the deployment definition: it declares both service roots and rewrites `/api/backend(/.*)?` → backend, `/(.*)` → frontend, so FastAPI is **same-origin at `/api/backend`** with no absolute base URL to configure per environment. Deploy from the **repository root** — the Vercel Root Directory setting no longer applies and must stay unset. **This supersedes the previous override's three claims** (FastAPI → Railway, FastAPI not required for staging, no `vercel.json` needed). The underlying evidence is unchanged and was re-verified — `frontend/src` still contains no `fetch(` call and `backend/app` still registers exactly one router (`GET /health`) — but under Services, deploying the backend costs one config entry instead of a second platform account, secret store and rollback procedure, so the same facts now favor shipping it. Recorded as **[ADR-0009](../decisions/ADR-0009-vercel-services-deployment.md)**; **ADR-0004 was NOT rewritten** — preserved verbatim with a superseded banner scoping exactly which rows lost force (FastAPI + worker hosting) versus which remain active (Supabase, OpenAI, Azure DI, Sentry, Local→Staging→Production, portability). **Two code facts are load-bearing:** `frontend/src/middleware.ts` pins `export const runtime = "nodejs"` (Vercel Services hosts no Edge Function output; the middleware only does one Supabase auth round trip plus cookie reads/writes, and Node middleware is stable as of Next.js 15.5 — installed 15.5.22), and **`.vercel/` is gitignored** (`vercel link` writes the project link and a pulled OIDC token there). **Two things deliberately left undecided rather than guessed:** the **worker host** — `backend/app/workers/` is interface-only and a persistent queue consumer is a different deployment shape from a request-driven function, so ADR-0009 defers the choice (Vercel Cron/Queues vs. container host) to a new ADR gated on the first real worker, with `backend/Dockerfile` retained as the exit path and its header updated to say so; and **backend `APP_ENV`, which stays UNSET for first staging** — `backend/app/config.py` fails fast at import when `APP_ENV` is `staging`/`production` and any of `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY`/`SUPABASE_JWT_SECRET`/`DATABASE_URL` is missing, so setting it today would force provisioning an **RLS-bypassing service-role key to serve a health check**; the runbook binds that flip to the same change that lands the first real endpoint. **The one previously-unverified item is now RESOLVED against the real Preview deployment:** the owner tested PR #28 — `GET /api/health` → 200 (frontend), `GET /api/backend/health` → FastAPI's own `{"detail":"Not Found"}`, which proves the rewrite routes to the backend service, that rewrite order is correct, and that **Vercel Services preserves the original request path** (it does *not* strip the matched prefix). **Fixed by mounting FastAPI under the prefix on one side only:** `app/main.py` declares `API_PREFIX = "/api/backend"` and applies it at its single `include_router(api_v1_router, prefix=API_PREFIX)` call plus the OpenAPI/docs/redoc and `swagger_ui_oauth2_redirect_url` URLs (that last one is not derived from `docs_url` by FastAPI and was the only route left outside the prefix); **`app/api/v1/__init__.py`** — previously empty — is now the single aggregation point for v1 routers so the prefix is structural, not a per-router convention; `health.py` keeps its bare `/health`, and the prefix string appears exactly once in the codebase. **`vercel.json` was NOT changed** (two prefix mechanisms would compete) and **`root_path` was deliberately rejected** (it is for proxies that *strip* the prefix — the opposite of observed behavior). Backend tests grew **10 → 16**, pinning the public contract: `/api/backend/health` 200, bare `/health` 404, doubled prefix 404, every OpenAPI path under the prefix, and no app route anywhere outside it. Validated this session: `pnpm install --frozen-lockfile` ✓, frontend typecheck ✓, lint ✓ (0 errors / 0 warnings), unit **236/236** ✓, production `next build` ✓, backend `ruff check` ✓, backend `pytest` **16/16** ✓ (10 before the routing fix), `scripts/check_doc_links.py` ✓ (**888 links / 105 files / 0 broken**), `vercel.json` valid JSON ✓. **The Node-runtime middleware was verified at runtime, not merely compiled:** the build emits `.next/server/middleware.js` + `.nft.json` with an **empty `middleware-manifest.json`** (the expected Node-runtime artifact shape — Edge middleware would appear *in* the manifest), and a `next start` smoke test reproduces the pre-change behavior exactly — `/api/health` 200, `/auth/sign-in` 200, and `/`·`/b2b`·`/b2b/rfqs`·`/admin`·`/home`·`/onboarding` all 307 to `/auth/sign-in?next=…`. E2E, Lighthouse, pgTAP and the performance gate deliberately **not** run (documentation/config-only change; no schema change). No `.pen` file changed. Branch `chore/vercel-services-deploy`, pushed with a PR to `main` open and **NOT merged**; **nothing deployed manually and no Vercel/Supabase environment variable touched.** This PR **supersedes the two narrower open PRs #26** (`fix/vercel-backend-entrypoint`, the FastAPI entrypoint) **and #27** (`fix/vercel-frontend-node-middleware`, the Node middleware runtime) — it contains both of those changes plus the documentation reconciliation; both were left open deliberately for the owner to close.

> **Superseded override (2026-08-16, `chore/staging-deployment-readiness` — FIRST CLOUD STAGING READINESS, deployment-only):** base `main` @ `944e954` (PR #23 merged). **No product feature was added or changed** and **nothing was deployed remotely** — this pass produced only the repository-side work required before the owner can stand up a cloud STAGING environment. **Confirmed runtime architecture: Vercel (Next.js) + Supabase Cloud, two services.** **FastAPI is NOT REQUIRED for first staging** on three independent pieces of runtime evidence: `frontend/src` contains **no `fetch(` call at all**, `parseServerEnv()` (the only reader of `AI_SERVICE_URL`) is never called outside its own module, and `backend/app` registers exactly one router — `GET /health`. `backend/` was **not refactored, not deleted, and keeps its CI job**; no Render/Railway/Fly configuration was added. **Cloud URL/auth readiness required no code change and none was made:** `frontend/src` has no hardcoded `localhost`, no `NEXT_PUBLIC_SITE_URL`, and no `window.location.origin`; `middleware.ts` derives every redirect from `request.nextUrl.clone()`, so localhost, the Vercel URL and a later custom domain all work unchanged; and `server/actions/auth.ts` is pure OTP (`signInWithOtp` → `verifyOtp`) with **no `emailRedirectTo`, no `/auth/callback` route and no `exchangeCodeForSession`**, so redirect-URL misconfiguration cannot break sign-in. That relocates the one real hosted dependency to the **Magic Link email template**: `config.toml`'s `content_path` is local-only, so a hosted project falls back to Supabase's stock link-only template and the six-digit code never arrives — the runbook makes replacing it a required step, alongside **leaving CAPTCHA off** (no client sends a `captchaToken`). **Env contract:** `publicEnvSchema`/`serverEnvSchema` are now exported and `env.test.ts` **enumerates them** (6 new assertions) so a service-role/secret-shaped name under `NEXT_PUBLIC_*` fails the suite instead of shipping inlined into the client bundle; staging sets only `NEXT_PUBLIC_APP_ENV=staging` + the Supabase URL/anon key, and **neither `SUPABASE_SERVICE_ROLE_KEY` nor `AI_SERVICE_URL` is provisioned**. **Supabase:** all **28 migrations verified to apply in order from an empty database**; no historical migration was edited; remote deployment is `db push` only and `db reset` is documented as local-only. **Staging seed:** the three existing seeds produce exactly the world worth inspecting (Cairo Ceramics Showroom / `hana@example.test`, connected distributors, 16 products, 17 RFQs, 14 quotations, 10 orders, 5 projects, technicians/professionals, sales analytics) but are **not idempotent** (fixed UUIDs, no `ON CONFLICT`, direct `auth.users` inserts) and run only under `db reset`; rather than edit the pgTAP/E2E-pinned files, `scripts/build_staging_seed.py` **generates** a one-time loader from the same `config.toml` `sql_paths` list, in one transaction behind a refusal guard. Rehearsed end-to-end locally: reset `--no-seed` → apply → **26 users / 12 orgs** and the full commerce chain; second apply **refused with zero rows written**; apply to an un-migrated database refused with the "push migrations first" message. **Vercel:** Root Directory `frontend` **with "include files outside root" enabled** (the pnpm lockfile/workspace live at the repo root), Next.js auto-detected, default install/build/output, Node 22, `packageManager: pnpm@9.0.0` — **no `vercel.json` needed and none added**. Validated this session: `pnpm install --frozen-lockfile` ✓, frontend typecheck ✓, lint ✓ (0/0), unit **236/236** ✓, production `next build` ✓ (every route `ƒ` dynamic — the build needs env values to parse but no Supabase connectivity), `next start` smoke ✓ (`/api/health` 200; `/auth/sign-in`·`/auth/sign-up`·`/auth/support` 200; `/`·`/b2b`·`/b2b/rfqs`·`/admin`·`/home`·`/onboarding` all 307 to `/auth/sign-in?next=…`), and targeted authenticated Playwright `pilot-landing` on a production build **6 passed / 2 failed** — the two failures are `pilot-landing.spec.ts:65` (en+ar) and are **pre-existing on `main`, not caused by this branch**: `resolveWorkContext` defaults to the Personal context whenever a personal persona exists, and `youssef@example.test` is seeded with `primary_account_type = 'sales'` **and** an active membership, so he lands `/home` while the spec still expects `/b2b`; this branch's diff touches only `.gitignore`, `frontend/.env.example`, `frontend/src/lib/env/{index,env.test}.ts`, `package.json` and docs — none of the landing/workspace/seed code involved. Repository-wide E2E, Lighthouse, pgTAP and the performance gate deliberately **not** run (deployment-only sprint; no schema change). No `.pen` file changed. Branch `chore/staging-deployment-readiness`, PR to `main` open, **not merged**.

> **Current override (2026-08-18, Sprint 15 — VISUAL UAT FIX ROUND 1):** two global defects from real-browser UAT, both fixed at the shared layer, on the same branch and PR #34. **No schema, migration, RLS, seed, query, business-logic, `CardRail`, scrollbar, global-search or profile-menu change** — the database is untouched and no `.pen` file changed. **(1) Arabic numeral localization.** `lib/ui/format.ts` is now the ONE formatting layer and the only `new Intl.` construction site in `src/`: `formatNumber` / `formatCount` / `formatQuantity` / `formatMoney` / `formatCompactMoney` / `formatPercent` / `formatDate` / `formatDateTime` / `formatTime` / `formatMonth` / `formatRelativeTime`, memoized per (tag, options), with the locale tag spelled **`ar-EG-u-nu-arab`** so the numbering system cannot drift between the server's Node, the browser's ICU and CI (the calendar is pinned to `gregory` for the same reason). Three leak paths closed: the shared primitives that printed raw `number` props (`KpiStrip`, `PageHead`/`PageHeader` count pill, `PanelRow`, `StatTiles`, `TabLinks`, `RankedBars`, `Funnel`, and Admin's `AdminHeader`/`StatTile`/`DistList`) now take a **required** `locale` — required rather than defaulted, so the compiler enumerated all **88 call sites**; `createTranslator` no longer coerces numeric interpolation with `String(val)` but formats a `number` for its bound locale while passing a `string` through verbatim (this was the largest single source — `t("execution.order.itemCount", {count})` rendered `1 عنصر`); and the duplicate formatters in `features/commerce/constants.ts`, `products-table.tsx` and `supply-report.tsx` were removed in favour of re-exports and the shared `orderCountLabel`. **Technical identifiers are the explicit exception** and stay Latin in every locale via `formatIdentifier()` — order/RFQ refs, SKUs, UUIDs, emails, URLs. **(2) Compact sidebar contract.** `sidebar-shell.tsx` gates the mode control's label on the **chosen mode** (`mode === "expanded"`) rather than the panel's momentary width; collapsed and expand-on-hover keep the closed control icon-only through every phase of the reveal, the mode names live only inside the menu it opens, and its accessible name now carries the active mode (`"الشريط الجانبي: مصغّر"`). Nav items were already icon-only with no tooltip; hover/focus lights the icon tile. Validated: typecheck ✓, lint ✓ (0/0), unit **295/295** ✓ (29 new: 20 formatter, 3 translator-interpolation, 6 sidebar). Real-browser UAT via real Email-OTP as `rania@example.test` (Distributor, Arabic — ten routes DOM-scanned, **zero** Latin digits in `#main`), `mahmoud@example.test` (Manufacturer, English — zero Arabic-Indic digits), `hana@example.test` (Showroom — all three modes; reveal floats the panel to 240px while the spacer holds 56px, 17 labels, no duplicates, no `role="tooltip"`, no `title`) and `admin@example.test` (Admin console, both locales). The Admin console keeps its fixed labelled aside — it has no compact mode. Full E2E, pgTAP, performance and the persona matrix were deliberately **not** run, per the brief. **PR #34 updated; NOT merged.**

> **Current override (2026-08-16, Sprint 14 — Showroom INTERACTION REFINEMENT pass):** the final interaction/UI pass before manual UAT, on the same branch and the same PR #23. **No migration, no schema, no seed, no analytics, no architecture and no performance work was redone** — the database stays at **28 migrations** and the acceptance workspace stays **Cairo Ceramics Showroom (`hana@example.test`)** with the seeded connected showroom world intact. Supabase's workspace chrome was used as **interaction reference only**; none of its colors, typography, border system or branding was copied, and the Aladdin tokens, light/dark themes, spacing, type scale, accent behavior and component language are unchanged. **(1) Desktop sidebar display modes.** `components/layout/sidebar-shell.tsx` adds **Expanded · Collapsed · Expand on hover**, chosen from a compact footer control whose menu exposes exactly those three, localized EN/AR. They are three presentations of **one** navigation — `allowedNavSections(capabilities)` still produces the items, so grouping, order, capability filtering, icons, active state and RTL mirroring are identical in all three and a collapsed rail renders exactly as many links as an expanded one; labels survive as accessible names plus a tooltip on hover **and** keyboard focus. The structural decision is a **spacer/panel split**: an outer flex child reserves the RESTING width while an absolutely-positioned inner panel carries the VISUAL width, so a hover reveal floats **inward over the page** and the document never reflows (widening a flex child on hover would relayout the whole document on every pointer pass — the brief's "continuously resizing/shifting the body", and the usual source of hover flicker). `start-0` inside the spacer makes the reveal direction fall out of writing direction: rightward in English, leftward in Arabic, inward in both. The mode is persisted in a **cookie, deliberately not `localStorage`** — it decides a WIDTH, so a value only readable after hydration would paint 15rem then snap to 3.5rem; `AppShell` resolves it server-side and the first HTML byte carries the right width (asserted against the raw response). **No database persistence.** **Mobile is untouched** — the modes are `tablet:`-and-up and the bottom bar + More sheet are unchanged. **(2) Horizontal card rails.** One reusable `components/ui/card-rail.tsx`, **no carousel dependency**: `overflow-x:auto` gives trackpad/wheel/touch, CSS scroll-snap keeps stops on card boundaries, controls appear **only on real overflow**, disable at each end, move by whole cards, scroll smoothly (respecting `prefers-reduced-motion`), and an overflowing rail is keyboard-focusable while one that fits adds no tab stop. **RTL is normalized, not assumed** — `scrollLeft` rests at 0 and travels NEGATIVE in RTL, so every read goes through `Math.abs` and every write flips its sign from the active direction. Applied to exactly three dense peer-card groups: the dashboard KPI strip (eight tiles for a buy-and-sell member), the dashboard action ramp, and the Reports analytics strip — where it also retires a documented defect, since a railed card holds its width instead of shrinking and `EGP 1,103,100.00` no longer truncates at laptop width. **Not converted:** data tables, main report charts, forms, and the large operational lists (catalog grid, saved-products grid, directories). Validated this session: frontend typecheck ✓, lint ✓ (0 errors, 0 warnings), unit **230/230** ✓ (14 new across `card-rail` and `sidebar-shell`), targeted Playwright `showroom-interaction` **15 passed / 0 failed / 0 flaky** (7 declared `isMobile` skips) across chromium-desktop 1440x900 and Pixel 5 and regression `showroom-mvp` **24 passed / 0 failed** across both projects, English and Arabic, plus real-browser UAT as `hana@example.test`. The broad audit, the full-repo integration/performance gate, Lighthouse and pgTAP were deliberately **not** run (no schema change; the performance pass is already accepted). No `.pen` file changed. **PR #23 updated; NOT merged.**

> **Current override (2026-08-15, Sprint 14 — Showroom PRODUCT COMPLETENESS pass):** a depth/usability/analytics pass on top of the module structure described below, on the same branch. **Root cause of the "sparse" showroom found:** `app._organization_public_directory()` filters on `is_verified`, and every pilot organization was seeded unverified (every pilot profile `hidden`) purely to keep global `count(*)` pgTAP assertions frozen — so Distributors, Institutions and Technicians were **structurally empty** for the acceptance account regardless of their UI. Two brittle assertions were rescoped to the record under test (`where id = …`), which proves more and unblocks the seed. **Acceptance workspace moved to the real Showroom/Dealer organization, Cairo Ceramics Showroom (`hana@example.test`)**, in both manual UAT and the e2e suite — Org A is a supplier and Org B a design office, so neither exercised the buyer-first IA. The database now has **28 migrations**: `20260817090001_showroom_purchase_analytics` adds the `order_category_spend` `security_invoker` projection (order value resolved to product category through the quotation lines the order was created from — the only honest link, since an order line is a frozen snapshot with no `product_id`; verified to sum to the order total exactly) and **appends** `requester_branch_id` to `order_list` and `branch_id` + `order_total` to `project_list`. Seeds: `seed-pilot.sql` extended (5 verified counterparties, 7 listed professionals, 12 purchase requests / 10 offers / 7 orders worth **EGP 1,103,100** across six months, 5 projects, 8 shortlisted products, a sell-side chain, and 12 local SVG material swatches under `frontend/public/demo/products`), and the showroom sales book split into **`seed-showroom-sales.sql`** (third entry in `config.toml` `sql_paths`) because the e2e global setup truncates the four sales tables — that setup now re-applies the same file, so `db reset` and e2e agree. User-facing **Supplier → Distributor / المورّد → الموزع** across every surface, applied to message VALUES only (keys, `{supplier}` placeholders, route paths, columns and RPC identifiers are internal and unchanged — **no schema terminology migration**); `showroom_dealer`'s Arabic label moved to "معرض / تاجر" to avoid colliding with the new meaning of موزع. Charts are hand-written **server-rendered inline SVG** (`components/ui/charts.tsx` — trend line, donut, ranked bars, funnel; **no new runtime dependency**), backed by a governed categorical palette `--series-1…6` + `--chart-grid` in `tokens.css` (both themes, every value an existing brand primitive), documented in `UI_UX_SYSTEM_GUIDE.md` under a new **Charts** section. Team no longer renders raw capability keys — `capabilityGroups()` maps them to localized work areas (**display only**; authorization is untouched, guarded by `lib/org/roles.test.ts`). Four real defects found in browser review and fixed: `DataTable` clipped columns wider than their container, money in a `StatTile` overflowed the mobile grid by 23px, `Projects` showed an always-empty branch column on the executing tab, and Arabic mixed numeral systems within one row. Validated this session: frontend typecheck ✓, lint ✓ (0 errors, 0 warnings), unit **216/216** ✓, `supabase db reset` ✓ from clean with all three seeds, pgTAP **729/729** ✓ (5 test files reconciled to the enlarged pilot world), targeted Playwright `showroom-mvp` **16 passed / 1 skipped** on chromium-desktop **and** Pixel 5, plus real-browser UAT across all 13 acceptance routes in English and Arabic. Pre-existing failures confirmed against a stashed baseline and **not** caused by this pass: `shared-onboarding.spec.ts:44`, `business-onboarding.spec.ts:56` (a chain of assertions left stale by an earlier onboarding copy rename; three of them repaired here) and `pilot-uat-round-1.spec.ts:64`. Full-repo E2E, Lighthouse and the performance gate deliberately **not** re-run — the performance pass is already accepted. No `.pen` file changed. **PR #23 updated; NOT merged.**

> **Current override (2026-08-15, Sprint 14 — Showroom MVP Completeness):** `main` is at `678ba32` (PR #22 merged). The database now has **27 migrations** — `20260816090001_showroom_saved_products` adds `public.saved_products` (organization-owned shortlist, PK `(organization_id, product_id)`, RLS scoped to `app.is_org_member`, no direct DML grant), the `save_product` / `unsave_product` security-definer RPCs, the `saved_product_list` `security_invoker` view, and the `persona` column on `app._profile_public_directory()` + `public.profile_public_directory` (a DROP+CREATE, so the full ACL is reasserted — omitting the GRANT made the directory 42501 for every caller, caught by a browser run). Saving is deliberately **not audited**: a private shortlisting act has no lifecycle, counterparty or money attached, so the audit action allow-list is untouched. Validated this session: frontend typecheck ✓, lint ✓ (0 errors, 0 warnings), unit **208/208** ✓ (incl. the rewritten `lib/nav/modules.test.ts` and the bilingual parity gate), `supabase db reset` ✓ from clean with both seeds, pgTAP **729/729** ✓ across 29 files. Targeted Playwright (`showroom-mvp` + `orders-projects`): **21 passed / 0 failed / 0 retries** on desktop (1440×900) **and** Pixel 5, English **and** Arabic — all twelve showroom routes render with a title, no console errors and no horizontal overflow; grouped rail; mobile bar + More sheet reaching every module; perspective tabs; supplier→catalog hand-off; save→shortlist→unsave round trip; RTL flip; and a no-Latin-leak check over the Arabic nav and new headings. **pgTAP must be run from a clean reset** — after a Playwright session, `14_write_path_security_review` #73 and `16_sales_activities_followups` report failures caused by E2E leftovers, not defects. Two `sales.spec.ts` failures (language-switch, branch-limited scope) are **pre-existing on `main`**, confirmed by baseline run. Repository-wide E2E, Lighthouse and the full persona matrix deliberately **not** run — this is not the final Integration Gate. No `.pen` file changed.

> **Current override (2026-08-15, Sprint 13 — Personal Experience + Sales Affiliation + Type Separation):** `main` is at `e7fc5e0` (PR #21 merged). The database now has **26 migrations** — `20260815090001_persona_organization_type_separation` (two disjoint types `public.persona_type` / `public.organization_type` replacing the shared `public.account_type`, which is **dropped**; four columns retyped; `interior_designer`/`engineer` → `design_office` and `contractor` → `contractor_company` for the two organizations whose classification shared a persona spelling; `onboarding_progress.selected_account_type` split into `selected_persona` + `selected_org_type`; every dependent function/view recreated; `apply_account_upgrade` fixed to accept the NULL starting persona Sprint 12 made normal) and `20260815090002_showroom_affiliation` (`organization_join_requests` + `organization_referrals`; `app.membership_grant_sales` as the single trusted affiliation-activation path; showroom directory search over the approved public columns; owner/manager approve+reject under the existing `org.members.manage`; platform referral review that prefers linking over creating; write-once `organizations.source` / `.referred_by_user_id` provenance). Validated this session: frontend typecheck ✓, lint ✓ (0 errors, 0 warnings), unit **204/204** ✓, bilingual parity gate ✓; `supabase db reset` ✓ from clean with both seeds, pgTAP **729/729** ✓ across 29 files (79 new). Targeted production Playwright: **9 passed / 0 failed, no retries** on desktop (all ten required journeys — Consumer home, Engineer home, Salesperson-without-showroom, existing-showroom request + rejection + approval, missing-showroom referral + Admin approval, work-context restoration, persona-never-decides-landing, Arabic RTL, locale switching), and on **mobile (Pixel 5)** the same nine journeys ran with **8 passed / 1 flaky** — journey 4 (existing-showroom request → rejection → approval, four OTP sign-ins) timed out once at the decline step under the slower emulation and passed on retry #1; Playwright labels it flaky rather than hiding it, and the run exits 0. The mobile pass also caught and fixed a real 2px horizontal-overflow defect on both personal homes at 393px. Repository-wide E2E, Lighthouse and the full persona matrix deliberately **not** run — this is not the final Integration Gate. No `.pen` file changed.

Always reflects the current live engineering state of the project. Overwrite each session with verified values.

| Field | Value |
|---|---|
| **Current Sprint** | **Sprint 3 — B2B Sales Domain Foundation** (Phase 2) |
| **Current Epic** | B2B Sales Operating Workflow (customers, leads, pipeline, activities, follow-ups) on the tenant spine |
| **Current Feature** | Tenant-owned sales schema + scope RLS + constrained sales RPCs + audit + dashboard read-models + server-only helpers |
| **Current UI Status** | **B2B sales workspace with edit depth (Sprint 5):** Sprint-4 sign-in + workspace, plus real customer/lead/follow-up **edit** flows (trusted RPCs), richer customer detail (add-activity/add-follow-up/follow-up lists), an accessible confirmation dialog for terminal actions, and a local Playwright E2E foundation. Arabic-first RTL + EN + light/dark; optimistic lead concurrency; localized errors. Wired to real RLS/RPCs (no mock core data). |
| **Current Backend Status** | FastAPI scaffold — `GET /health` only; **no product endpoints**. No backend change in Sprint 3 (sales write paths are Next.js server actions per ADR-0001). |
| **Current Database Status** | **11 migrations** (Sprint 4.2 adds `20260805100000_public_directory_invoker_hardening`); Phase 1 identity/tenancy + Sprint 2/2.1 write paths + **Sprint 3 sales domain** (`customers`, `leads`, `sales_activities`, `follow_up_tasks`; 13 sales workflow RPCs; 5 read-model views; composite-FK tenant safety; scope RLS). All 27 public workflow RPCs are postgres-owned `security definer` (`search_path=""`), executable only by `authenticated`; base tables SELECT-only for client/service roles. **Sprint 4.2:** +2 internal `app._*_public_directory()` definer readers backing the hardened `security_invoker` directory views (migration `20260805100000`). **Sprint 5.1:** `20260805110000_sales_edit_concurrency` adds edit-path optimistic concurrency + explicit `p_clear_*` field-clearing. **Sprint 6:** **13 migrations** — `20260806090001_sales_ownership_and_realtime` adds two ownership RPCs (`set_customer_ownership`, `set_lead_source_branch`; `security definer`, `authenticated`-only, version/updated_at-guarded, strand-rejecting, audited via new actions `customer.reassigned`/`lead.details_changed`) and publishes **exactly** `leads`+`follow_up_tasks` to `supabase_realtime` (RLS-enforced Postgres Changes; no identity/PII table published). **416 pgTAP** assertions across 19 files (two clean cycles). |
| **Current Design System Version** | **1.0.0** (`DESIGN.md` / `design/tokens/*`) |
| **Current Documentation Version** | Technical spec **1.0.0** (Phase 0.7); engineering standards **1.0.0** (Phase 0.8); governance/planning **1.0.0** (Phase 0.9 — ADR-0006, ROADMAP, BACKLOG, TECHNICAL_DEBT, DOCUMENTATION_STATUS, DECISION_LOG); docs index **1.0.0** |
| **Current Deployment Status** | **not deployed — repository-side STAGING readiness complete, awaiting owner cloud setup.** No Vercel/Supabase cloud project is connected yet and there is still **no CD**. The confirmed first-staging runtime is **Vercel + Supabase Cloud only**; **FastAPI is NOT required** (no `fetch(` in `frontend/src`, `parseServerEnv`/`AI_SERVICE_URL` unread, `backend/app` exposes only `GET /health`) and is deliberately not deployed. Owner steps are in [`staging-deployment-runbook.md`](./staging-deployment-runbook.md). A minimum **PR-validation CI** workflow (`.github/workflows/ci.yml`: `frontend`/`backend`/`docs`) is present (must run once, then be selected as required checks in branch protection); repository published to GitHub (`origin`) |

## Git & branch

- **Baseline:** `main` @ `cd7a0ba3c6abf858bd7d55b5a8171630a239cd7b` — PR #41 (agent workflow conventions) merged, on top of PR #40 (Installer/Technician Pilot, `717a156`) merged just before it.
- **Current work branch:** `chore/staging-readiness-phase0` — Phase 0E documentation/tooling reconciliation (this session): `RUNTIME_STATE.md`/`AGENT_WORK_LOG.md`/the staging runbook/the demo-account manifest, the canonical hosted-verifier rewrite, the isolated-rehearsal Storage fast-fail fix, and the staging-to-launch completion order. Branched from `main` @ `cd7a0ba`. **Not yet merged.**
- **Prior branch:** `chore/agent-skills-setup` (merged, PR #41) — the `docs/agents/*` Wayfinder/triage conventions and the `CLAUDE.md` section pointing at them, plus an author-identity fix (a repository-local Git identity that resolved to no GitHub account, causing Vercel to reject the deployment) — see [Migration safety protocol](staging-deployment-runbook.md#migration-safety-protocol).
- **Prior branch:** `feature/installer-pilot` (merged, PR #40) — the Installer/Technician Pilot, FINAL MILESTONE GATE recorded above.
- **Remote:** `origin` → `https://github.com/hmohamed080/aladdin.git` (push preserves full history; no squash, no force). All work merges into `main` via PR; direct pushes to `main` are prohibited.
- **Hosted staging:** Supabase project `aladdin-staging` (ref `kkpkgjrweysgvhvkhzun`) — reconciled to full local/hosted migration parity in Phase 0/0B/0C/0D of this same effort (was 35/56 before). Re-check parity with `supabase migration list --linked` rather than trusting a count recorded here — see [Database & migration state](#database--migration-state) below.

> HEAD moves with each commit; this file trails HEAD by its own commit. Re-derive live values with the [resume commands](#exact-resume-commands) below rather than trusting a pasted hash.

## Architecture state

- **Foundation:** scaffolded and validated. Modular monolith per ADR-0001 (Next.js + Supabase + specialized FastAPI + workers).
- **Python data access:** `supabase-py` (ADR-0005); SQLAlchemy deferred/removed; Alembic excluded.
- **No product features, product tables, or production connections exist.**
- **MVP technical blueprint:** authored under [`../technical/`](../technical/) (Phase 0.7) — system overview, domain model, database design, ERD, storage, RLS, permissions, API contracts, jobs, events, state machines, validation, integrations, future scope. Specification only; open decisions marked `⚑ OPEN`.

## Design system state

- **Version `1.0.0`** — approved, hardened, pre-feature. North star: **"The Aperture."**
- **Authority chain:** `PRODUCT_DIRECTION_GUIDE.md` → `DESIGN.md` → `design/tokens/*.json` → `UI-UX/UI_UX_SYSTEM_GUIDE.md` → `design.pen` → frontend code.
- **Canonical machine tokens:** `design/tokens/{colors,typography,spacing,radii,shadows,motion,breakpoints,z-index}.json` (+ README). Governance: `design/GOVERNANCE.md`; changelog: `design/CHANGELOG.md`; inventory: `design/COMPONENT_INVENTORY.md`; icons: `design/icons/README.md`.
- **Frontend implementation:** `frontend/src/styles/tokens.css` (primitives + light/dark semantics + motion + z-index), `frontend/tailwind.config.ts` (semantic/brand colors, type roles, spacing, radii, shadows, motion, z-index, canonical `tablet`/`desktop`/`wide` screens), `frontend/src/app/globals.css` (base + `prefers-reduced-motion`), `frontend/src/app/layout.tsx` (four self-hosted fonts).
- **The workspace shell is canonical as of 2026-08-26.** `--shell` (#24384D, an architectural blue) is the sidebar's material; `--workspace-mesh*` + `--workspace-pool-*` are the light cool-mineral atmosphere the page is composed on. Two materials, deliberately different lightness, with the atmosphere's seam pool carrying the SIDEBAR's own hue — that one token is what makes the two read as one transition. `UI-UX/UI_UX_SYSTEM_GUIDE.md` § *Workspace Shell & Surface Language* is the policy record.
- **Removed as superseded:** the `--frame*` family and the `--body-veil*` alpha ramp (nothing paints that plane any more), the `frame` Tailwind colour group, the three dead `--navy` *surface* entries (`--navy-air`/`--navy-edge` survive as tint sources only, never surfaces), and the `data-shell-palette="ink"` A/B proposal — **the shell palette is settled and neither candidate won.**
- **`design/tokens/colors.json` has KNOWN PRE-EXISTING DRIFT** (older than this session, now recorded in a `knownDrift` block in the file): it still names Basalt as the dark canvas/surface ramp, while the implementation moved the dark ground to the neutral Carbon ramp several passes ago. The shell/workspace family added on 2026-08-26 IS current; the dark ramp entries are not. For the dark theme, `frontend/src/styles/tokens.css` is ahead of the canonical file. Reconciling it is its own task.
- **Defect fixed in an earlier session:** dark-theme `--primary` referenced an undefined `--lime` → corrected to `--on-dark`.
- **Components implemented:** none yet — inventory entries are `Proposed`/`Draft`. Icon library (Lucide) decided but not installed. PDF/Arabic font strategy is an open item.

## Implemented routes

- **Frontend (Next.js):** `/` (`src/app/page.tsx`) · `/api/health` (`src/app/api/health/route.ts`) — scaffold only.
- **Backend (FastAPI):** `GET /health` (`app/api/v1/health.py`) — scaffold only.

## Auth state

Passwordless model (WhatsApp/Email OTP) is specified; **no auth UI/OTP/session handling wired yet** (explicitly out of Phase 1 scope). The **identity backbone** now exists: a `security definer` trigger `app.handle_new_user()` on `auth.users` bootstraps the canonical `public.users` + `public.profiles` rows atomically (no client-side profile creation; duplicate base identity is structurally impossible). Backend JWT verification for FastAPI is still a later item.

## Database & migration state

**Migration count and hosted parity drift constantly — check them live, never trust a number written in this file:**

```bash
find supabase/migrations -maxdepth 1 -name "*.sql" -type f | wc -l   # local total
supabase migration list --linked                                     # local vs. hosted aladdin-staging, per-migration
supabase db push --linked --dry-run                                  # exact pending list, nothing applied
```

As of Phase 0D of this effort (2026-09-07), hosted `aladdin-staging` was pushed to full parity with the local migration set (was 35/56 before that push closed the gap found in Phase 0). Treat that as a point-in-time fact, not a standing guarantee — re-run the commands above before relying on it.

The bulleted list below is a **historical record of the first 7 migrations only** (Sprint 1–2.1), preserved for what each one specifically added — it has not been extended as the schema grew far past that, and is not a current total.

- **Migrations (first 7, historical):**
  - `20260729000000_extensions.sql` — `pgcrypto`, `pg_trgm`, `vector`/pgvector, `postgis` (in the `extensions` schema).
  - `20260802090001_identity_core.sql` — `app` helper schema + `set_updated_at`; enums (`account_type`, `platform_role`, `contact_channel`, `user_status`, `public_profile_status`); `users`, `profiles` (incl. server-controlled `public_profile_status`), `contacts`; profile-bootstrap trigger; identity RLS + grants (`primary_account_type` server-controlled).
  - `20260802090002_organizations_tenancy.sql` — enums (`org_status`, `membership_status`); `organizations`, `branches`, `memberships`, `membership_capabilities`, `membership_branch_access`, `platform_role_grants`; tenancy helpers (`current_org_ids`, `is_org_member`, `has_capability`, `current_branch_ids`, `is_platform`); RLS + grants.
  - `20260802090003_audit_foundation.sql` — append-only `audit_log` (immutability trigger; service-role insert; admin read).
  - `20260803090001_verification_and_upgrade.sql` **(Sprint 2)** — enums (`verification_subject`/`verification_type`/`verification_status`); `verifications` + `verification_documents`; internal `app.record_audit_event()`; account-upgrade RPCs (`request_account_upgrade` self-service; `review_start`/`review_request_changes`/`review_reject`/`review_approve`; `apply_account_upgrade`; `set_profile_hidden`); widened audit action allow-list; RLS + grants.
  - `20260803090002_membership_branch_write_paths.sql` **(Sprint 2)** — membership RPCs (`membership_invite`/`activate`/`set_capabilities`/`suspend`/`revoke`, `app.assert_not_last_owner`) + branch RPCs (`branch_assign`/`unassign`).
  - `20260804090001_write_path_security_hardening.sql` **(Sprint 2.1)** — revokes direct privileged/service-role and membership-table DML; verification consistency/immutability/sticky-reviewer/expiry/resubmission guards; stable organization locking; hardened membership/capability/branch RPCs; structural branch tenant trigger; exact ACL reassertion.
- **Public discovery:** curated views `organization_public_directory` / `profile_public_directory` expose only approved columns; base tables are private (Sprint 1.1 B1). Professional discovery requires server-controlled `profiles.public_profile_status='listed'` (Sprint 1.2) — a professional account type alone is not enough; `users.primary_account_type` is server-controlled (not client-updatable).
- **RLS + privileges:** enabled with explicit policies on every table. On the ten reviewed base tables, `anon` has no privilege; `authenticated`/`service_role` have SELECT only, except safe column updates (`users.locale` for both; self-profile display columns for `authenticated`). No application role has direct privileged identity, verification, membership, capability, assignment, platform-role, or audit DML. Covered by **254 pgTAP** assertions and two race scripts in `supabase-rls`.
- **Seed:** synthetic local fixtures (2 orgs, 3 branches, 5 users incl. a branch-limited member and a platform admin) in `supabase/seed.sql` — clearly marked synthetic; no real data.
- **Generated types:** `frontend/src/types/database.types.ts` (from the local schema).
- **Schema source of truth:** `supabase/migrations/*.sql` only (ADR-0002). Design decisions: [ADR-0007](../decisions/ADR-0007-identity-and-tenancy-model.md).

## Engagement state — Notifications, Chat, `message.sent` (2026-08-23)

Branch `feature/engagement-notifications-points-core` — **merged to `main` (PR #35)**, together with the subsequent governance cleanup (PR #36 @ `f975c38`). **Points has no schema and no data**; its contract is now specified in [`points-core.md`](../database/points-core.md) and awaits product review — nothing below changed.

**Migrations (5, all applied and green against a clean `supabase db reset`):**

| Migration | What it adds |
|---|---|
| `20260822090001_notifications_core.sql` | `public.notifications`; recipient-only RLS (`recipient_user_id = auth.uid()`, no org-wide and no platform read path); three indexes; internal `app.notify` / `app.notify_org`; `mark_notification_read` / `mark_all_notifications_read` |
| `20260822090002_notifications_event_wiring.sql` | 15 `app.notify_org` emissions across 13 existing commerce/verification RPCs — no new call sites, each beside an existing `app.record_audit_event` in the same transaction |
| `20260823090001_chat_core.sql` | `public.conversations`, `public.messages`, `public.conversation_read_state`; party-derived RLS; `open_conversation` / `send_message` / `mark_conversation_read`; `app.can_participate`, `app.conversation_parties` (both internal-only) |
| `20260823090002_chat_message_notifications.sql` | `ck_notifications_event_type_known` gains `message.sent`; `send_message` emits one notice to the opposite party |
| `20260823090003_message_sent_no_owner_fallback.sql` | `app.notify_org` gains `p_allow_owner_fallback` (default `true`); `send_message` passes `false` |

**Model, in one line each.** A notification belongs to a **person** — `organization_id` is context and must never reach a `USING` clause. A conversation is a property of a **transaction** — it is anchored to an `rfq`, `quotation` or `order`, both party organizations are derived from that record, and **no RPC accepts an organization id**. Chat access is `active membership + conversation.participate` in one of the two party orgs, so a colleague holding the capability reads the whole thread; there is no participant list and no way to start a conversation with a person.

**`message.sent`** is emitted by `send_message` in the same transaction as the message insert, to the **opposite** party only, via `app.notify_org` with `conversation.participate`. It deep-links to the underlying record, carries `counterparty_name` and **never the message body**, and is the one event with the `org.manage` owner fallback **disabled** — an owner without the capability cannot open the thread, so is never told one exists. Where the counterparty has no holder, nobody is notified and the message still persists. No dedupe, grouping or digest in the Pilot (chat-core.md Q6, decided).

**Application / UI.** Notifications: one `notification-list` serving the header panel and the supply dashboard, real counted badge, `router.refresh()` reconciliation. Chat: caller-scoped query layer (`server/queries/chat.ts`), RPC-only mutation layer (`server/actions/chat.ts`), view models, a bounded recent conversation list and the thread **inside the existing header Chat panel** — there is deliberately **no `/chat` route** — plus one entry point each on the RFQ, quotation and order detail pages. `project` is not a chat subject; a project uses its parent order's conversation.

**Deliberately absent:** Realtime (no table joined `supabase_realtime`), Points, attachments, message edit/delete, reactions, typing, presence, read receipts, notification preferences, and any consumer/personal DM model.

**Verification (2026-08-23).** pgTAP against a clean reset: `31_notifications_core_test` 38/38 · `32_notifications_event_emission_test` 50/50 · `33_chat_core_test` 106/106 · `34_chat_message_notifications_test` 46/46 — **240 assertions, 0 failures**. Frontend targeted suites green; `tsc --noEmit` and `eslint .` clean. Chat UI reviewed in a real browser through the real Email-OTP path against a production build (both parties, send, persistence after reload, unread badge reconciliation, AR RTL + EN LTR, light + dark, 393 px).

> **Scope note.** This section was reconciled on 2026-08-23 for the engagement increment only. Several sections above it (`Implemented routes`, `Auth state`, the `Migrations (7)` inventory, `Deployment state`) predate Sprint 2 and are **known stale** — the repository now has **35 migrations** and **35 pgTAP suites**, and a Vercel project (`aladdin-staging`) is connected and deploying this branch. Refreshing those is a separate pass and was deliberately not attempted here.


## Running services

None running as part of this session. Local dev is manual:

- Frontend dev → `http://localhost:3000`
- Backend API → `http://localhost:8000` (`/health`)
- Supabase local stack → Docker — started, validated (reset ×2 + lint + extension inspection), and **stopped** this session (not left running).

## Deployment state

None provisioned. No Vercel or Supabase cloud project connected, and no CI/CD pipeline. Targets are decided ([ADR-0009](../decisions/ADR-0009-vercel-services-deployment.md) — **Vercel Services** for both `frontend/` and `backend/`, plus Supabase Cloud) and the repository-side definition exists (root `vercel.json`, Node-runtime middleware, `.vercel/` ignored), but nothing has been deployed. Worker host intentionally undecided.

## Environment state

- `frontend/.env.example` and `backend/.env.example` present; **no real `.env` committed** (correct).
- Config is validated per service (`frontend/src/lib/env/`, `backend/app/config.py`); fail-fast in staging/production.
- Toolchain: `uv` at `…/pythoncore-3.14-64/Scripts/uv` (add to PATH); backend uses uv-managed **Python 3.12** (system Python is 3.14). Supabase CLI via `pnpm exec supabase`.

## Current blockers

- **None.** The previously environment-blocked network checks are now **executed and passing** (2026-08-01): the backend Docker image builds/runs (non-root, healthy `/health`), and the Supabase local stack starts, resets (×2), and lints cleanly with the extensions migration applied. See *Infrastructure validation status* below.
- **Residual environment note (not a code defect):** `ghcr.io` still shows intermittent TLS-handshake timeouts that **slow** (no longer block) multi-image pulls; retries succeed. Docker Hub and `public.ecr.aws` are reachable.

## Known warnings (benign)

- Frontend: pnpm peer-dep warning (`unrs-resolver` / `@emnapi`).
- Backend: `StarletteDeprecationWarning` from `fastapi.testclient` under pytest. No functional impact.

## Active files (this session)

- Private visual source: `UI-UX/design.pen` — 8 top-level groups, 207 product screens, 0 generic missing placeholders, 48 explicitly classified remaining gaps, and updated `00I` coverage.
- Approved design record: root `DESIGN.md` — The Aperture concept, exact brand/token values, typography, component defaults, and usage rules.
- Frontend token bridge: `frontend/src/styles/tokens.css`, `frontend/tailwind.config.ts`, `frontend/src/app/globals.css`, and `frontend/src/app/layout.tsx`.
- Product/UI memory: root `PRODUCT.md` and `UI-UX/UI_UX_SYSTEM_GUIDE.md` now record the approved identity and artifact-authority chain.
- Local tooling sidecar: `.impeccable/design.json` is synchronized but remains intentionally ignored; `DESIGN.md` is the versioned durable record.
- Operations memory: `docs/operations/AGENT_WORK_LOG.md` and this file.
- **Design-fidelity harness (not a gate, and not part of runtime rendering):** `frontend/design-lab/` — `session.mjs` caches a signed-in cookie jar so a visual loop does not pay the OTP round trip every run; `shots.spec.ts` photographs the supply dashboard against the approved reference; **`matrix.spec.ts`** captures the account matrix (six identities × EN/AR × light/dark × desktop/phone) into `design-lab-shots/<SHOT_OUT>/`; **`regress.mjs`** diffs two such runs pixel-wise (decoding both PNGs in a browser canvas — deliberately no new image dependency); **`where.mjs`** profiles *where* two shots differ when a percentage alone is ambiguous. Captured shots stay gitignored and are reproducible from the harness. **Trap:** the reduced-motion spec reports a vacuous single-position pass on a cold dev server, because its 900ms sample window closes while Next is still compiling the route — run it twice.

## Design validation status (2026-08-01)

- `design.pen`: 8 top-level groups; 0 top-level overlaps; 0 organizational sibling overlaps.
- 120 original product screens preserved; 87 copied variants added, for 207 product screens total.
- 0 generic `MISSING —` placeholders remain; 48 gaps are explicitly Partial, Blocked, Responsive Decision, Unresolved, or Not Required.
- Known inherited source-screen warnings remain untouched; copied variants reproduce those source conditions where applicable.
- Root `PRODUCT.md` and `UI_UX_SYSTEM_GUIDE.md` encode the permanent governance rule and the approved Aperture identity.
- Frontend primitives and light/dark semantic aliases mirror `DESIGN.md`; Impeccable detector returned 0 findings.
- Semantic normal-size text clears WCAG AA in both themes (minimum measured ratios: light 4.76:1; dark 5.40:1).

## Infrastructure validation status (2026-08-01 — Docker + Supabase gate)

- **Docker — PASSED:** server 29.6.2; `docker build --no-cache -t aladdin-backend-foundation ./backend` ✅. Image: Python **3.12.13**, user **appuser (uid 10001)**, HEALTHCHECK **healthy**; `docker run` → `curl --fail /health` **200 `{"status":"ok","service":"backend","env":"local"}`**; process **uid 10001**. No `.env`/`.pen`/PDF/customer-data/`.git`/app-logs (only base-image `apt/dpkg` logs); **no Alembic, no SQLAlchemy**. Test container removed.
- **Supabase — PASSED:** `start` ✅ (db/kong-API/auth/storage/realtime/studio healthy; imgproxy+pooler disabled in config; `vector` log-router flaps benignly). `db reset` ✅ ×2 (repeatable, no drift). `db lint` ✅ ×2 (all findings in bundled `extensions.*` PostGIS/pgcrypto functions; **zero** in our migration or `public`).
- **Extensions:** pgcrypto 1.3 · pg_trgm 1.6 · vector 0.8.2 · postgis 3.3.7 — all in the `extensions` schema. **0 product tables in `public`.** Applied migration: `20260729000000`.
- **Cleanup:** `supabase stop` ✅; backend test container removed; no repo artifact added. This gate modified **no `.pen` file**; the canonical `design.pen` changed on disk only via a concurrent design-agent flush (gitignored — outside the git tree, no merge impact).

## Validation status (2026-08-01 brand-token extraction)

- **Frontend — GREEN:** TypeScript ✅ · ESLint ✅ · Vitest 3 passed ✅ · Next.js 15.5.22 production build ✅.
- **Generated routes:** `/`, `/_not-found`, `/api/health`.
- **Repository checks:** `git diff --check` ✅; 154 internal Markdown links checked with 0 broken; no dependency or lockfile change.
- **Tooling note:** Codex's pnpm wrapper required a one-time locked dependency relink after its bundled runtime changed; validation ran successfully through the restored local binaries.

## Validation status (2026-07-30 foundation review)

- **Frontend — GREEN (fully re-run):** `pnpm install --frozen-lockfile`, `typecheck`, `lint`, `test` (3 passed), and `build` (production build succeeds; routes `/`, `/_not-found`, `/api/health`).
- **Backend — GREEN (fully re-run):** `uv sync --frozen`, `ruff check` (clean), `pytest` (3 passed). Fail-fast verified (staging + missing secrets → `ValidationError`); `/health` → `200 {"status":"ok"}`.
- **Docker image build — PASSED (2026-08-01):** `docker build --no-cache` ✅; runtime Python 3.12.13, non-root appuser (uid 10001), HEALTHCHECK healthy, `/health` → 200; no `.env`/`.pen`/SQLAlchemy/Alembic in image. See *Infrastructure validation status*.
- **Supabase full stack — PASSED (2026-08-01):** `start` ✅, `db reset` ✅ ×2 (repeatable, no drift), `db lint` ✅ (findings only in bundled `extensions.*`); extensions installed in the `extensions` schema; 0 product tables.

## Phase 1 validation status (2026-08-03 — Sprint 2.1 independent review)

- **Supabase — GREEN:** two fully completed clean cycles — all **7 migrations** + seed apply from clean state; `db lint --schema public,app` has no findings; `supabase test db` is **254/254 PASS** across 14 files on both cycles. Two-session last-owner race PASS (second session blocked ≈2.74–2.80 s; one owner) and conflicting-approval race PASS (second blocked ≈2.70–2.71 s; one immutable approval/audit).
- **Catalog/behavior verified:** 14 workflow RPCs are postgres-owned, volatile, `security definer`, pinned `search_path=""`, executable by `authenticated` only; four internal helpers are postgres-only. Exact table/column grants prove no direct application-role privileged or membership DML. Service-role account-type update and audit spoof insert are denied. Audit failure rolls back account type and `applied_at`. Cross-subject/expired/stale/self approvals are denied; needs-more-info resubmission requires a fresh review claim.
- **Sprint 1.x hardening intact:** default `TRUNCATE` stripped; server-controlled `primary_account_type`/`public_profile_status`; public views expose only approved columns; single-source branch authority.
- **Frontend — GREEN:** frozen install · typecheck · lint · **7 tests** · production build. Server-action modules import `server-only`, preserve the caller client/JWT, use no service-role client, propagate errors, and validate UUID RPC results.
- **Backend — GREEN:** `uv sync --frozen` · `ruff` (clean) · `pytest` (**10 passed**). No backend helper added — the write paths are Next.js server actions, not the FastAPI AI service (ADR-0001).
- **CI:** existing `supabase-rls` workflow (not duplicated) runs reset/lint/254 pgTAP, both race scripts, then repeat reset+pgTAP. Required checks remain `frontend`, `backend`, `docs`, `supabase-rls`.
- **No `.pen` file modified.** No service-role key in client code. No duplicate base profile/identity possible.

## Deferred validation / follow-ups

- JWT custom-claim optimization for the `app` helper functions (ADR-0007 D1; TECHNICAL_DEBT).
- Org-visible audit scope; org-creation anti-abuse cap; storage-bucket creation (deferred to the feature that uploads).
- Platform-role administration remains a reviewed migration/DBA owner transaction until a constrained audited grant/revoke RPC is approved.
- `expires_at` is enforced at apply time; scheduled materialization of status=`expired` awaits the jobs feature.

## Next planned work

**Staging-to-launch completion order, recorded 2026-09-07** — see [`PRODUCT_DIRECTION_GUIDE.md`](../product/PRODUCT_DIRECTION_GUIDE.md#staging-to-launch-completion-order-approved-2026-09-07) for the full 11-item order and the *Admin Control Requirements* backlog convention it establishes. In short: staging readiness (this Phase 0 effort — done) → non-admin account review starting with **Hana Mansour** → cross-account journeys → Landing Page/public surfaces → registration/onboarding/identity/auth → a dedicated auth-and-identity-security hardening pass → a global UI/UX audit → a full application-security audit → remaining product features (incl. Full Chat) → **Platform Admin last** → the final release gate.

**Immediately next: merge `chore/staging-readiness-phase0` (this session's PR), then begin interactive review of Hana Mansour** (`hana-showroom-owner` in [`staging-demo-accounts.md`](staging-demo-accounts.md)) — not Platform Admin, which this order deliberately holds until item 10.

The **Installer/Technician account/persona** milestone is **complete end-to-end** and merged (PR #40) — see the FINAL INSTALLER/TECHNICIAN MILESTONE GATE override above for the full gate detail: Jobs, Work, Portfolio and Certificates, Reviews, Network, Referrals, Points and Settings are all real, RLS-enforced, and gate-verified. **Next Pilot *feature* milestone (item 9 of the completion order, not next in sequence): Full Chat / Realtime** — not started; no `/chat` route, no participant list, no attachments, no Realtime subscription exists for the Installer surface.

> The numbered items below predate Sprint 2 and are **known stale**, like several sections above; they were deliberately not rewritten by this increment.

1. Update PR #4 from `feature/account-upgrade-verification`; require `frontend`, `backend`, `docs`, and `supabase-rls`; do not merge until all four are green.
2. After explicit merge authorization, close Phase 1 documentation/milestone state. Do not begin another sprint from this review task.

## Exact resume commands

```bash
# Re-derive live git state
git branch --show-current
git rev-parse HEAD
git rev-list --count main..HEAD
git status --short

# Backend (uv-managed Python 3.12; ensure uv on PATH)
export PATH="$PATH:/c/Users/h0moh/AppData/Local/Python/pythoncore-3.14-64/Scripts"  # bash
cd backend && uv sync --python 3.12 && uv run ruff check . && uv run pytest && cd ..

# Frontend
pnpm --filter frontend typecheck && pnpm --filter frontend lint && pnpm --filter frontend test

# Supabase (needs Docker)
pnpm exec supabase start && pnpm exec supabase db reset
```


## Verified local Showroom review — 2026-10-14

Worktree: aladdin-wt-showroom-auth; branch feat/showroom-auth, based on origin/main c7963c9. Development preview remains http://localhost:3341, isolated local Supabase API http://127.0.0.1:63321 / database 63322. Canonical routes: /showroom/sign-in, /showroom/sign-up, /onboarding/business. UI approved; final draft PR packaging authorized, no merge/deployment. Original checkout's 14 baseline file hashes and feature/auth-password-preview branch are unchanged. Four task migrations applied only locally; temporary config/build-generated tracked files restored. Full frontend 2793 passed/13 skipped; final focused auth232 passed; browser24 passed; sequential task pgTAP116 passed; production build/typecheck passed; lint0errors/1oldwarning. Earlier full DB3794 passed; latest full DB polluted by retained browser fixtures failed21 assertions across6files/abortedplans. Native GoTrue bypasses the extra application phone quota: DRAFT/MERGE-BLOCKED pending provider-wide mitigation. Free plan hook limitation and production impact remain open. [Full report](../frontend/showroom-business-onboarding.md), [approved legacy policy](../decisions/ADR-0015-showroom-address-selling-rollout.md). Never run the historical reset commands above against this preview stack as part of this task.

Final independent review addendum: fixed quotation acceptance eligibility with RFQ-preservation/rejection tests (task pgTAP now119/119), corrected shared auth comments and CTA20px/700contrast. Direct business contact RPC validates only E.164 shape: rolled-back invalid-national-pattern diagnostic confirmed a second merge blocker. Both blockers are explicit in the draft report. Auth focused rerun114/114 passed. Original checkout remains untouched.
Additional post-review journey rerun incomplete: Docker exec/diagnostic stalled; only task acceptance worker/server3340 stopped. Prior24/24fullbrowser pass remains evidence; latesttaskDB119/119passed. New external untracked frontend/e2e/auth-captcha.spec.ts preserved and excluded. Worktree is not entirely clean; do not remove. User preview3341 retained, no Docker restart/other server interruption.

PR opened and verified: [#84](https://github.com/hmohamed080/aladdin/pull/84), OPEN/DRAFT, feat/showroom-auth → main. Implementation/review commit4ae03891ac5b7f62dab653ff244218175cea4b44 is pushed; final documentation records this PR separately. No merge/deployment. Main remains c7963c9. Both preview auth URLs returned HTTP200 after push; local API63321 verified without printing keys. Final contrast/layout2/2passed after strict TypeScript fix. Original14baseline hashes unchanged, original branch feature/auth-password-preview retained. The external untracked captcha test remains untouched/excluded.

# PR #84 concurrent-work safety and independent blockers — 2026-10-14

Still `feat/showroom-auth` in `aladdin-wt-showroom-auth`, PR #84 Draft. External CAPTCHA changes in `frontend/.env.example`, `docs/frontend/auth-captcha.md`, `frontend/e2e/auth-captcha.spec.ts`, `account-registration.spec.ts`, `auth-password-preview.spec.ts`, `helpers/auth.ts`, and `installer-phone-auth.spec.ts` are preserved and excluded. No checkout switch, new branch/worktree, restart or cleanup. Original checkout has external authentication changes too; the reviewer does not own or modify it.

Independent follow-up: preserve old RPC signatures and add v2; generated private country metadata and contact triggers; enforce current approval on legacy sellers. Local policy check and typecheck pass; focused onboarding tests59/59. New clean local database `showroom_acceptance84_clean` in the task's existing own Supabase container replays migrations/seeds, but full database tests remain incomplete due Docker500/connection timeout. Do not claim earlier CI counts validate the new follow-up. Preview3341 is retained; no service restart or hosted schema changes.

Read-only staging dashboard verified Free, signups/signins30 per5min/IP, refresh150 per5min/IP, verify30 per5min/IP, native CAPTCHA off, IP forwarding off, no hooks. Acceptance configuration and production impact unverified. No account-level provider guarantee established. See [security decision](../security/showroom-auth-provider-security-options.md) and [follow-up report](../frontend/showroom-business-onboarding.md).
## PR #84 clean acceptance verified

Code0c348382 passed clean GitHub Supabase92files/3847tests twice, country parity9058cases/245countries/0mismatches and all3concurrency checks. Full frontend2864passed/13skipped plus build/typecheck/lint, backend/docs/migration-policy pass. Independent Spec0findings; Standards generator overwrite finding corrected and refusal/exact-output checks pass. Final maintenance/docs commit does not change phone/approval SQL. Native provider aggregate-account guarantee remains unresolved; Draft remains mandatory. Local Docker500 prevents previewv2 synchronization/new browser journeys;3341authpages HTTP200, no service restart. External7CAPTCHA files unchanged/excluded; no original edits, hosted writes, merge/deploy or cleanup.
## PR84 final local acceptance — read-only continuation, 2026-10-14

Head4e5bfdbd/feat/showroom-auth, sameworktree, PR84OPEN/DRAFT/all existingchecksSUCCESS. Docker/APIhealth nowresponding; norestartused.63321/63322projectaladdin_showroom_auth butexclusiveuseunproved. Actualpreviewledger1/6featureversionsrecorded, oldsave13args/no v2; previewcannotvalidatecurrentonboarding. ExistingcleanDBhasv2butnoledgerandsharescontainer. FullfunctionalE2Enotrun. Read-only4desktop/mobilepubliclayoutchecksPASS; screenshots/results D:/projects/pr84-current-head-ui/. Sevenexternalfilehashesunchanged, no staging/commit/push.

Concurrentcandidate captcha_app_iso64331/64332ownedbyClaude-tempworkdir185fc8db...; no confirmedsessionhandoff. Ownerexplicitlyrequiresapprovalbeforenewisolatedstack. [Concrete proposal/report](../security/showroom-auth-free-rollout-proposal.md) reservesloopback65521/65522/65524/app3342/projectaladdin_pr84_acceptance; nothingcreated. Livealaddindecore.commapsVercelaladdin-stagingproductiontarget; Supabaseproductionrefstillunverified becausepublicURLvalueunavailable. Freshstagingonly:2addressmissingactiveverifiedshowrooms/6products/3orders/0featuremigrations. Native/token150bucketcoverspasswordandrefresh; do not misinterpretdashboard30labelaspassword-grantlimit. Freecontrolsproposaldoesnotguaranteeaggregateaccountlimit. Nohostedmutation/merge/deploy/worktreecleanup; stopforapproval.

## 2026-10-14 — PR84 functional release priority and approved isolated acceptance

Owner approved Compose aladdin_pr84_acceptance (fresh keys, independent internal/ingress networks and database/storage volumes), API65521/app3342 in the existing worktree. Replayed110migrations/three synthetic seeds; all6feature versions recorded, old9argument RPC plus v2=13 coexist. Focused DB90–94:167/167pass. Task-owned spec lint and frontend TypeScript pass. App source/config unchanged from4e5bfdbd; external7 and original14 hashes preserved.

Acceptance remains blocked: initial gateway port issue corrected on only the own API; intermediate7desktop cases passed including real registration/login, app throttle and Installer signup. Final launcher corrected Tailwind cwd/fresh independent cache. Final functional attempt3pass/4fail/17not completed when local API stalled and Docker version/inspect/exec timed out; own E2E stopped, no Docker/shared restart. No current-head full journey acceptance claimed. Independent read-only screenshots/checks recorded separately. Own3342 kept running; resource cleanup requires approval. No staging/production deployment, hosted setting/schema mutation, merge or worktree removal. PR84stillDraft/current CI green. Conditional beta/public gates and production prerequisites in docs/security/showroom-functional-release-readiness.md; production Supabase ref remains unconfirmed. Native CAPTCHA coordination and aggregate-account protection remain unresolved.

## 2026-10-15 — PR84 isolated CI functional acceptance fallback

Read-only local diagnostics: Docker version/ps and API65521 timeout; frontend3342HTTP200. Host CPU100%, free RAM~3.3GiB/31.9GiB, disk D free~444GiB. Backend log tail contains repeated context-deadline failures; exact VM root cause unconfirmed. No Docker/global/shared restart, resets or volume deletion. Prior4failed browser cases remain unclassified pending reliable CI reproduction; do not claim functional acceptance.

Added PR84-only GitHub Actions job checking out exact PR head, pinned CLI temporary stack/aladdin_pr84_ci/API65521, complete migration reset only ephemeral runner, six versions/old+v2 contracts, synthetic desktop/mobile journeys, sanitized logs/screenshots and own-stack cleanup. No uncommitted CAPTCHA files enter checkout. Harness now chooses approved local/CI container, bounded Docker calls, fresh fixture phones, correct3342theme cookie; expanded journey requires activity/phone/location and saved-identity edit. No tests skipped or product checks weakened. Native hosted CAPTCHA/settings unchanged. Existing workflows untouched. Production/staging gate still blocked until functional CI passes and database identities/isolation/coordination are confirmed.

## 2026-10-15 — PR84 definitive functional acceptance passed

Exact committed8be67ba6: isolated GitHub functional run38697762123PASS24/24(0fail,0skip,58.7s), application CI38697762134and fullDB38697762167SUCCESS. All110versions/sixfeatureversions/old+v2RPCs verified; own runner teardown succeeded. Artifacts contain migration hashes and six desktop/mobile screenshots. No uncommitted CAPTCHA files included. Harness corrections preserve last-admin guards, use Node24 and settled action/UI assertions plus counter11; no product code/security weakening, no skipped tests/retries.

Effective live alias and production target both dpl_6F4cLptBtEtR5LwF7mQAneigsc83/projectaladdin-staging/Node24/mainc7963c9. Supabase URLSensitiveSecret cannot be read back; Production and Preview share the configured entry, effective ref/isolation unconfirmed. Protected kkpkg as potentiallylive, read-only0/6versions/old9+submit1/no v2. No hosted mutations/settings/deploy. Full environment map and release gate document exact blockers, staging prerequisites, backup/rollback and beta restrictions; owner has not accepted account-throttle gap. Original14/external7 remain untouched. Local Docker control/API unavailable; no global/shared restart or cleanup. PR staysDraft, do notmerge/deploy/removeworktree. Documentation follow-up changes no tested application/harness.

## R2 registration integration (Draft PR, not merged, nothing applied) — 2026-10-31
- Branch `integration/unified-registration-r2-20261031`. Hosted state unchanged: the R1 alias guard is not installed, `20261030090001/2` and `20261031090001` are not applied anywhere, no `PHONE_*` flag is set, the interim hook is not enabled. Phone sign-up stays unavailable in any deployment that has all switches off.

## 2026-11-12 - Account Identity Phase 1 (docs only)

- Production and Acceptance databases: 209 migrations applied (latest `20261110090002`). Production frontend Worker `32d08bff` at 100%; Acceptance Preview `6db4a740`. Username and DOB data and schema still exist; cleanup (M2, M3, Auth scrub, audit redaction) is not started and is gated: see `docs/operations/account-identity/P1-CLEANUP-READINESS-20261112.md`.

## Production state after the catch-up - 2026-11-23 (evening; supersedes the frontend version entry above)
- Production `kkpkgjrweysgvhvkhzun` is at 237 migrations, latest `20261122090002` (`prod-catchup` applied by the owner from `main` `8302aee9`). Restore-tested snapshot pinned: `aladdin-production-20261123T142725Z` (210 migrations); a later complete backup at 237 (`aladdin-production-20261123T162323Z`, 206 tables) succeeded.
- The Production Worker had been rolled back to version `8530daaf` (built from `0e9e3b2a`, 2026-11-17) because the newer build called objects the database lacked. After the migrations the owner promoted `8ed864f0` (built from `main` `8302aee9`, upload-only, media flags `match-live`); Cloudflare showed it at 100% with 0% errors. The `1718d6d5` entry above is NOT the live version.
- Production media is R2-only and Supabase Storage is empty (`storage.objects` = 0; 1,086 legacy files were deleted by the owner with `scripts/media-legacy-purge.mjs`). The held `r2-only-storage-write-closure.sql` was applied: no INSERT/UPDATE policy remains on the seven application buckets. Acceptance is not closed yet.
- Backups: Production schedule daily 01:30 Cairo (`PRODUCTION_BACKUP_ENABLED=true`, console `production_enabled`, restore test monthly on); Acceptance weekly (Sunday 01:30), set in the console and in `ACCEPTANCE_BACKUP_SCHEDULE`. `LEGACY_MEDIA_BACKUP` was removed from `backup-production`, `restore-test-production` and `backup-check-production`.
