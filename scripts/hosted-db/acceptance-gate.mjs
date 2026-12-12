#!/usr/bin/env node
/**
 * Pure decision logic for the Acceptance preflight (acceptance-preflight.sh) and the apply script. No network.
 *
 * Re-pinned 2026-11-11 to the ACTUAL Acceptance history read read-only on 2026-11-11T10:14Z: 207 applied, latest
 * 20261107090006 (the four 2026-11-07 migrations are already applied). The old 203-migration / 090003..090006 pin is gone.
 * A plan names exactly which migrations may be pending and what the history must look like before and after:
 *
 *   media     main today: only 20261110090001 (Track C media ids-only keys) is pending. 207 -> 208.
 *   m1        after `media` is applied: only 20261110090002 (P1 M1) is pending. 208 -> 209.
 *   media+m1  one plain push of both, in order. 207 -> 209.
 *   marketplace  Marketplace (#190): 14 migrations (20261116100001..014) on top of Acceptance at 218 / 20261116090001. 218 -> 232.
 *             The verification work (#192/#200: 20261115090002..006) and 20261116090001 are ALREADY applied on Acceptance (applied there
 *             outside this plan) and are not part of it. NOT function-only: it creates 30 tables and 9 sequences, so recovery is the
 *             pinned "marketplace" forward-fix and, unlike the function-only plans, a fresh restore-tested backup is required
 *             (a pinned snapshot with >= 218 migrations: see RESTORE_VERIFIED_SNAPSHOTS).
 *   media-notify  20261121090001..003 (media caps, admin upload limits, notification templates) on top of Acceptance at 232 / 20261116100014.
 *             232 -> 235. Creates tables: pinned "media-notify" forward-fix plus a fresh restore-verified backup (>= 232 migrations).
 *   registration-gate  20261122090001..002 (Admin registration-state column, the Pending-tab rule, and the central registration gate in the Data API
 *             pre-request hook, ADR-0031) on top of Acceptance at 235 / 20261121090003. 235 -> 237. FUNCTION-ONLY (3 functions replaced, 2 added;
 *             no table, row, policy or grant), so like media+m1 no backup is required: the recovery is the pinned "registration-gate" forward-fix.
 *   marketplace-v2  20261123090001, 100001, 120001, 130001, 150001, 160001, 160002 (PRs #238-#241, #246, #249) on top of Acceptance at 237 / 20261122090002. 237 -> 244. NOT function-only
 *             (6 tables, 24 columns on existing tables, 7 re-created constraints, seeded rows, one enum value): pinned "marketplace-v2" forward-fix and a fresh restore-verified
 *             backup taken at >= 237 migrations is MANDATORY (none is pinned yet: the newest, 232, is refused). See docs/operations/MARKETPLACE_V2_ACCEPTANCE_PLAN_20261123.md.
 *   marketplace-clarity  20261128090001 + 20261128120001 on top of Acceptance at 264 / 20261126120002. 264 -> 266. Functions, 3 CHECK constraints and 3 template rows:
 *             pinned "marketplace-clarity" forward-fix, no fresh backup required. See docs/operations/MARKETPLACE_CLARITY_ACCEPTANCE_PLAN_20261128.md.
 *   marketplace-retest  20261128150001 on top of Acceptance at 266 / 20261128120001. 266 -> 267. FUNCTION-ONLY (6 replaced, 1 internal helper added; no table, row or
 *             client grant): pinned "marketplace-retest" forward-fix, no fresh backup required. See docs/operations/MARKETPLACE_RETEST_ACCEPTANCE_PLAN_20261128.md.
 *   marketplace-notes  20261129090001 on top of Acceptance at 267 / 20261128150001. 267 -> 268. 4 functions replaced, 1 internal helper, 1 re-created CHECK
 *             constraint and 1 template row: pinned "marketplace-notes" forward-fix, no fresh backup required. See docs/operations/MARKETPLACE_NOTES_ACCEPTANCE_PLAN_20261129.md.
 *   marketplace-exchange-notice  20261129170001 (F40: the buyer is told the replacement was handed over) on top of Acceptance at 269 / 20261129130001. 269 -> 270. 1 function replaced, 1 re-created
 *             CHECK constraint and 1 template row; no new function or grant: pinned "marketplace-exchange-notice" forward-fix, no fresh backup required. See docs/operations/MARKETPLACE_EXCHANGE_NOTICE_ACCEPTANCE_PLAN_20261130.md.
 *   marketplace-return-notes  20261130090001 (test log F30, F34, F41: admin ready messages, no showroom complaint on its own rejection, exchange wording) on top of
 *             Acceptance at 270 / 20261129170001. 270 -> 271. 6 functions replaced, 1 re-created CHECK constraint, 6 preset rows, the default texts of 11 templates;
 *             no new function or grant: pinned "marketplace-return-notes" forward-fix, no fresh backup required. See docs/operations/MARKETPLACE_RETURN_NOTES_ACCEPTANCE_PLAN_20261130.md.
 *   backup-console  20261129130001 (Backups console, phase 1) on top of Acceptance at 268 / 20261129090001. 268 -> 269. EXPAND-only: 3 functions added; no table,
 *             row or existing function changes: pinned "backup-console" forward-fix, no fresh backup required. See docs/operations/BACKUP_CONSOLE_ACCEPTANCE_PLAN_20261129.md.
 *   marketplace-slug  20261124090001 (seller public slug, PR #252: 2 functions, 1 trigger, backfill of organizations.slug for approved sellers) on top of Acceptance at 244 / 20261123160002.
 *             + 20261124120001 (localized stock notifications, this stack): 2 migrations, 244 -> 246. No table DDL: no fresh backup required; pinned "marketplace-stock-notify" and
 *             "marketplace-slug" forward-fixes (slugs written are data and stay; undo order stock-notify, then slug). Applied to Acceptance BEFORE Production.
 *             See docs/operations/MARKETPLACE_SLUG_ACCEPTANCE_PLAN_20261124.md. marketplace-v2 above stays as the historical, already applied Acceptance plan: its drift check
 *             reports 20261124090001 and 20261124120001 as unplanned by design.
 *   prod-marketplace-v2  PRODUCTION, COMBINED plan (owner decision 2026-11-24): the seven marketplace-v2 migrations + 20261124090001 + 20261124120001, 237 -> 246, on top of Production at 237 / 20261122090002
 *             (prod-catchup applied by the owner 2026-11-23, RUNTIME_STATE). Same measured catalog diff + the 3 slug objects; three pinned forward-fixes, undo order marketplace-stock-notify, marketplace-slug then
 *             marketplace-v2; needs a restore-verified PRODUCTION snapshot taken at >= 237 migrations (the pinned 210 one is refused). See docs/operations/MARKETPLACE_V2_PRODUCTION_PLAN_20261124.md.
 *   prod-marketplace-orders  PRODUCTION: the 18 marketplace-orders migrations, the 2 marketplace-clarity ones and the marketplace-retest one, 246 -> 267, ONE plain push, on top of Production at 246 / 20261124120001.
 *             Same measured catalog diffs as the three Acceptance plans (derived in code); undo order marketplace-retest, marketplace-clarity, marketplace-orders; needs a restore-verified PRODUCTION
 *             snapshot taken at >= 246 migrations (none pinned yet). See docs/operations/MARKETPLACE_ORDERS_PRODUCTION_PLAN_20261128.md.
 *   prod-notes-backup-console  PRODUCTION: the marketplace-notes and backup-console migrations, 267 -> 269, ONE plain push, on top of Production at 267 / 20261128150001. Same measured catalog diffs as the two
 *             Acceptance plans (derived in code); undo order backup-console, marketplace-notes-with-backup-console; needs a restore-verified PRODUCTION snapshot taken at >= 267 migrations.
 *             See docs/operations/BACKUP_CONSOLE_PRODUCTION_PLAN_20261130.md.
 *   engineer-account  20261205150001..150008 (Engineer account, PR #296), 273 -> 281, out of order: needs a fresh restore-verified snapshot. See docs/operations/ENGINEER_ACCEPTANCE_PLAN_20261205.md.
 *   site-media  20261206120001 (site media: pictures for the page builder, PR #352), 281 -> 282, in order, AFTER engineer-account (the permission contracts are cumulative). New table: needs a fresh restore-verified snapshot of >= 281. See docs/operations/SITE_MEDIA_ACCEPTANCE_PRODUCTION_PLAN_20261206.md.
 *   prod-site-content-media  PRODUCTION: 20261206090001 (site content) + 20261206120001 (site media), 280 -> 282, ONE plain push, after Production holds the eight Engineer migrations. New tables: needs a fresh restore-verified PRODUCTION snapshot.
 *   prod-return-notes  PRODUCTION: the marketplace-exchange-notice and marketplace-return-notes migrations, 269 -> 271, ONE plain push, on top of Production at 269 / 20261129130001. Same measured catalog
 *             diffs as the two Acceptance plans (derived in code); undo order marketplace-return-notes, marketplace-exchange-notice-with-return-notes; needs a restore-verified PRODUCTION snapshot taken
 *             at >= 269 migrations. See docs/operations/MARKETPLACE_RETURN_NOTES_PRODUCTION_PLAN_20261130.md.
 *   prod-admin-users-location  PRODUCTION: 20261205090001 (Admin users directory shows an organization's location), 271 -> 272, on top of Production at 271 / 20261130090001. 1 function replaced
 *             (same signature and grants); pinned "admin-users-location" forward-fix; needs a restore-verified PRODUCTION snapshot taken at >= 271 migrations.
 *             See docs/operations/ADMIN_USERS_LOCATION_PRODUCTION_PLAN_20261205.md.
 *   prod-catchup PRODUCTION: the single plan 210 -> 237 (27 migrations, 20261114090001 .. 20261122090002, plus PC_LATER). Needs a restore-verified PRODUCTION snapshot (none pinned).
 *   m3a       after `m1` is applied (Acceptance and Production are both at 209 today): only 20261112090001 (P1 M3a) is pending. 209 -> 210.
 *
 *   node acceptance-gate.mjs <plan> <migration-list.json> <dry-run.json> <migrations dir>
 *   node acceptance-gate.mjs post <plan> <migration-list.json>
 *   node acceptance-gate.mjs recovery <plan> <snapshot label|none> <scripts/hosted-db dir>   (forward-fix sha256 / pinned snapshot)
 *   node acceptance-gate.mjs drift <plan> <migrations dir>   (is every newer migration on this checkout in the plan?)
 *   node acceptance-gate.mjs describe <plan>      (prints shell-safe KEY=VALUE lines for acceptance-apply.sh)
 */
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ACCEPTANCE_REF = "nxossqhdfltcqdwvbewi";
const MEDIA = "20261110090001", M1 = "20261110090002", M3A = "20261112090001", BASE = "20261107090006";
const ACC_218 = "20261116090001"; // latest on Acceptance: #192/#200 (20261115090001..006) and the organization approval state (20261116090001)
const ACC_232 = "20261116100014"; // latest on Acceptance after the Marketplace plan (read 2026-11-22: 232 migrations)
const ACC_235 = "20261121090003"; // latest on Acceptance after the media-notify plan (read 2026-11-22: 235 migrations)
const ACC_237 = "20261122090002"; // latest on Acceptance after the registration-gate plan (read 2026-11-23: 237 migrations)
const RG_PENDING = ["20261122090001", "20261122090002"];
// marketplace-v2: the seven Marketplace migrations merged to main on 2026-11-23 (PRs #238-#241, #246, #249), on top of Acceptance at 237.
const MV2_PENDING = ["20261123090001", "20261123100001", "20261123120001", "20261123130001", "20261123150001", "20261123160001", "20261123160002"];
const ACC_244 = "20261123160002"; // latest on Acceptance after the marketplace-v2 plan (read 2026-11-24: 244 migrations)
// marketplace-slug (PR #252): ONE migration merged after the seven above. Acceptance (244) gets it as its own small plan; Production gets it inside prod-marketplace-v2 (237 -> 246 with the stock-notify migration after it).
const SLUG_PENDING = ["20261124090001"];
// marketplace-stock-notify: ONE more migration stacked after the slug one (localized stock notifications: the English text carried the Arabic product name). EXPAND-only, same signature.
const STOCK_PENDING = ["20261124120001"];
const PROD_210 = "20261112090001"; // latest on PRODUCTION (read-only, 2026-11-23: 210 migrations)
/**
 * prod-catchup: ONE Production plan from 210 / 20261112090001 to current main. PC_PENDING is the single list to edit at execution time: when Marketplace PR 5 / PR 6 (or any
 * other work) add migrations to main, append their versions to PC_LATER, add the objects they change to PC_LATER_CHANGED, extend the forward-fix coverage (see
 * docs/operations/PRODUCTION_CATCHUP_PLAN_20261123.md "Updating the plan at execution time") and re-run the tests: pendingDrift() and the drift test name every version that is
 * on main but not in the plan.
 */
const PC_BASE = [
  "20261114090001",
  "20261115090001", "20261115090002", "20261115090003", "20261115090004", "20261115090005", "20261115090006",
  "20261116090001",
  ...Array.from({ length: 14 }, (_, i) => `202611161000${String(i + 1).padStart(2, "0")}`),
  "20261121090001", "20261121090002", "20261121090003",
  "20261122090001", "20261122090002"
];
export const PC_LATER = []; // versions newer than 20261122090002 that this plan must also push (empty today)
export const PC_LATER_CHANGED = []; // objects those later migrations add or change (function schema.name, or a key prefix ending in *)
export const PC_PENDING = [...PC_BASE, ...PC_LATER];
/** objects the slug migration adds (measured on a scratch replay: 2 functions, 1 trigger; the data effect is organizations.slug rows, which are not catalog objects) */
/** the stock notification migration CREATE OR REPLACEs one trigger function (same signature) and updates the DEFAULT texts of 2 template rows (data, not catalog objects) */
export const STOCK_CHANGED = ["app.marketplace_stock_notify"];
export const SLUG_CHANGED = ["app.marketplace_assign_org_slug", "app.marketplace_seller_slug_trigger", "public.marketplace_seller_accounts.marketplace_seller_slug_assign"];
const MN_PENDING = ["20261121090001", "20261121090002", "20261121090003"];
const MKT_PENDING = Array.from({ length: 14 }, (_, i) => `202611161000${String(i + 1).padStart(2, "0")}`);
/** changed = function names (schema.name, every overload) the plan is allowed to touch; nothing else may change in the catalog. */
// marketplace-orders (PRs #261-#270, #273, #279-#287): everything on main after the stock-notify migration.
export const ORD_PENDING = ["20261125090001", "20261125090002", "20261125100001", "20261125110001", "20261125110002", "20261125110003", "20261125120001",
  "20261125120002", "20261125120003", "20261125130001", "20261125130002", "20261125130003", "20261125140001", "20261126090001", "20261126100001",
  "20261126110001", "20261126120001", "20261126120002"];
// marketplace-clarity (PR 293 and the waybill fix): the two migrations merged after Acceptance reached 264.
export const CLARITY_PENDING = ["20261128090001", "20261128120001"];
// marketplace-retest (PR 298): the notes the Acceptance retest left.
export const RETEST_PENDING = ["20261128150001"];
// marketplace-notes: the notes of the 2026-11-29 Acceptance tests (F31, F35, F37).
export const NOTES_PENDING = ["20261129090001"];
// Backups console, phase 1: paged run history, the Production switch and a schedule save without a password (PR #284).
export const BACKUP_CONSOLE_PENDING = ["20261129130001"];
// marketplace-exchange-notice: F40, the buyer is told that the replacement of an exchange was handed over (PR #310).
export const EXCHANGE_NOTICE_PENDING = ["20261129170001"];
// marketplace-return-notes: F30, F34 and F41 of the Acceptance test log (PR #314).
export const RETURN_NOTES_PENDING = ["20261130090001"];
// admin-users-location: the Admin users directory falls back to the organization location (PR #336).
export const ADMIN_USERS_LOCATION_PENDING = ["20261205090001"];
// engineer-account: the eight Engineer account migrations (PR #296).
export const ENGINEER_PENDING = Array.from({ length: 8 }, (_, i) => `2026120515000${i + 1}`);
export const SITE_CONTENT_PENDING = ["20261206090001"];
export const SITE_MEDIA_PENDING = ["20261206120001"];
export const PLANS = {
  media: { fixes: ["media"], recovery: "forward-fix", applied: 207, latest: BASE, pending: [MEDIA], preContract: BASE, postContract: MEDIA,
    changed: ["app.media_storage_key_assign", "public.media_migration_target_key", "public.media_migration_switch", "public.media_migration_rollback"] },
  m1: { fixes: ["m1"], recovery: "forward-fix", applied: 208, latest: MEDIA, pending: [M1], preContract: MEDIA, postContract: M1,
    changed: ["public.my_registration_state", "app.profile_completion", "public.admin_users_directory"] },
  m3a: { fixes: ["m3a"], recovery: "forward-fix", applied: 209, latest: M1, pending: [M3A], preContract: M1, postContract: M3A,
    changed: ["public.pending_registration_consume", "public.pending_registration_save", "public.admin_users_directory", "public.admin_user_detail"] },
  // Marketplace: 14 pending, all newer than the latest applied (plain push). changed = the function names the Marketplace migrations
  // add, change or replace (every overload; measured on a clean replay of the 19 migrations, minus the 12 functions, 2 triggers and 2
  // constraints that only the verification migrations touch - those are already on Acceptance), the media constraint they re-create,
  // and prefixes for everything the Marketplace adds (tables, columns, indexes, constraints, triggers, policies, grants all start with these).
  marketplace: { fixes: ["marketplace"], recovery: "forward-fix", freshBackup: true, applied: 218, latest: ACC_218, pending: MKT_PENDING, preContract: ACC_218, postContract: "20261116100014",
    changed: [
      "app.marketplace_append_only",
      "app.marketplace_assert_admin_permission",
      "app.marketplace_assert_seller_admin",
      "app.marketplace_assert_seller_reader",
      "app.marketplace_assert_seller_writer",
      "app.marketplace_attribute_definition_guard",
      "app.marketplace_attribute_json",
      "app.marketplace_attribute_option_guard",
      "app.marketplace_attribute_value_guard",
      "app.marketplace_attribute_value_ok",
      "app.marketplace_can_manage_catalog",
      "app.marketplace_can_manage_orders",
      "app.marketplace_import_apply_attribute",
      "app.marketplace_import_apply_row",
      "app.marketplace_import_assert_lease",
      "app.marketplace_import_cancel_impl",
      "app.marketplace_import_create_impl",
      "app.marketplace_import_flag",
      "app.marketplace_import_job_guard",
      "app.marketplace_import_parse_asset_name",
      "app.marketplace_import_record_finding",
      "app.marketplace_import_row_findings",
      "app.marketplace_import_set_status",
      "app.marketplace_import_slug",
      "app.marketplace_import_write_guard",
      "app.marketplace_inventory_level_guard",
      "app.marketplace_media_can_delete",
      "app.marketplace_media_can_read",
      "app.marketplace_media_can_upload",
      "app.marketplace_media_cleanup_rows",
      "app.marketplace_media_metadata",
      "app.marketplace_media_retire",
      "app.marketplace_media_storage_key",
      "app.marketplace_media_verification_ready",
      "app.marketplace_movement_seller_guard",
      "app.marketplace_order_document",
      "app.marketplace_order_event",
      "app.marketplace_order_stock",
      "app.marketplace_product_cover_image",
      "app.marketplace_product_guard",
      "app.marketplace_product_has_publishable_image",
      "app.marketplace_proof_require_verified_media",
      "app.marketplace_pta_guard",
      "app.marketplace_public_image_key",
      "app.marketplace_publication_blockers",
      "app.marketplace_refresh_variant_signature",
      "app.marketplace_require_verified_media",
      "app.marketplace_seller_account_guard",
      "app.marketplace_seller_apply_attributes",
      "app.marketplace_seller_is_eligible",
      "app.marketplace_seller_is_enabled",
      "app.marketplace_seller_stage_import_assets",
      "app.marketplace_seller_transition",
      "app.marketplace_stock_location_guard",
      "app.marketplace_stock_movement_append_only",
      "app.marketplace_type_attribute_in_use_guard",
      "app.marketplace_variant_available",
      "app.marketplace_variant_guard",
      "app.marketplace_variant_signature",
      "app.media_metadata",
      "app.media_storage_key_for",
      "public.admin_marketplace_media_approve",
      "public.admin_marketplace_media_queue",
      "public.admin_marketplace_media_record_validation",
      "public.admin_marketplace_media_reject",
      "public.admin_marketplace_media_settings",
      "public.admin_marketplace_seller_approve",
      "public.admin_marketplace_seller_history",
      "public.admin_marketplace_seller_overview",
      "public.admin_marketplace_seller_reinstate",
      "public.admin_marketplace_seller_revoke",
      "public.admin_marketplace_seller_suspend",
      "public.admin_marketplace_sellers",
      "public.admin_marketplace_set_media_verification_ready",
      "public.marketplace_buyer_order_cancel",
      "public.marketplace_buyer_order_get",
      "public.marketplace_buyer_orders",
      "public.marketplace_buyer_proof_confirm",
      "public.marketplace_buyer_proof_request_upload",
      "public.marketplace_checkout_place",
      "public.marketplace_import_apply_next",
      "public.marketplace_import_cancel",
      "public.marketplace_import_claim",
      "public.marketplace_import_complete_dry_run",
      "public.marketplace_import_create",
      "public.marketplace_import_job_cancel",
      "public.marketplace_import_job_create",
      "public.marketplace_import_job_report",
      "public.marketplace_import_purge_staging",
      "public.marketplace_import_release",
      "public.marketplace_import_retry_failed",
      "public.marketplace_import_seal",
      "public.marketplace_import_stage_assets",
      "public.marketplace_import_stage_rows",
      "public.marketplace_import_validate_next",
      "public.marketplace_product_publish",
      "public.marketplace_product_unpublish",
      "public.marketplace_public_cart",
      "public.marketplace_public_catalog",
      "public.marketplace_public_catalog_page",
      "public.marketplace_public_facets",
      "public.marketplace_public_image_ref",
      "public.marketplace_public_product",
      "public.marketplace_seller_default_location",
      "public.marketplace_seller_delivery_areas_save",
      "public.marketplace_seller_delivery_get",
      "public.marketplace_seller_delivery_prices_save",
      "public.marketplace_seller_image_confirm_upload",
      "public.marketplace_seller_image_remove",
      "public.marketplace_seller_image_remove_finalize",
      "public.marketplace_seller_image_request_upload",
      "public.marketplace_seller_images_pending_removal",
      "public.marketplace_seller_images_update",
      "public.marketplace_seller_import_step",
      "public.marketplace_seller_order_get",
      "public.marketplace_seller_order_transition",
      "public.marketplace_seller_orders_page",
      "public.marketplace_seller_payment_settings_get",
      "public.marketplace_seller_payment_settings_save",
      "public.marketplace_seller_pickup_set",
      "public.marketplace_seller_product_get",
      "public.marketplace_seller_product_readiness",
      "public.marketplace_seller_product_save",
      "public.marketplace_seller_products_page",
      "public.marketplace_seller_proof_review",
      "public.marketplace_seller_publish_ready",
      "public.marketplace_seller_stock_adjust",
      "public.marketplace_stock_apply",
      "public.media_cleanup_candidates",
      "public.media_cleanup_retire",
      "public.media_edge_authorize",
      "public.media_edge_public",
      "public.media_storage_attest",
      "public.media_storage_reserve",
      "public.media_storage_resolve",
      "public.organization_media_resolve",
      "public.media_storage_locations.media_storage_locations_namespace_check",
      "public.marketplace_*",
      "public.ux_marketplace_*",
      "public.ix_marketplace_*",
      "public.uq_marketplace_*"
    ] },
  // media-notify: media policy caps + admin-configurable upload limits + bilingual notification templates. 232 -> 235. Creates 4 tables and
  // 1 sequence pair, so like the marketplace plan it needs a fresh restore-verified backup (>= 232 migrations) and a pinned forward-fix.
  "media-notify": { fixes: ["media-notify"], recovery: "forward-fix", freshBackup: true, applied: 232, latest: ACC_232, pending: MN_PENDING, preContract: ACC_232, postContract: "20261121090003",
    changed: [
      "public.media_storage_attest",
      "public.media_limits*", "public.media_limit_events*", "public.notification_templates*", "public.notification_template_events*",
      "public.notifications.content*", "public.notifications.ck_notifications_*",
      "public.media_videos.media_videos_cap_on_insert",
      "app.media_videos_enforce_cap", "app.media_limit_bytes", "app.media_limit_events_append_only",
      "app.notification_template_events_append_only", "app.notify_from_template", "app.render_template", "app.template_variables",
      "public.admin_media_limit_events", "public.admin_media_limit_set", "public.admin_notification_template_events",
      "public.admin_notification_template_reset", "public.admin_notification_template_set", "public.admin_notification_templates",
      "public.marketplace_rejected_images_purge"
    ] },
  // registration-gate: function-only. changed = the 3 functions it replaces and the 2 it adds (measured with catalog-fingerprint.sql before/after on a scratch
  // copy: exactly these 5 function differences, nothing else). Recovery: the pinned forward-fix, proven to restore the exact live definitions of the 3 functions.
  "registration-gate": { fixes: ["registration-gate"], recovery: "forward-fix", applied: 235, latest: ACC_235, pending: RG_PENDING, preContract: ACC_235, postContract: "20261122090002",
    changed: ["app.api_pre_request", "app.admin_user_status_tab", "public.admin_users_directory", "app.admin_user_registration_state", "app.registration_gate_allows"] },
  // prod-catchup (PRODUCTION, target "production"): ONE plan for docs/operations/PRODUCTION_CATCHUP_PLAN_20261123.md. Production is at 210 / 20261112090001 (read live 2026-11-23);
  // supabase db push pushes every unapplied local migration, so main's 27 pending cannot be split into batches. 210 -> 237 (+ PC_LATER). Creates tables (Marketplace 30, media limits,
  // notification templates) and changes rows (permissions, three storage bucket limits), so freshBackup: a restore-verified PRODUCTION snapshot is mandatory and none is pinned
  // (PRODUCTION_RESTORE_VERIFIED_SNAPSHOTS pins only aladdin-production-20261123T142725Z, restore PASS), so the plan is refused for any other label. "changed" was MEASURED, not written by hand: replay of the 27 on a scratch
  // database with scripts/hosted-db/catalog-fingerprint.sql before/after and catalog-diff.mjs (170 functions, the touched constraints/trigger, and prefixes for the new tables).
  // Run only through production-preflight.sh / production-apply.sh; the Acceptance scripts refuse it.
  "prod-catchup": { target: "production", fixes: ["media-notify", "marketplace", "prod-catchup"], recovery: "forward-fix", freshBackup: true, applied: 210, latest: PROD_210, pending: PC_PENDING, preContract: PROD_210, postContract: PC_PENDING.at(-1),
    changed: [
      "app.admin_user_registration_state",
      "app.admin_user_status_tab",
      "app.api_pre_request",
      "app.assert_assigned_reviewer",
      "app.bv_decide",
      "app.marketplace_append_only",
      "app.marketplace_assert_admin_permission",
      "app.marketplace_assert_seller_admin",
      "app.marketplace_assert_seller_reader",
      "app.marketplace_assert_seller_writer",
      "app.marketplace_attribute_definition_guard",
      "app.marketplace_attribute_json",
      "app.marketplace_attribute_option_guard",
      "app.marketplace_attribute_value_guard",
      "app.marketplace_attribute_value_ok",
      "app.marketplace_can_manage_catalog",
      "app.marketplace_can_manage_orders",
      "app.marketplace_import_apply_attribute",
      "app.marketplace_import_apply_row",
      "app.marketplace_import_assert_lease",
      "app.marketplace_import_cancel_impl",
      "app.marketplace_import_create_impl",
      "app.marketplace_import_flag",
      "app.marketplace_import_job_guard",
      "app.marketplace_import_parse_asset_name",
      "app.marketplace_import_record_finding",
      "app.marketplace_import_row_findings",
      "app.marketplace_import_set_status",
      "app.marketplace_import_slug",
      "app.marketplace_import_write_guard",
      "app.marketplace_inventory_level_guard",
      "app.marketplace_media_can_delete",
      "app.marketplace_media_can_read",
      "app.marketplace_media_can_upload",
      "app.marketplace_media_cleanup_rows",
      "app.marketplace_media_metadata",
      "app.marketplace_media_retire",
      "app.marketplace_media_storage_key",
      "app.marketplace_media_verification_ready",
      "app.marketplace_movement_seller_guard",
      "app.marketplace_order_document",
      "app.marketplace_order_event",
      "app.marketplace_order_stock",
      "app.marketplace_product_cover_image",
      "app.marketplace_product_guard",
      "app.marketplace_product_has_publishable_image",
      "app.marketplace_proof_require_verified_media",
      "app.marketplace_pta_guard",
      "app.marketplace_public_image_key",
      "app.marketplace_publication_blockers",
      "app.marketplace_refresh_variant_signature",
      "app.marketplace_require_verified_media",
      "app.marketplace_seller_account_guard",
      "app.marketplace_seller_apply_attributes",
      "app.marketplace_seller_is_eligible",
      "app.marketplace_seller_is_enabled",
      "app.marketplace_seller_stage_import_assets",
      "app.marketplace_seller_transition",
      "app.marketplace_stock_location_guard",
      "app.marketplace_stock_movement_append_only",
      "app.marketplace_type_attribute_in_use_guard",
      "app.marketplace_variant_available",
      "app.marketplace_variant_guard",
      "app.marketplace_variant_signature",
      "app.media_limit_bytes",
      "app.media_limit_events_append_only",
      "app.media_metadata",
      "app.media_storage_key_for",
      "app.media_videos_enforce_cap",
      "app.notification_template_events_append_only",
      "app.notify_from_template",
      "app.registration_gate_allows",
      "app.render_template",
      "app.showroom_activation_guard",
      "app.showroom_review_guard",
      "app.template_variables",
      "public.admin_initiate_verification",
      "public.admin_marketplace_media_approve",
      "public.admin_marketplace_media_queue",
      "public.admin_marketplace_media_record_validation",
      "public.admin_marketplace_media_reject",
      "public.admin_marketplace_media_settings",
      "public.admin_marketplace_seller_approve",
      "public.admin_marketplace_seller_history",
      "public.admin_marketplace_seller_overview",
      "public.admin_marketplace_seller_reinstate",
      "public.admin_marketplace_seller_revoke",
      "public.admin_marketplace_seller_suspend",
      "public.admin_marketplace_sellers",
      "public.admin_marketplace_set_media_verification_ready",
      "public.admin_media_limit_events",
      "public.admin_media_limit_set",
      "public.admin_notification_template_events",
      "public.admin_notification_template_reset",
      "public.admin_notification_template_set",
      "public.admin_notification_templates",
      "public.admin_organization_detail",
      "public.admin_organizations_list",
      "public.admin_user_detail",
      "public.admin_users_directory",
      "public.apply_account_upgrade",
      "public.apply_organization_verification",
      "public.business_verification_request_info",
      "public.craftsman_profile_verification_submit",
      "public.marketplace_buyer_order_cancel",
      "public.marketplace_buyer_order_get",
      "public.marketplace_buyer_orders",
      "public.marketplace_buyer_proof_confirm",
      "public.marketplace_buyer_proof_request_upload",
      "public.marketplace_checkout_place",
      "public.marketplace_import_apply_next",
      "public.marketplace_import_cancel",
      "public.marketplace_import_claim",
      "public.marketplace_import_complete_dry_run",
      "public.marketplace_import_create",
      "public.marketplace_import_job_cancel",
      "public.marketplace_import_job_create",
      "public.marketplace_import_job_report",
      "public.marketplace_import_purge_staging",
      "public.marketplace_import_release",
      "public.marketplace_import_retry_failed",
      "public.marketplace_import_seal",
      "public.marketplace_import_stage_assets",
      "public.marketplace_import_stage_rows",
      "public.marketplace_import_validate_next",
      "public.marketplace_product_publish",
      "public.marketplace_product_unpublish",
      "public.marketplace_public_cart",
      "public.marketplace_public_catalog",
      "public.marketplace_public_catalog_page",
      "public.marketplace_public_facets",
      "public.marketplace_public_image_ref",
      "public.marketplace_public_product",
      "public.marketplace_rejected_images_purge",
      "public.marketplace_seller_default_location",
      "public.marketplace_seller_delivery_areas_save",
      "public.marketplace_seller_delivery_get",
      "public.marketplace_seller_delivery_prices_save",
      "public.marketplace_seller_image_confirm_upload",
      "public.marketplace_seller_image_remove",
      "public.marketplace_seller_image_remove_finalize",
      "public.marketplace_seller_image_request_upload",
      "public.marketplace_seller_images_pending_removal",
      "public.marketplace_seller_images_update",
      "public.marketplace_seller_import_step",
      "public.marketplace_seller_order_get",
      "public.marketplace_seller_order_transition",
      "public.marketplace_seller_orders_page",
      "public.marketplace_seller_payment_settings_get",
      "public.marketplace_seller_payment_settings_save",
      "public.marketplace_seller_pickup_set",
      "public.marketplace_seller_product_get",
      "public.marketplace_seller_product_readiness",
      "public.marketplace_seller_product_save",
      "public.marketplace_seller_products_page",
      "public.marketplace_seller_proof_review",
      "public.marketplace_seller_publish_ready",
      "public.marketplace_seller_stock_adjust",
      "public.marketplace_stock_apply",
      "public.media_cleanup_candidates",
      "public.media_cleanup_retire",
      "public.media_edge_authorize",
      "public.media_edge_public",
      "public.media_limits_get",
      "public.media_storage_attest",
      "public.media_storage_reserve",
      "public.media_storage_resolve",
      "public.organization_media_resolve",
      "public.review_approve",
      "public.review_reject",
      "public.audit_log.ck_audit_action_known",
      "public.media_storage_locations.media_storage_locations_namespace_check",
      "public.media_videos.media_videos_cap_on_insert",
      "public.notifications.ck_notifications_content_shape",
      "public.notifications.ck_notifications_event_type_known",
      "public.verifications.ck_verifications_reason_required",
      "public.verifications.showroom_review_complete",
      "public.marketplace_*",
      "public.ux_marketplace_*",
      "public.ix_marketplace_*",
      "public.uq_marketplace_*",
      "public.media_limit*",
      "public.notification_template*",
      "public.notifications.content*",
      ...PC_LATER_CHANGED
    ] },
  // marketplace-v2: 237 -> 244. Adds 6 tables (seller message presets and their events, seller delivery settings, per-product free shipping, seller settings
  // events, product video events), columns, constraints and indexes, seeds rows (owner-message presets, 2 stock notification templates, 1 permission) and one enum
  // value, and adds or re-creates functions (EXPAND only: changed signatures are added next to the old ones). Needs a fresh restore-verified backup (>= 237 migrations)
  // and the pinned "marketplace-v2" forward-fix. "changed" was MEASURED by scripts/hosted-db/marketplace-v2-scratch-proof.mjs (scratch container, ROLLBACK), not written by hand.
  "marketplace-v2": { fixes: ["marketplace-v2"], recovery: "forward-fix", freshBackup: true, applied: 237, latest: ACC_237, pending: MV2_PENDING, preContract: ACC_237, postContract: "20261123160002",
    changed: [
      "app.marketplace_delivery_terms",
      "app.marketplace_free_shipping",
      "app.marketplace_is_open",
      "app.marketplace_media_verification_ready",
      "app.marketplace_product_guard",
      "app.marketplace_product_is_listed",
      "app.marketplace_product_review_state",
      "app.marketplace_product_ships_free",
      "app.marketplace_public_image_key",
      "app.marketplace_public_stock_left",
      "app.marketplace_publication_blockers",
      "app.marketplace_review_approve_image",
      "app.marketplace_review_products",
      "app.marketplace_seller_commerce_missing",
      "app.marketplace_seller_delivery_ready",
      "app.marketplace_seller_is_public",
      "app.marketplace_seller_payment_ready",
      "app.marketplace_seller_transition",
      "app.marketplace_seller_unpublish_all",
      "app.marketplace_settings_event",
      "app.marketplace_settings_events_append_only",
      "app.marketplace_stock_notify",
      "app.marketplace_video_event",
      "app.marketplace_video_free_slot",
      "app.marketplace_video_manager",
      "app.media_videos_enforce_cap",
      "app.notify_from_template",
      "app.video_writable",
      "public.admin_marketplace_media_approve",
      "public.admin_marketplace_pending_videos",
      "public.admin_marketplace_platform_status",
      "public.admin_marketplace_product_review_approve",
      "public.admin_marketplace_product_review_queue",
      "public.admin_marketplace_product_review_reject",
      "public.admin_marketplace_product_review_summary",
      "public.admin_marketplace_product_videos",
      "public.admin_marketplace_seller_approve",
      "public.admin_marketplace_seller_history_v2",
      "public.admin_marketplace_seller_overview_v2",
      "public.admin_marketplace_seller_preset_save",
      "public.admin_marketplace_seller_presets",
      "public.admin_marketplace_seller_reinstate",
      "public.admin_marketplace_seller_reject",
      "public.admin_marketplace_seller_revoke",
      "public.admin_marketplace_seller_suspend",
      "public.admin_marketplace_set_media_verification_ready",
      "public.admin_marketplace_set_open",
      "public.admin_marketplace_video_review",
      "public.marketplace_checkout_place",
      "public.marketplace_product_video_list",
      "public.marketplace_public_browse",
      "public.marketplace_public_cart",
      "public.marketplace_public_catalog",
      "public.marketplace_public_catalog_page",
      "public.marketplace_public_delivery",
      "public.marketplace_public_facets",
      "public.marketplace_public_product",
      "public.marketplace_public_seller",
      "public.marketplace_public_status",
      "public.marketplace_seller_commerce_readiness",
      "public.marketplace_seller_delivery_areas_save",
      "public.marketplace_seller_delivery_get",
      "public.marketplace_seller_delivery_prices_save",
      "public.marketplace_seller_delivery_terms_save",
      "public.marketplace_seller_free_shipping_products_get",
      "public.marketplace_seller_image_replace_request_upload",
      "public.marketplace_seller_image_request_upload",
      "public.marketplace_seller_images_update",
      "public.marketplace_seller_payment_settings_get",
      "public.marketplace_seller_payment_settings_save",
      "public.marketplace_seller_pickup_set",
      "public.marketplace_seller_product_free_shipping_set",
      "public.marketplace_seller_product_publication_state",
      "public.marketplace_seller_product_save",
      "public.marketplace_seller_products_page",
      "public.marketplace_seller_request_approval",
      "public.media_edge_video",
      "public.video_delete",
      "public.video_update",
      "public.video_upload_begin",
      "public.media_video_scope",
      "public.notifications.ck_notifications_event_type_known",
      "public.media_videos.*",
      "public.ix_media_videos_*",
      "public.uq_media_videos_marketplace_slot",
      "public.marketplace_*",
      "public.ix_marketplace_*",
      "public.ux_marketplace_*",
      "public.ix_mp_*"
    ] },
  // marketplace-slug: 20261124090001 on top of Acceptance at 244 / 20261123160002 (marketplace-v2 applied). 244 -> 246 (slug + the stock-notify migration below). Slug: adds 2 functions and 1 trigger and fills organizations.slug
  // for approved sellers that have none (data: only NULL slugs are written, nothing existing is overwritten). No table, column, grant or policy. Recovery: the pinned
  // "marketplace-slug" forward-fix (drops the trigger and the 2 functions, refuses when it cannot prove that is safe; the backfilled slugs stay). Because no row is overwritten and no
  // table is created, no fresh backup is required (the pinned 237 snapshot aladdin-acceptance-20261124T092536Z is still accepted as a historical reference).
  // "changed" was MEASURED by scripts/hosted-db/marketplace-slug-scratch-proof.mjs (scratch container, throwaway database), not written by hand.
  "marketplace-slug": { fixes: ["marketplace-stock-notify", "marketplace-slug"], recovery: "forward-fix", applied: 244, latest: ACC_244, pending: [...SLUG_PENDING, ...STOCK_PENDING], preContract: ACC_244,
    postContract: STOCK_PENDING.at(-1), changed: [...SLUG_CHANGED, ...STOCK_CHANGED] },
  // marketplace-clarity: the fixes of the 2026-11-28 test round on top of Acceptance at 264 / 20261126120002 (marketplace-orders applied). 264 -> 266, plain push.
  // Functions replaced or added, 3 CHECK constraints re-created with more allowed values, 3 notification templates inserted. No table or column, no existing row
  // is rewritten, so no fresh backup is required (a pinned label is only a historical reference). Recovery: the pinned "marketplace-clarity" forward-fix (refuses
  // once the new behaviour wrote data). The second migration adds no function, so the permission contract stays the first one's.
  // "changed" was MEASURED by scripts/hosted-db/marketplace-clarity-scratch-proof.mjs, not written by hand.
  "marketplace-clarity": { fixes: ["marketplace-clarity"], recovery: "forward-fix", applied: 264, latest: ORD_PENDING.at(-1), pending: CLARITY_PENDING,
    preContract: ORD_PENDING.at(-1), postContract: CLARITY_PENDING[0], changed: [
      "app.marketplace_attribute_number",
      "app.marketplace_date_range",
      "app.marketplace_order_invoice_issue",
      "app.marketplace_order_notify",
      "app.marketplace_return_actions",
      "app.marketplace_return_decide",
      "app.marketplace_return_doc",
      "app.marketplace_return_timer_tick",
      "app.marketplace_timer_handle",
      "app.marketplace_timer_open",
      "app.marketplace_variant_label",
      "public.marketplace_buyer_refund_confirm",
      "public.marketplace_buyer_return_mark_shipped",
      "public.marketplace_checkout_confirm",
      "public.marketplace_order_reason_presets",
      "public.marketplace_order_waybill_get",
      "public.marketplace_public_cart",
      "public.marketplace_return_complaint_file",
      "public.marketplace_seller_refund_record",
      "public.marketplace_return_requests.ck_mp_returns_escalated",
      "public.marketplace_timers.ck_mp_timers_kind",
      "public.notifications.ck_notifications_event_type_known"
    ] },
  // marketplace-retest: seller address on new invoices, one money format in notifications, payment status on the waybill. 266 -> 267, plain push.
  // Function-only, so no fresh backup is required. Recovery: the pinned "marketplace-retest" forward-fix (restores the 6 definitions and drops the helper;
  // invoices and notifications already written keep their text). The contract before it is 20261128090001 (clarity's second migration added none).
  // "changed" was MEASURED by scripts/hosted-db/marketplace-retest-scratch-proof.mjs, not written by hand.
  "marketplace-retest": { fixes: ["marketplace-retest"], recovery: "forward-fix", applied: 266, latest: CLARITY_PENDING.at(-1), pending: RETEST_PENDING,
    preContract: CLARITY_PENDING[0], postContract: RETEST_PENDING[0], changed: [
      "app.marketplace_money",
      "app.marketplace_order_invoice_issue",
      "app.marketplace_order_notify",
      "app.marketplace_return_notify",
      "public.marketplace_buyer_cancel_refund_confirm",
      "public.marketplace_order_waybill_get",
      "public.marketplace_seller_cancel_refund_record"
    ] },
  // marketplace-notes: labelled tracking number, the showroom told of a cancelled return, no complaint after a final admin decision. 267 -> 268, plain push.
  // 4 functions replaced, 1 internal helper, 1 CHECK constraint re-created with one more value, 1 template row; no existing row is rewritten, so no fresh
  // backup is required. Recovery: the pinned "marketplace-notes" forward-fix (refuses once a notification of the new kind exists).
  // "changed" was MEASURED by scripts/hosted-db/marketplace-notes-scratch-proof.mjs, not written by hand.
  "marketplace-notes": { fixes: ["marketplace-notes"], recovery: "forward-fix", applied: 267, latest: RETEST_PENDING.at(-1), pending: NOTES_PENDING,
    preContract: RETEST_PENDING[0], postContract: NOTES_PENDING[0], changed: [
      "app.marketplace_order_notify",
      "app.marketplace_return_actions",
      "app.marketplace_return_decision_final",
      "public.marketplace_buyer_return_cancel",
      "public.marketplace_return_complaint_file",
      "public.notifications.ck_notifications_event_type_known"
    ] },
  // backup-console: the database half of the Backups console, phase 1. 268 -> 269, plain push. EXPAND-only: 3 functions added, so the deployed console keeps
  // working and no fresh backup is required. Recovery: the pinned "backup-console" forward-fix (drops the 3; roll the frontend back first).
  // "changed" was MEASURED by scripts/hosted-db/backup-console-scratch-proof.mjs, not written by hand.
  "backup-console": { fixes: ["backup-console"], recovery: "forward-fix", applied: 268, latest: NOTES_PENDING.at(-1), pending: BACKUP_CONSOLE_PENDING,
    preContract: NOTES_PENDING[0], postContract: BACKUP_CONSOLE_PENDING[0], changed: [
      "public.admin_backup_runs",
      "public.admin_backup_save_schedule",
      "public.admin_backup_set_production"
    ] },
  // marketplace-exchange-notice: 269 -> 270, plain push. 1 function replaced (same signature and grants, so the permission contract does not move), 1 CHECK constraint
  // re-created with one more value, 1 template row; no existing row is rewritten, so no fresh backup is required. Recovery: the pinned forward-fix
  // (refuses once a notification of the new kind exists). "changed" was MEASURED by scripts/hosted-db/marketplace-exchange-notice-scratch-proof.mjs, not written by hand.
  "marketplace-exchange-notice": { fixes: ["marketplace-exchange-notice"], recovery: "forward-fix", applied: 269, latest: BACKUP_CONSOLE_PENDING.at(-1), pending: EXCHANGE_NOTICE_PENDING,
    preContract: BACKUP_CONSOLE_PENDING[0], postContract: BACKUP_CONSOLE_PENDING[0], changed: [
      "public.marketplace_seller_exchange_fulfil",
      "public.notifications.ck_notifications_event_type_known"
    ] },
  // marketplace-return-notes: 270 -> 271, plain push. 6 functions replaced (same signatures and grants, so the permission contract does not move), 1 CHECK constraint
  // re-created with two more values, 6 preset rows, the variables and DEFAULT texts of 11 templates (rewritten rows; the pinned forward-fix restores them, so no
  // fresh backup). "changed" was MEASURED by scripts/hosted-db/marketplace-return-notes-scratch-proof.mjs, not written by hand.
  "marketplace-return-notes": { fixes: ["marketplace-return-notes"], recovery: "forward-fix", applied: 270, latest: EXCHANGE_NOTICE_PENDING.at(-1), pending: RETURN_NOTES_PENDING,
    preContract: BACKUP_CONSOLE_PENDING[0], postContract: BACKUP_CONSOLE_PENDING[0], changed: [
      "app.marketplace_return_actions",
      "app.marketplace_return_decide",
      "app.marketplace_return_notify",
      "public.admin_marketplace_seller_preset_save",
      "public.marketplace_order_reason_presets",
      "public.marketplace_return_complaint_file",
      "public.marketplace_seller_message_presets.ck_marketplace_seller_presets_action"
    ] },
  // marketplace-orders: the 18 migrations merged after Acceptance reached 246 (orders, invoices, payment complaints, timers, returns, cancelled-order refund,
  // publisher guard, return photos, upload limits, backup ledger, search_path). 246 -> 264, plain push. NOT function-only: 21 new tables, 27 columns on existing
  // tables, 8 re-created constraints, seeded rows, and the existing (finished) orders are mapped to the new payment values. So freshBackup: a restore-verified
  // snapshot of >= 246 is mandatory. Recovery: the pinned "marketplace-orders" forward-fix (refuses once the new application wrote data).
  // "changed" was MEASURED by scripts/hosted-db/marketplace-orders-scratch-proof.mjs, not written by hand.
  "marketplace-orders": { fixes: ["marketplace-orders"], recovery: "forward-fix", freshBackup: true, applied: 246, latest: STOCK_PENDING.at(-1), pending: ORD_PENDING,
    preContract: STOCK_PENDING.at(-1), postContract: ORD_PENDING.at(-1), changed: [
      "app.admin_follow_up_status",
      "app.admin_org_status_tab",
      "app.admin_user_status_tab",
      "app.admin_user_verification_state",
      "app.backup_expire_stale",
      "app.limit_pending_media",
      "app.limit_pending_organization_media",
      "app.marketplace_buyer_address_event",
      "app.marketplace_buyer_address_events_append_only",
      "app.marketplace_buyer_address_json",
      "app.marketplace_buyer_address_lock",
      "app.marketplace_buyer_phone_is_verified",
      "app.marketplace_cart_parse_line",
      "app.marketplace_cart_variant_any",
      "app.marketplace_cart_variant_is_live",
      "app.marketplace_checkout_quote",
      "app.marketplace_checkout_quote_hash",
      "app.marketplace_checkout_receipts",
      "app.marketplace_complaint_admin_can_read",
      "app.marketplace_escape_like",
      "app.marketplace_evidence_require_verified_media",
      "app.marketplace_media_can_delete",
      "app.marketplace_media_can_read",
      "app.marketplace_media_can_upload",
      "app.marketplace_media_cleanup_rows",
      "app.marketplace_media_metadata",
      "app.marketplace_media_retire",
      "app.marketplace_media_storage_key",
      "app.marketplace_notify_admins",
      "app.marketplace_notify_order_managers",
      "app.marketplace_order_actions",
      "app.marketplace_order_apply",
      "app.marketplace_order_complaint_id",
      "app.marketplace_order_document",
      "app.marketplace_order_document_v2",
      "app.marketplace_order_extra_actions",
      "app.marketplace_order_extra_actions_base",
      "app.marketplace_order_extra_actions_returns",
      "app.marketplace_order_invoice_immutable",
      "app.marketplace_order_invoice_issue",
      "app.marketplace_order_notify",
      "app.marketplace_order_reason",
      "app.marketplace_order_return_window",
      "app.marketplace_order_returns_json",
      "app.marketplace_order_search_match",
      "app.marketplace_order_state_guard",
      "app.marketplace_order_stock",
      "app.marketplace_order_stock_alert",
      "app.marketplace_order_summary",
      "app.marketplace_order_tab_statuses",
      "app.marketplace_refuse_own_showroom",
      "app.marketplace_return_actions",
      "app.marketplace_return_can_start",
      "app.marketplace_return_days",
      "app.marketplace_return_decide",
      "app.marketplace_return_doc",
      "app.marketplace_return_escalate",
      "app.marketplace_return_event",
      "app.marketplace_return_evidence_can_read",
      "app.marketplace_return_evidence_metadata",
      "app.marketplace_return_items_sync_trg",
      "app.marketplace_return_notify",
      "app.marketplace_return_order_payment",
      "app.marketplace_return_refund_cap",
      "app.marketplace_return_role",
      "app.marketplace_return_status_sync_trg",
      "app.marketplace_return_summary",
      "app.marketplace_return_sync_quantity",
      "app.marketplace_return_timer_tick",
      "app.marketplace_return_value",
      "app.marketplace_return_window_end",
      "app.marketplace_return_window_json",
      "app.marketplace_timer_close",
      "app.marketplace_timer_handle",
      "app.marketplace_timer_next_remind",
      "app.marketplace_timer_open",
      "app.marketplace_unchecked_receipt_cancelled",
      "app.marketplace_user_belongs_to_seller",
      "app.marketplace_variant_label",
      "app.normalize_org_name",
      "app.resolve_city",
      "app.resolve_governorate",
      "app.set_updated_at",
      "app.showroom_publish_guard",
      "app.upload_abandon_after",
      "app.upload_counts",
      "app.upload_exempt",
      "app.upload_limits_assert",
      "app.upload_used_bytes",
      "app.user_facing_email",
      "public.admin_backup_request",
      "public.admin_marketplace_payment_complaint_decide",
      "public.admin_marketplace_payment_complaint_get",
      "public.admin_marketplace_payment_complaint_take",
      "public.admin_marketplace_payment_complaints",
      "public.admin_marketplace_return_decide",
      "public.admin_marketplace_return_get",
      "public.admin_marketplace_return_remind_seller",
      "public.admin_marketplace_returns",
      "public.admin_marketplace_seller_preset_save",
      "public.admin_upload_exemption_add",
      "public.admin_upload_exemption_remove",
      "public.admin_upload_limits_get",
      "public.admin_upload_limits_set",
      "public.admin_upload_subject_search",
      "public.backup_report_run",
      "public.ix_marketplace_cart_items_variant",
      "public.ix_mp_buyer_addr_events_user",
      "public.ix_mp_buyer_addresses_user",
      "public.ix_mp_complaint_events_complaint",
      "public.ix_mp_complaints_order",
      "public.ix_mp_complaints_state_created",
      "public.ix_mp_evidence_order",
      "public.ix_mp_evidence_return",
      "public.ix_mp_orders_buyer_placed",
      "public.ix_mp_orders_number_trgm",
      "public.ix_mp_orders_seller_placed",
      "public.ix_mp_proofs_session",
      "public.ix_mp_return_events_return",
      "public.ix_mp_return_items_item",
      "public.ix_mp_returns_buyer",
      "public.ix_mp_returns_queue",
      "public.ix_mp_returns_seller",
      "public.ix_mp_sessions_buyer",
      "public.ix_mp_sessions_expiry",
      "public.ix_mp_timers_expiry",
      "public.ix_mp_timers_remind",
      "public.marketplace_buyer_address_delete",
      "public.marketplace_buyer_address_events",
      "public.marketplace_buyer_address_events.*",
      "public.marketplace_buyer_address_events_id_seq",
      "public.marketplace_buyer_address_events_id_seq.*",
      "public.marketplace_buyer_address_events_pkey",
      "public.marketplace_buyer_address_save",
      "public.marketplace_buyer_address_set_default",
      "public.marketplace_buyer_addresses",
      "public.marketplace_buyer_addresses.*",
      "public.marketplace_buyer_addresses_pkey",
      "public.marketplace_buyer_cancel_refund_confirm",
      "public.marketplace_buyer_checkout_readiness",
      "public.marketplace_buyer_order_cancel_v2",
      "public.marketplace_buyer_order_get_v2",
      "public.marketplace_buyer_orders_v2",
      "public.marketplace_buyer_phone_status",
      "public.marketplace_buyer_proof_request_upload",
      "public.marketplace_buyer_receipt_resubmit_confirm",
      "public.marketplace_buyer_receipt_resubmit_request_upload",
      "public.marketplace_buyer_refund_confirm",
      "public.marketplace_buyer_return_cancel",
      "public.marketplace_buyer_return_create",
      "public.marketplace_buyer_return_eligibility",
      "public.marketplace_buyer_return_evidence_confirm",
      "public.marketplace_buyer_return_evidence_remove",
      "public.marketplace_buyer_return_get",
      "public.marketplace_buyer_return_mark_shipped",
      "public.marketplace_buyer_return_request_upload",
      "public.marketplace_buyer_returns",
      "public.marketplace_cart_get",
      "public.marketplace_cart_items",
      "public.marketplace_cart_items.*",
      "public.marketplace_cart_merge",
      "public.marketplace_cart_merges",
      "public.marketplace_cart_merges.*",
      "public.marketplace_cart_own_sellers",
      "public.marketplace_cart_replace",
      "public.marketplace_checkout_confirm",
      "public.marketplace_checkout_prepare",
      "public.marketplace_checkout_receipt_confirm",
      "public.marketplace_checkout_receipt_remove",
      "public.marketplace_checkout_receipt_request_upload",
      "public.marketplace_checkout_sessions",
      "public.marketplace_checkout_sessions.*",
      "public.marketplace_checkout_sessions_pkey",
      "public.marketplace_checkout_sessions_purge",
      "public.marketplace_invoice_number_seq",
      "public.marketplace_invoice_number_seq.*",
      "public.marketplace_order_cancellations",
      "public.marketplace_order_cancellations.*",
      "public.marketplace_order_cancellations_order_id_key",
      "public.marketplace_order_cancellations_pkey",
      "public.marketplace_order_events.ck_mp_order_events_payload",
      "public.marketplace_order_events.ck_mp_order_events_role",
      "public.marketplace_order_events.marketplace_unchecked_receipt_cancelled",
      "public.marketplace_order_events.payload",
      "public.marketplace_order_invoice_get",
      "public.marketplace_order_invoices",
      "public.marketplace_order_invoices.*",
      "public.marketplace_order_invoices_invoice_number_key",
      "public.marketplace_order_invoices_order_id_key",
      "public.marketplace_order_invoices_pkey",
      "public.marketplace_order_items.ck_mp_order_items_returned",
      "public.marketplace_order_items.free_shipping",
      "public.marketplace_order_items.image_id",
      "public.marketplace_order_items.non_returnable",
      "public.marketplace_order_items.product_slug",
      "public.marketplace_order_items.quantity_returned",
      "public.marketplace_order_items.variant_label",
      "public.marketplace_order_reason_presets",
      "public.marketplace_order_refunds",
      "public.marketplace_order_refunds.*",
      "public.marketplace_order_refunds_pkey",
      "public.marketplace_order_refunds_return_id_key",
      "public.marketplace_order_shipments",
      "public.marketplace_order_shipments.*",
      "public.marketplace_order_shipments_order_id_key",
      "public.marketplace_order_shipments_pkey",
      "public.marketplace_order_waybill_get",
      "public.marketplace_orders.address_id",
      "public.marketplace_orders.address_snapshot",
      "public.marketplace_orders.balance_due_egp",
      "public.marketplace_orders.checkout_session_id",
      "public.marketplace_orders.ck_mp_orders_deposit",
      "public.marketplace_orders.ck_mp_orders_estimate",
      "public.marketplace_orders.ck_mp_orders_paid",
      "public.marketplace_orders.ck_mp_orders_payment_method",
      "public.marketplace_orders.ck_mp_orders_payment_status",
      "public.marketplace_orders.ck_mp_orders_source",
      "public.marketplace_orders.ck_mp_orders_speed",
      "public.marketplace_orders.ck_mp_orders_status",
      "public.marketplace_orders.ck_mp_orders_stock_state",
      "public.marketplace_orders.ck_mp_orders_stock_v2",
      "public.marketplace_orders.delivery_estimate_earliest",
      "public.marketplace_orders.delivery_estimate_latest",
      "public.marketplace_orders.delivery_speed",
      "public.marketplace_orders.latitude",
      "public.marketplace_orders.longitude",
      "public.marketplace_orders.marketplace_orders_address_id_fkey",
      "public.marketplace_orders.marketplace_orders_checkout_session_id_fkey",
      "public.marketplace_orders.paid_now_egp",
      "public.marketplace_orders.placed_at",
      "public.marketplace_orders.preparing_at",
      "public.marketplace_orders.ready_at",
      "public.marketplace_orders.shipped_at",
      "public.marketplace_orders.source",
      "public.marketplace_orders.stock_state",
      "public.marketplace_orders.trg_marketplace_orders_own_showroom",
      "public.marketplace_orders.trg_marketplace_orders_state_guard",
      "public.marketplace_payment_complaint_events",
      "public.marketplace_payment_complaint_events.*",
      "public.marketplace_payment_complaint_events_pkey",
      "public.marketplace_payment_complaint_events_sequence_seq",
      "public.marketplace_payment_complaint_events_sequence_seq.*",
      "public.marketplace_payment_complaint_file",
      "public.marketplace_payment_complaints",
      "public.marketplace_payment_complaints.*",
      "public.marketplace_payment_complaints_pkey",
      "public.marketplace_payment_proofs.checkout_session_id",
      "public.marketplace_payment_proofs.ck_mp_proofs_declared",
      "public.marketplace_payment_proofs.ck_mp_proofs_owner",
      "public.marketplace_payment_proofs.ck_mp_proofs_purpose",
      "public.marketplace_payment_proofs.ck_mp_proofs_status",
      "public.marketplace_payment_proofs.declared_amount_egp",
      "public.marketplace_payment_proofs.marketplace_payment_proofs_checkout_session_id_fkey",
      "public.marketplace_payment_proofs.order_id",
      "public.marketplace_payment_proofs.purpose",
      "public.marketplace_products.non_returnable",
      "public.marketplace_products.non_returnable.authenticated.SELECT",
      "public.marketplace_products.non_returnable.service_role.SELECT",
      "public.marketplace_public_product",
      "public.marketplace_return_complaint_file",
      "public.marketplace_return_events",
      "public.marketplace_return_events.*",
      "public.marketplace_return_events_pkey",
      "public.marketplace_return_events_sequence_seq",
      "public.marketplace_return_events_sequence_seq.*",
      "public.marketplace_return_evidence",
      "public.marketplace_return_evidence.*",
      "public.marketplace_return_evidence_object_key_key",
      "public.marketplace_return_evidence_pkey",
      "public.marketplace_return_items",
      "public.marketplace_return_items.*",
      "public.marketplace_return_items_pkey",
      "public.marketplace_return_number_seq",
      "public.marketplace_return_number_seq.*",
      "public.marketplace_return_reason_rules",
      "public.marketplace_return_reason_rules.*",
      "public.marketplace_return_reason_rules_pkey",
      "public.marketplace_return_requests",
      "public.marketplace_return_requests.*",
      "public.marketplace_return_requests_pkey",
      "public.marketplace_return_requests_request_number_key",
      "public.marketplace_seller_cancel_refund_record",
      "public.marketplace_seller_exchange_fulfil",
      "public.marketplace_seller_image_request_upload",
      "public.marketplace_seller_message_presets.ck_marketplace_seller_presets_action",
      "public.marketplace_seller_order_action",
      "public.marketplace_seller_order_get_v2",
      "public.marketplace_seller_order_shipment_update",
      "public.marketplace_seller_orders_page_v2",
      "public.marketplace_seller_product_get",
      "public.marketplace_seller_product_returnability_set",
      "public.marketplace_seller_refund_record",
      "public.marketplace_seller_return_decide",
      "public.marketplace_seller_return_get",
      "public.marketplace_seller_return_receive",
      "public.marketplace_seller_return_settings",
      "public.marketplace_seller_return_settings.*",
      "public.marketplace_seller_return_settings_get",
      "public.marketplace_seller_return_settings_pkey",
      "public.marketplace_seller_return_settings_save",
      "public.marketplace_seller_returns_page",
      "public.marketplace_timers",
      "public.marketplace_timers.*",
      "public.marketplace_timers_pkey",
      "public.marketplace_timers_run",
      "public.media_storage_attest",
      "public.media_storage_reserve",
      "public.media_upload_abandon",
      "public.my_upload_exempt",
      "public.notifications.ck_notifications_event_type_known",
      "public.organization_media_resolve",
      "public.pk_marketplace_cart_items",
      "public.pk_marketplace_cart_merges",
      "public.portfolio_item_create",
      "public.upload_limit_events",
      "public.upload_limit_events.*",
      "public.upload_limit_events_id_seq",
      "public.upload_limit_events_id_seq.*",
      "public.upload_limit_events_pkey",
      "public.upload_limit_exemptions",
      "public.upload_limit_exemptions.*",
      "public.upload_limit_exemptions_pkey",
      "public.upload_limit_settings",
      "public.upload_limit_settings.*",
      "public.upload_limit_settings_pkey",
      "public.uq_mp_return_items",
      "public.uq_mp_returns_buyer_idem",
      "public.uq_mp_sessions_buyer_key",
      "public.uq_upload_exemption_org",
      "public.uq_upload_exemption_user",
      "public.ux_mp_buyer_addresses_default",
      "public.ux_mp_complaints_open_order",
      "public.ux_mp_orders_checkout_session",
      "public.ux_mp_returns_active_per_order",
      "public.ux_mp_timers_active",
      "public.video_upload_begin",
    ] },
  "media+m1": { fixes: ["media", "m1"], recovery: "forward-fix", applied: 207, latest: BASE, pending: [MEDIA, M1], preContract: BASE, postContract: M1,
    changed: ["app.media_storage_key_assign", "public.media_migration_target_key", "public.media_migration_switch", "public.media_migration_rollback",
      "public.my_registration_state", "app.profile_completion", "public.admin_users_directory"] },
};

// prod-marketplace-v2 (PRODUCTION, target "production"): the COMBINED Production plan (owner decision 2026-11-24): the seven marketplace-v2 migrations plus the slug migration, 237 -> 245, ONE plain push.
// Production is at 237 / 20261122090002 (prod-catchup applied by the owner from main 8302aee9 on 2026-11-23, RUNTIME_STATE; re-read live by production-preflight.sh, which refuses any other
// history). "changed" = the marketplace-v2 list plus SLUG_CHANGED (each measured separately by the scratch proofs; base -> slug is checked as one diff by marketplace-slug-scratch-proof.mjs).
// Recovery: TWO pinned forward-fixes, in this order: marketplace-slug, then marketplace-v2. freshBackup: a restore-verified PRODUCTION snapshot taken at >= 237 migrations is required.
PLANS["prod-marketplace-v2"] = { ...PLANS["marketplace-v2"], target: "production", fixes: ["marketplace-stock-notify", "marketplace-slug", "marketplace-v2"], pending: [...MV2_PENDING, ...SLUG_PENDING, ...STOCK_PENDING],
  postContract: STOCK_PENDING.at(-1), changed: [...new Set([...PLANS["marketplace-v2"].changed, ...SLUG_CHANGED, ...STOCK_CHANGED])] };

// prod-marketplace-orders (PRODUCTION, target "production"): everything on main after Production's 246 / 20261124120001 (read live 2026-11-28, re-read by production-preflight.sh):
// the marketplace-orders migrations, the marketplace-clarity ones and the marketplace-retest one, 246 -> 267, ONE plain push. Derived from the three Acceptance plans so the lists cannot drift apart.
// "changed" = the union of the measured lists; marketplace-orders-prod-scratch-proof.mjs measured that one 246 -> 267 push changes exactly that union.
// The permission contract after is the retest plan's. Recovery: the pinned forward-fixes in THIS order: marketplace-retest (only once its migration is applied), marketplace-clarity (only once its
// migrations are applied), then marketplace-orders; a restore-verified PRODUCTION snapshot taken at >= 246 migrations is mandatory.
PLANS["prod-marketplace-orders"] = { ...PLANS["marketplace-orders"], target: "production", fixes: ["marketplace-retest", "marketplace-clarity", "marketplace-orders"],
  pending: [...ORD_PENDING, ...CLARITY_PENDING, ...RETEST_PENDING], postContract: PLANS["marketplace-retest"].postContract,
  changed: [...new Set([...PLANS["marketplace-orders"].changed, ...PLANS["marketplace-clarity"].changed, ...PLANS["marketplace-retest"].changed])] };

// prod-notes-backup-console: PRODUCTION, 267 -> 269. The two migrations Acceptance took one at a time (plans marketplace-notes and backup-console), in ONE plain push, on top of Production after
// prod-marketplace-orders. "changed" = the union of the two measured lists; backup-console-prod-scratch-proof.mjs measured that one push changes exactly that union. Neither migration creates a table, but
// the notes one changes live order and return behaviour, so a restore-verified PRODUCTION snapshot taken at >= 267 migrations is mandatory. Recovery, in THIS order: backup-console (only once its migration
// is applied; roll the frontend back first), then the notes fix. The notes fix pinned for Acceptance refuses after ANY later migration, which in this plan includes the backup console one, so the plan pins
// a second copy that differs in that one guard line. To undo both, the two files must reach Production as ONE new migration: once a recovery migration is recorded, the notes fix refuses (see the runbook).
PLANS["prod-notes-backup-console"] = { ...PLANS["marketplace-notes"], target: "production", fixes: ["backup-console", "marketplace-notes-with-backup-console"], freshBackup: true,
  pending: [...NOTES_PENDING, ...BACKUP_CONSOLE_PENDING], postContract: PLANS["backup-console"].postContract,
  changed: [...new Set([...PLANS["marketplace-notes"].changed, ...PLANS["backup-console"].changed])] };

// prod-return-notes: PRODUCTION, 269 -> 271. The two migrations Acceptance took one at a time (plans marketplace-exchange-notice and marketplace-return-notes), in ONE plain push, on top of Production
// after prod-notes-backup-console. "changed" = the union of the two measured lists; return-notes-prod-scratch-proof.mjs measured that one push changes exactly that union. No table, column, function or
// grant is added, but template rows are rewritten and live return behaviour changes, so a restore-verified PRODUCTION snapshot taken at >= 269 migrations is mandatory. Recovery, in THIS order:
// marketplace-return-notes (only once its migration is applied; roll the frontend back first), then the exchange fix. The exchange fix pinned for Acceptance refuses after ANY later migration, which in
// this plan includes the return notes one, so the plan pins a second copy that differs in that one guard line. To undo both, the two files must reach Production as ONE new migration (see the runbook).
PLANS["prod-return-notes"] = { ...PLANS["marketplace-exchange-notice"], target: "production", fixes: ["marketplace-return-notes", "marketplace-exchange-notice-with-return-notes"], freshBackup: true,
  pending: [...EXCHANGE_NOTICE_PENDING, ...RETURN_NOTES_PENDING], postContract: PLANS["marketplace-return-notes"].postContract,
  changed: [...new Set([...PLANS["marketplace-exchange-notice"].changed, ...PLANS["marketplace-return-notes"].changed])] };

// prod-admin-users-location: PRODUCTION, 271 -> 272. One CREATE OR REPLACE of public.admin_users_directory (same signature and grants, so the permission contract does not move); no table, data or
// grant change. "changed" was NOT measured on a scratch database: it follows from that single statement, and a read of Production (271) and Acceptance (272) on 2026-12-05 found every other function
// of public and app equal apart from whitespace, with equal grants. catalog-diff.mjs enforces it after the push.
PLANS["prod-admin-users-location"] = { target: "production", fixes: ["admin-users-location"], recovery: "forward-fix", freshBackup: true, applied: 271, latest: RETURN_NOTES_PENDING.at(-1),
  pending: ADMIN_USERS_LOCATION_PENDING, preContract: BACKUP_CONSOLE_PENDING[0], postContract: BACKUP_CONSOLE_PENDING[0], changed: ["public.admin_users_directory"] };

// Measured by site-media-scratch-proof.mjs (see the plans below). CI run 47660968570 (PR #353).
const SITE_MEDIA_CHANGED = [
    "app.site_content_check", "app.site_media_guard", "public.admin_site_media_abandon", "public.admin_site_media_delete",
    "public.admin_site_media_finalize", "public.admin_site_media_list", "public.admin_site_media_prepare", "public.site_media",
    "public.site_media.content_type", "public.site_media.created_at", "public.site_media.delete_reason", "public.site_media.deleted_at",
    "public.site_media.deleted_by", "public.site_media.id", "public.site_media.label", "public.site_media.ready_at",
    "public.site_media.sha256", "public.site_media.site_media_deleted_ck", "public.site_media.site_media_facts_ck", "public.site_media.site_media_guard",
    "public.site_media.site_media_key_ck", "public.site_media.site_media_key_uq", "public.site_media.site_media_label_ck", "public.site_media.site_media_pkey",
    "public.site_media.site_media_sha_ck", "public.site_media.site_media_size_ck", "public.site_media.site_media_status_ck", "public.site_media.site_media_type_ck",
    "public.site_media.size_bytes", "public.site_media.status", "public.site_media.storage_key", "public.site_media.uploaded_by",
    "public.site_media_key_uq", "public.site_media_pkey", "public.site_media_public", "public.site_media_status_idx"
];
const PROD_SITE_CONTENT_MEDIA_CHANGED = [
    "app.site_content_append_only", "app.site_content_check", "app.site_content_reason", "app.site_content_require",
    "app.site_media_guard", "app.site_page_lock", "public.admin_site_media_abandon", "public.admin_site_media_delete",
    "public.admin_site_media_finalize", "public.admin_site_media_list", "public.admin_site_media_prepare", "public.admin_site_page",
    "public.admin_site_page_discard_draft", "public.admin_site_page_publish", "public.admin_site_page_restore", "public.admin_site_page_save_draft",
    "public.admin_site_page_unpublish", "public.admin_site_pages", "public.site_media", "public.site_media.content_type",
    "public.site_media.created_at", "public.site_media.delete_reason", "public.site_media.deleted_at", "public.site_media.deleted_by",
    "public.site_media.id", "public.site_media.label", "public.site_media.ready_at", "public.site_media.sha256",
    "public.site_media.site_media_deleted_ck", "public.site_media.site_media_facts_ck", "public.site_media.site_media_guard", "public.site_media.site_media_key_ck",
    "public.site_media.site_media_key_uq", "public.site_media.site_media_label_ck", "public.site_media.site_media_pkey", "public.site_media.site_media_sha_ck",
    "public.site_media.site_media_size_ck", "public.site_media.site_media_status_ck", "public.site_media.site_media_type_ck", "public.site_media.size_bytes",
    "public.site_media.status", "public.site_media.storage_key", "public.site_media.uploaded_by", "public.site_media_key_uq",
    "public.site_media_pkey", "public.site_media_public", "public.site_media_status_idx", "public.site_page_events",
    "public.site_page_events.action", "public.site_page_events.actor_id", "public.site_page_events.at", "public.site_page_events.id",
    "public.site_page_events.page_key", "public.site_page_events.reason", "public.site_page_events.site_page_events_action_check", "public.site_page_events.site_page_events_append_only",
    "public.site_page_events.site_page_events_pkey", "public.site_page_events.site_page_events_reason_check", "public.site_page_events.version_number", "public.site_page_events_id_seq",
    "public.site_page_events_id_seq.is_called", "public.site_page_events_id_seq.last_value", "public.site_page_events_id_seq.log_cnt", "public.site_page_events_page_idx",
    "public.site_page_events_pkey", "public.site_page_versions", "public.site_page_versions.content", "public.site_page_versions.id",
    "public.site_page_versions.number", "public.site_page_versions.page_key", "public.site_page_versions.published_at", "public.site_page_versions.published_by",
    "public.site_page_versions.site_page_versions_append_only", "public.site_page_versions.site_page_versions_id_page_uq", "public.site_page_versions.site_page_versions_number_ck", "public.site_page_versions.site_page_versions_number_uq",
    "public.site_page_versions.site_page_versions_page_key_fkey", "public.site_page_versions.site_page_versions_pkey", "public.site_page_versions_id_page_uq", "public.site_page_versions_id_seq",
    "public.site_page_versions_id_seq.is_called", "public.site_page_versions_id_seq.last_value", "public.site_page_versions_id_seq.log_cnt", "public.site_page_versions_number_uq",
    "public.site_page_versions_pkey", "public.site_pages", "public.site_pages.draft", "public.site_pages.draft_updated_at",
    "public.site_pages.draft_updated_by", "public.site_pages.draft_version", "public.site_pages.key", "public.site_pages.kind",
    "public.site_pages.published_version_id", "public.site_pages.site_pages_key_ck", "public.site_pages.site_pages_kind_ck", "public.site_pages.site_pages_pkey",
    "public.site_pages.site_pages_published_fk", "public.site_pages_pkey", "public.site_published_page"
];

// engineer-account: 273 -> 281, OUT OF ORDER (reviewed): Acceptance already holds 20261206090001 (site_content, PR #345), which sorts after these eight, so the push uses --include-all. New tables and a column, so a restore-verified snapshot of >= 273 is mandatory; the two forward-fixes only close Engineer registration and
// restore profile completion. "changed" was MEASURED on a CI runner by engineer-account-scratch-proof.mjs (run 47541203822), not written by hand.
PLANS["engineer-account"] = { fixes: ["engineer-registration-gate", "engineer-completion"], recovery: "forward-fix", freshBackup: true, outOfOrder: true, applied: 273, latest: "20261206090001",
  pending: ENGINEER_PENDING, preContract: "scripts/hosted-db/pre-contracts/engineer-account-pre.json", postContract: "20261206090001", changed: [
      "app._public_profile_routes", "app.coming_soon_account_types", "app.profile_completion",
      "app.profile_completion_before_engineer_steps", "app.reauth_target_normalize", "app.request_visible_to",
      "app.require_engineer", "app.viewer_product_audience", "public.engineer_collection_change",
      "public.engineer_collection_entries", "public.engineer_collection_entries.collection_id", "public.engineer_collection_entries.collection_id.authenticated.SELECT",
      "public.engineer_collection_entries.collection_id.service_role.INSERT", "public.engineer_collection_entries.collection_id.service_role.REFERENCES", "public.engineer_collection_entries.collection_id.service_role.SELECT",
      "public.engineer_collection_entries.collection_id.service_role.UPDATE", "public.engineer_collection_entries.created_at", "public.engineer_collection_entries.created_at.authenticated.SELECT",
      "public.engineer_collection_entries.created_at.service_role.INSERT", "public.engineer_collection_entries.created_at.service_role.REFERENCES", "public.engineer_collection_entries.created_at.service_role.SELECT",
      "public.engineer_collection_entries.created_at.service_role.UPDATE", "public.engineer_collection_entries.engineer_collection_entries_collection_id_fkey", "public.engineer_collection_entries.engineer_collection_entries_entity_type_check",
      "public.engineer_collection_entries.engineer_collection_entries_pkey", "public.engineer_collection_entries.engineer_entries_owner_read", "public.engineer_collection_entries.entity_id",
      "public.engineer_collection_entries.entity_id.authenticated.SELECT", "public.engineer_collection_entries.entity_id.service_role.INSERT", "public.engineer_collection_entries.entity_id.service_role.REFERENCES",
      "public.engineer_collection_entries.entity_id.service_role.SELECT", "public.engineer_collection_entries.entity_id.service_role.UPDATE", "public.engineer_collection_entries.entity_type",
      "public.engineer_collection_entries.entity_type.authenticated.SELECT", "public.engineer_collection_entries.entity_type.service_role.INSERT", "public.engineer_collection_entries.entity_type.service_role.REFERENCES",
      "public.engineer_collection_entries.entity_type.service_role.SELECT", "public.engineer_collection_entries.entity_type.service_role.UPDATE", "public.engineer_collection_entries_pkey",
      "public.engineer_collections", "public.engineer_collections.created_at", "public.engineer_collections.created_at.authenticated.SELECT",
      "public.engineer_collections.created_at.service_role.INSERT", "public.engineer_collections.created_at.service_role.REFERENCES", "public.engineer_collections.created_at.service_role.SELECT",
      "public.engineer_collections.created_at.service_role.UPDATE", "public.engineer_collections.engineer_collections_kind_check", "public.engineer_collections.engineer_collections_name_check",
      "public.engineer_collections.engineer_collections_owner_id_fkey", "public.engineer_collections.engineer_collections_owner_read", "public.engineer_collections.engineer_collections_pkey",
      "public.engineer_collections.id", "public.engineer_collections.id.authenticated.SELECT", "public.engineer_collections.id.service_role.INSERT",
      "public.engineer_collections.id.service_role.REFERENCES", "public.engineer_collections.id.service_role.SELECT", "public.engineer_collections.id.service_role.UPDATE",
      "public.engineer_collections.kind", "public.engineer_collections.kind.authenticated.SELECT", "public.engineer_collections.kind.service_role.INSERT",
      "public.engineer_collections.kind.service_role.REFERENCES", "public.engineer_collections.kind.service_role.SELECT", "public.engineer_collections.kind.service_role.UPDATE",
      "public.engineer_collections.name", "public.engineer_collections.name.authenticated.SELECT", "public.engineer_collections.name.service_role.INSERT",
      "public.engineer_collections.name.service_role.REFERENCES", "public.engineer_collections.name.service_role.SELECT", "public.engineer_collections.name.service_role.UPDATE",
      "public.engineer_collections.owner_id", "public.engineer_collections.owner_id.authenticated.SELECT", "public.engineer_collections.owner_id.service_role.INSERT",
      "public.engineer_collections.owner_id.service_role.REFERENCES", "public.engineer_collections.owner_id.service_role.SELECT", "public.engineer_collections.owner_id.service_role.UPDATE",
      "public.engineer_collections_owner", "public.engineer_collections_pkey", "public.engineer_collections_read",
      "public.engineer_one_saved_collection", "public.engineer_request_context", "public.engineer_request_context.engineer_request_context_location_check",
      "public.engineer_request_context.engineer_request_context_owner_read", "public.engineer_request_context.engineer_request_context_pkey", "public.engineer_request_context.engineer_request_context_request_id_fkey",
      "public.engineer_request_context.engineer_request_context_showroom_ids_check", "public.engineer_request_context.location", "public.engineer_request_context.location.authenticated.SELECT",
      "public.engineer_request_context.location.service_role.INSERT", "public.engineer_request_context.location.service_role.REFERENCES", "public.engineer_request_context.location.service_role.SELECT",
      "public.engineer_request_context.location.service_role.UPDATE", "public.engineer_request_context.request_id", "public.engineer_request_context.request_id.authenticated.SELECT",
      "public.engineer_request_context.request_id.service_role.INSERT", "public.engineer_request_context.request_id.service_role.REFERENCES", "public.engineer_request_context.request_id.service_role.SELECT",
      "public.engineer_request_context.request_id.service_role.UPDATE", "public.engineer_request_context.showroom_ids", "public.engineer_request_context.showroom_ids.authenticated.SELECT",
      "public.engineer_request_context.showroom_ids.service_role.INSERT", "public.engineer_request_context.showroom_ids.service_role.REFERENCES", "public.engineer_request_context.showroom_ids.service_role.SELECT",
      "public.engineer_request_context.showroom_ids.service_role.UPDATE", "public.engineer_request_context_pkey", "public.engineer_request_context_read",
      "public.engineer_request_location", "public.engineer_request_save", "public.forget_known_device",
      "public.individual_save_professional", "public.known_devices", "public.known_devices.device_id",
      "public.known_devices.device_id.authenticated.SELECT", "public.known_devices.device_id.service_role.INSERT", "public.known_devices.device_id.service_role.REFERENCES",
      "public.known_devices.device_id.service_role.SELECT", "public.known_devices.device_id.service_role.UPDATE", "public.known_devices.first_seen_at",
      "public.known_devices.first_seen_at.authenticated.SELECT", "public.known_devices.first_seen_at.service_role.INSERT", "public.known_devices.first_seen_at.service_role.REFERENCES",
      "public.known_devices.first_seen_at.service_role.SELECT", "public.known_devices.first_seen_at.service_role.UPDATE", "public.known_devices.known_devices_select_own",
      "public.known_devices.known_devices_user_agent_check", "public.known_devices.known_devices_user_id_fkey", "public.known_devices.last_seen_at",
      "public.known_devices.last_seen_at.authenticated.SELECT", "public.known_devices.last_seen_at.service_role.INSERT", "public.known_devices.last_seen_at.service_role.REFERENCES",
      "public.known_devices.last_seen_at.service_role.SELECT", "public.known_devices.last_seen_at.service_role.UPDATE", "public.known_devices.last_session_id",
      "public.known_devices.last_session_id.authenticated.SELECT", "public.known_devices.last_session_id.service_role.INSERT", "public.known_devices.last_session_id.service_role.REFERENCES",
      "public.known_devices.last_session_id.service_role.SELECT", "public.known_devices.last_session_id.service_role.UPDATE", "public.known_devices.pk_known_devices",
      "public.known_devices.user_agent", "public.known_devices.user_agent.authenticated.SELECT", "public.known_devices.user_agent.service_role.INSERT",
      "public.known_devices.user_agent.service_role.REFERENCES", "public.known_devices.user_agent.service_role.SELECT", "public.known_devices.user_agent.service_role.UPDATE",
      "public.known_devices.user_id", "public.known_devices.user_id.authenticated.SELECT", "public.known_devices.user_id.service_role.INSERT",
      "public.known_devices.user_id.service_role.REFERENCES", "public.known_devices.user_id.service_role.SELECT", "public.known_devices.user_id.service_role.UPDATE",
      "public.my_active_sessions", "public.my_unavailable_periods", "public.pk_known_devices",
      "public.profile_public_routes", "public.profile_public_routes.id", "public.profile_public_routes.id.anon.SELECT",
      "public.profile_public_routes.id.authenticated.SELECT", "public.profile_public_routes.id.service_role.SELECT", "public.profile_public_routes.persona",
      "public.profile_public_routes.persona.anon.SELECT", "public.profile_public_routes.persona.authenticated.SELECT", "public.profile_public_routes.persona.service_role.SELECT",
      "public.profile_public_routes.username", "public.profile_public_routes.username.anon.SELECT", "public.profile_public_routes.username.authenticated.SELECT",
      "public.profile_public_routes.username.service_role.SELECT", "public.profile_set_gender", "public.profile_unavailable_period_owner",
      "public.profile_unavailable_periods", "public.profile_unavailable_periods.ends_on", "public.profile_unavailable_periods.ends_on.authenticated.SELECT",
      "public.profile_unavailable_periods.ends_on.service_role.INSERT", "public.profile_unavailable_periods.ends_on.service_role.REFERENCES", "public.profile_unavailable_periods.ends_on.service_role.SELECT",
      "public.profile_unavailable_periods.ends_on.service_role.UPDATE", "public.profile_unavailable_periods.id", "public.profile_unavailable_periods.id.authenticated.SELECT",
      "public.profile_unavailable_periods.id.service_role.INSERT", "public.profile_unavailable_periods.id.service_role.REFERENCES", "public.profile_unavailable_periods.id.service_role.SELECT",
      "public.profile_unavailable_periods.id.service_role.UPDATE", "public.profile_unavailable_periods.profile_unavailable_period_order", "public.profile_unavailable_periods.profile_unavailable_periods_pkey",
      "public.profile_unavailable_periods.profile_unavailable_periods_user_id_fkey", "public.profile_unavailable_periods.starts_on", "public.profile_unavailable_periods.starts_on.authenticated.SELECT",
      "public.profile_unavailable_periods.starts_on.service_role.INSERT", "public.profile_unavailable_periods.starts_on.service_role.REFERENCES", "public.profile_unavailable_periods.starts_on.service_role.SELECT",
      "public.profile_unavailable_periods.starts_on.service_role.UPDATE", "public.profile_unavailable_periods.unavailable_read_own", "public.profile_unavailable_periods.user_id",
      "public.profile_unavailable_periods.user_id.authenticated.SELECT", "public.profile_unavailable_periods.user_id.service_role.INSERT", "public.profile_unavailable_periods.user_id.service_role.REFERENCES",
      "public.profile_unavailable_periods.user_id.service_role.SELECT", "public.profile_unavailable_periods.user_id.service_role.UPDATE", "public.profile_unavailable_periods_pkey",
      "public.profiles.ck_profiles_gender_values", "public.profiles.gender", "public.profiles.gender.authenticated.SELECT",
      "public.profiles.gender.service_role.SELECT", "public.purchase_request_save", "public.remove_unavailable_period",
      "public.revoke_my_session", "public.set_unavailable_period", "public.touch_known_device"
  ] };

// site-media: 20261206120001 (PR #352), 281 -> 282, IN ORDER (it sorts after Acceptance's latest 20261206090001; the Engineer migrations are older and keep the latest at 20261206090001). It needs engineer-account FIRST:
// the permission contracts are cumulative (20261206090001.json and 20261206120001.json both hold the Engineer functions), so Acceptance must hold them before preContract 20261206090001 can match, and engineer-account's
// own gate (applied 273, latest 20261206090001) refuses once this migration is applied. One new table, six functions, one trigger function, and app.site_content_check REPLACED (the 20261206090001 body is the forward-fix),
// so a restore-verified snapshot taken at >= 281 migrations is mandatory (none is pinned yet) and recovery is the pinned forward-fix, which refuses once public.site_media holds a row.
// "changed" was MEASURED on a CI runner by site-media-scratch-proof.mjs (workflow site-media-apply-proof), not written by hand; the same script fails when it differs from this list.
PLANS["site-media"] = { fixes: ["site-media"], recovery: "forward-fix", freshBackup: true, applied: 281, latest: SITE_CONTENT_PENDING[0],
  pending: SITE_MEDIA_PENDING, preContract: SITE_CONTENT_PENDING[0], postContract: SITE_MEDIA_PENDING[0], changed: SITE_MEDIA_CHANGED };

// engineer-site-media: Acceptance 273 -> 282, ONE push with --include-all of the eight Engineer migrations (older than Acceptance's latest 20261206090001, so out of order) and 20261206120001 (site media, newer,
// so in order). It replaces the two-step order "engineer-account, then site-media" that the first version of these plans assumed: 20261206120001 is on main, so it is pending on Acceptance next to the Engineer
// migrations, and the dry run of engineer-account would list nine (the gate of 2026-12-06 refused it). The permission contracts are cumulative, so the pre-contract is engineer-account's and the post-contract
// site-media's. "changed" is the union of the two measured lists; it was NOT measured as one run, but both are sets of catalog objects and the catalog-diff after the push enforces it. New tables and a replaced
// function: a restore-verified snapshot taken at >= 273 migrations is mandatory. Recovery: site-media-remove.sql undoes the last migration only; the Engineer migrations have the two forward-fixes of
// engineer-account (registration gate, profile completion) and otherwise only the snapshot.
PLANS["engineer-site-media"] = { ...PLANS["engineer-account"], fixes: [...PLANS["engineer-account"].fixes, "site-media"], inOrderTail: SITE_MEDIA_PENDING,
  pending: [...ENGINEER_PENDING, ...SITE_MEDIA_PENDING], postContract: SITE_MEDIA_PENDING[0],
  changed: [...new Set([...PLANS["engineer-account"].changed, ...SITE_MEDIA_CHANGED])].sort() };
// Hosted Acceptance gives service_role NO privileges on a table the migrations create (the default ACL of postgres in public has none; so do site_pages, notifications, ...), while the CI database
// the lists were measured on does. The first real apply (2026-12-06) therefore reported 88 "expected change missing", all of them service_role column grants on the five new Engineer tables.
// `changed` stays the measured list (the CI proofs compare it exactly); the hosted catalog diff expects it WITHOUT these entries (see hostedExpected), and still refuses any other missing or unexpected change.
export const CI_ONLY_SERVICE_ROLE = /^public\.(engineer_collections|engineer_collection_entries|engineer_request_context|known_devices|profile_unavailable_periods)\..+\.service_role\.[A-Z]+$/;
for (const name of ["engineer-account", "engineer-site-media"]) PLANS[name].hostedDefaultAcl = true;
export const hostedExpected = (P) => (P.hostedDefaultAcl ? P.changed.filter((x) => !CI_ONLY_SERVICE_ROLE.test(x)) : P.changed);
// Once 20261206120001 is in the repository, engineer-account alone can no longer pass the gate (nine are pending); it stays for the history of the plan and for a checkout without that migration.

// prod-site-content-media: PRODUCTION, 280 -> 282, ONE plain push of 20261206090001 (site content, PR #345) and 20261206120001 (site media, PR #352). Production is at 272 / 20261205090001 once prod-admin-users-location is applied;
// a plain push would also take the eight Engineer migrations (they sort before these two), so this plan starts AFTER Production holds them (280 / 20261205150008). No Production plan for the Engineer migrations exists yet:
// until one does, the dry run lists ten migrations and this gate refuses. "changed" was MEASURED by the same proof script (state = 272 + Engineer, then both migrations in one go). Two new tables, so a restore-verified PRODUCTION
// snapshot taken at >= 280 is mandatory. Recovery: the pinned site-media forward-fix undoes the second migration only; the first one (tables, no function-only undo) has NO forward-fix and is undone only by that snapshot.
PLANS["prod-site-content-media"] = { target: "production", fixes: ["site-media"], recovery: "forward-fix", freshBackup: true, applied: 280, latest: ENGINEER_PENDING.at(-1),
  pending: [...SITE_CONTENT_PENDING, ...SITE_MEDIA_PENDING], preContract: ENGINEER_PENDING.at(-1), postContract: SITE_MEDIA_PENDING[0], changed: PROD_SITE_CONTENT_MEDIA_CHANGED };

// prod-engineer-site-media: PRODUCTION, 272 -> 282, ONE plain push of ten migrations: the eight Engineer ones (20261205150001..08, PR #296), 20261206090001 (site content, PR #345) and 20261206120001 (site media, PR #352).
// Read-only on Production (2026-12-07): 272 applied, latest 20261205090001, none of the new tables exist, and every pending version sorts AFTER the latest applied, so no --include-all (unlike Acceptance, where the
// Engineer migrations were older than 20261206090001). Production holds nothing newer, so this is the ONLY plan that can pass the dry run today: main carries all ten, and a plan for the Engineer migrations alone
// (or prod-site-content-media on top of them) would be refused as the dry run lists ten, exactly the lapse of the first Acceptance order. The permission contract does not move before 20261206120001 for Production's
// 272 state: preContract is the one prod-admin-users-location verified (20261129130001), postContract is site-media's. "changed" is the union of the Engineer list and the site-content/site-media list, both MEASURED on a
// scratch database, and NOT measured as one run; catalog-diff.mjs enforces it after the push. Hosted Production gives service_role no privileges on tables the migrations create (default ACL of postgres in public,
// read 2026-12-07), as Acceptance does, so the hosted diff uses hostedExpected (without the 88 CI-only service_role grants). New tables and a column: a restore-verified PRODUCTION snapshot taken at >= 272 migrations is
// mandatory (none is pinned for 272). Recovery: the pinned forward-fixes engineer-registration-gate, engineer-completion and site-media; the rest of the Engineer migrations and site content have only the snapshot.
PLANS["prod-engineer-site-media"] = { target: "production", fixes: [...PLANS["engineer-account"].fixes, "site-media"], recovery: "forward-fix", freshBackup: true, hostedDefaultAcl: true, applied: 272, latest: ADMIN_USERS_LOCATION_PENDING.at(-1),
  pending: [...ENGINEER_PENDING, ...SITE_CONTENT_PENDING, ...SITE_MEDIA_PENDING], preContract: BACKUP_CONSOLE_PENDING[0], postContract: SITE_MEDIA_PENDING[0],
  changed: [...new Set([...PLANS["engineer-account"].changed, ...PROD_SITE_CONTENT_MEDIA_CHANGED])].sort() };

// prod-unified-product: PRODUCTION, 282 -> 312 in ONE plain push (docs/operations/UNIFIED_PRODUCT_PRODUCTION_PLAN_20261210.md): gallery, PDF, video, product code,
// warranty, units, reviews, View-As (with pg_cron), the unified product (ADR-0042), the seller logo and the brand pages. There is NO forward-fix: recovery is a
// restore of a restore-verified snapshot taken at 282 (none is pinned yet, so the recovery gate refuses until the owner takes one).
export const UNIFIED_PRODUCT_PENDING = [
  "20261207100001", "20261208100001", "20261208120001", "20261208140001", "20261208150001", "20261208160001",
  "20261208160002", "20261209100001", "20261209110001", "20261209120001", "20261209130001", "20261209140001",
  "20261209150001", "20261209160001", "20261209170001", "20261209180001", "20261209190001", "20261209200001",
  "20261209210001", "20261209220001", "20261210090001", "20261210100001", "20261210110001", "20261210120001",
  "20261210130001", "20261210140001", "20261210150001", "20261210160001", "20261212090001", "20261212100001",
];
// "changed" is MEASURED by unified-product-scratch-proof.mjs on a throwaway CI database (workflow unified-product-apply-proof) and pinned here.
const UNIFIED_PRODUCT_CHANGED = [];
PLANS["prod-unified-product"] = { target: "production", fixes: [], recovery: "snapshot-restore", freshBackup: true, applied: 282, latest: SITE_MEDIA_PENDING[0],
  pending: UNIFIED_PRODUCT_PENDING, preContract: SITE_MEDIA_PENDING[0], postContract: UNIFIED_PRODUCT_PENDING.at(-1), changed: UNIFIED_PRODUCT_CHANGED };

/**
 * Recovery evidence (re-pinned 2026-11-11). Every plan's migrations replace or add functions only: CREATE OR REPLACE FUNCTION /
 * CREATE FUNCTION plus REVOKE/GRANT, no table DDL and no top-level DML. Applying them rewrites no stored row (proven for the media
 * migration by row digests, see P1-EVIDENCE 8.4), BUT they do change runtime behaviour (the three M1 functions; the media trigger
 * function and the media switch/rollback semantics), so "function-only" is not "no behaviour change".
 * Recovery for such a change is a locally tested FORWARD-FIX (a new migration), pinned here by sha256 and checked before the
 * password prompt. A data restore of a backup is not the recovery path and no backup is required for these plans.
 *   m1     forward-fix/m1-restore-previous.sql
 *   m3a    forward-fix/m3a-restore-previous.sql  (re-creates the previous consume/directory/detail and drops the new save overload; proven
 *          locally: M3a + this script gives a catalog fingerprint identical to the pre-M3a one)
 *   media  forward-fix/media-restore-previous.sql  (has a data-safety guard: it refuses once a switched object holds an ids-only key,
 *          i.e. it is only valid before the Track C copy rehearsal calls media_migration_switch under the new semantics)
 * An optional --backup-label is accepted only if it is in RESTORE_VERIFIED_SNAPSHOTS (restore PASS recorded in aladdin-backups).
 * That snapshot is a historical reference, NOT a current full recovery point: taken at 203 migrations, it does not cover later data
 * changes. A fresh restore-tested backup stays mandatory before M2, M3, Auth metadata cleanup, audit-log redaction, the Track C
 * media copy (media_migration_switch calls) and any Production step.
 */
export const RESTORE_VERIFIED_SNAPSHOTS = {
  "aladdin-acceptance-20261108T094450Z": { backupRun: "42468447400", restoreRun: "42469078723", tables: 167, rows: 2584, migrations: 203 },
  // 2026-11-16: taken and restore-tested with Acceptance at 218 migrations (latest 20261116090001); the fresh snapshot the marketplace plan needs.
  "aladdin-acceptance-20261116T152127Z": { backupRun: "43895224195", restoreRun: "43896940335", tables: 172, rows: 3149, migrations: 218 },
  // 2026-11-22: taken and restore-tested (CLI 3.2.0) with Acceptance at 232 migrations (latest 20261116100014); the fresh snapshot the media-notify plan needs.
  "aladdin-acceptance-20261122T100424Z": { backupRun: "45010533680", restoreRun: "45019578075", tables: 202, rows: 3815, migrations: 232 },
  // 2026-11-24: taken (backup run 45364945893, ledger succeeded, complete coverage verified) and restore-tested (restore run 45373385249: RESULT PASS, sha256 e21e447db3fd4764f5a1ea4366df90c032d2e5415aab8db939d063c8ab6b39b8, schema fingerprint exact,
  // 207 tables / 3895 rows exact, R2 media inventory exact: 22 files) with Acceptance at 237 migrations (latest 20261122090002). The fresh snapshot the marketplace-v2 plan needs.
  "aladdin-acceptance-20261124T092536Z": { backupRun: "45364945893", restoreRun: "45373385249", tables: 207, rows: 3895, migrations: 237 },
  // 2026-11-26: taken (backup run 45835425956) and restore-tested (restore run 45847352834: RESULT PASS, CLI 3.2.0 with the gotrue v2.199.0 pin, 213 tables / 3999 rows
  // exact) with Acceptance at 246 migrations (latest 20261124120001). The fresh snapshot the marketplace-orders plan needs.
  "aladdin-acceptance-20261126T140613Z": { backupRun: "45835425956", restoreRun: "45847352834", tables: 213, rows: 3999, migrations: 246 },
  // 2026-12-06: scheduled daily backup run 47595482788 (complete coverage verified) and restore-tested (restore run 47630420021: RESULT PASS, sha256 689bd74a954575de9cdb91a403173d256dce6f98466b27ba3db9439e154476d3,
  // 237 tables / 4801 rows exact, R2 media inventory exact: 36 files, 21 of 21 sampled restored) with Acceptance at 273 migrations (latest 20261206090001). The fresh snapshot the engineer-account plan needs.
  "aladdin-acceptance-20261206T015522Z": { backupRun: "47595482788", restoreRun: "47630420021", tables: 237, rows: 4801, migrations: 273 },
};
/** Restore-verified PRODUCTION snapshots (label must start with aladdin-production-). A label is pinned here only after its restore test reported RESULT: PASS; every other Production label is refused. */
export const PRODUCTION_RESTORE_VERIFIED_SNAPSHOTS = {
  // 2026-12-07: taken (scheduled backup run 47727688772 in aladdin-backups, 01:14Z, coverage verified, ledger succeeded) and restore-tested (restore run 47810245070: RESULT PASS, sha256 536463829395d3d58a5a5b6c0b21a0c43e10a69c8d55244be44194d19b26cb2d,
  // schema fingerprint exact, 234 tables / 34671 rows exact, R2 media inventory exact: 1380 files, 21 of 21 sampled restored, site bucket 0 objects) with Production at 272 migrations (latest 20261205090001). The snapshot the prod-engineer-site-media plan needs.
  // A restore loses everything written after 01:14Z on 2026-12-07.
  "aladdin-production-20261207T011500Z": { backupRun: "47727688772", restoreRun: "47810245070", tables: 234, rows: 34671, migrations: 272 },
  // 2026-12-05: taken (daily backup run 47471592621) and restore-tested (restore run 47527345113: RESULT PASS, sha256 6fdc6e5723ea770280dd937e23ede8dc1ea2aca494df81f751437315559310b6,
  // schema fingerprint exact, 234 tables / 34346 rows exact, R2 media inventory exact: 1380 files, 21 of 21 sampled restored) with Production at 271 migrations (latest 20261130090001). The snapshot the prod-admin-users-location plan needs.
  "aladdin-production-20261205T030940Z": { backupRun: "47471592621", restoreRun: "47527345113", tables: 234, rows: 34346, migrations: 271 },
  // 2026-11-23: taken (backup run 45194259216, complete coverage verified, ledger succeeded) and restore-tested (restore run 45199513364: RESULT PASS,
  // sha256 e030c87a32873a200dd55066d039a5fd0dfb1c746e7d033b5eaf9aebbaa354ff, schema fingerprint exact, 172 tables / 32355 rows exact, R2 media inventory exact: 1313 files,
  // 21 of 21 sampled restored with the recorded sha256) with Production at 210 migrations (latest 20261112090001). The snapshot the prod-catchup plan needs.
  "aladdin-production-20261123T142725Z": { backupRun: "45194259216", restoreRun: "45199513364", tables: 172, rows: 32355, migrations: 210 },
  // 2026-11-24: taken (backup run 45405013111, ledger succeeded, complete coverage verified) and restore-tested (restore run 45406400001: RESULT PASS, sha256 9a3fa46f7f3e9f17122db58b69acc731435eeff534d5b8e5bb056e72d2151d9a,
  // schema fingerprint exact, 207 tables / 33001 rows exact, R2 media inventory exact: 1318 files, 21 of 21 sampled restored) with Production at 237 migrations (latest 20261122090002). The snapshot the prod-marketplace-v2 plan needs.
  "aladdin-production-20261124T133628Z": { backupRun: "45405013111", restoreRun: "45406400001", tables: 207, rows: 33001, migrations: 237 },
  // 2026-11-29: taken (backup run 46240248949, ledger succeeded, complete coverage verified) and restore-tested (restore run 46241334449: RESULT PASS, sha256 9b06844c9f768790ca57675dbf0174b5a5d583e865663c9105350fbf88e86260,
  // schema fingerprint exact, 213 tables / 33617 rows exact, R2 media inventory exact: 1361 files, 21 of 21 sampled restored) with Production at 246 migrations (latest 20261124120001). The snapshot the prod-marketplace-orders plan needs.
  "aladdin-production-20261129T075658Z": { backupRun: "46240248949", restoreRun: "46241334449", tables: 213, rows: 33617, migrations: 246 },
  // 2026-11-29: taken (backup run 46254615776, ledger succeeded, complete coverage verified) and restore-tested (restore run 46255281480: RESULT PASS, sha256 8e9da92de52c3cdc1bed6ede44fce5a79ebbb94b42994dd3f063e59a0deade02,
  // schema fingerprint exact, 234 tables / 33738 rows exact, R2 media inventory exact: 1361 files, 21 of 21 sampled restored) with Production at 267 migrations (latest 20261128150001). The snapshot the prod-notes-backup-console plan needs.
  "aladdin-production-20261129T105528Z": { backupRun: "46254615776", restoreRun: "46255281480", tables: 234, rows: 33738, migrations: 267 },
  // 2026-11-30: taken (backup run 46455578128, ledger succeeded, complete coverage verified) and restore-tested (restore run 46457408419: RESULT PASS, sha256 0caeac12380a06268c94f99e07ea41b50bf6bc29989076ff384194b246abb143,
  // schema fingerprint exact, 234 tables / 34065 rows exact, R2 media inventory exact: 1364 files, 21 of 21 sampled restored) with Production at 269 migrations (latest 20261129130001). The snapshot the prod-return-notes plan needs.
  "aladdin-production-20261130T155446Z": { backupRun: "46455578128", restoreRun: "46457408419", tables: 234, rows: 34065, migrations: 269 },
};
export const FORWARD_FIX = {
  // site-media: puts app.site_content_check back to its 20261206090001 body, drops the 6 functions, the trigger function and public.site_media. Refuses (RAISE, nothing changed) after a later migration, while
  // public.site_media holds any row, while a page names an uploaded picture or once another function uses one of them. Bytes in the bucket are not touched. Rehearsed by site-media-scratch-proof.mjs.
  "site-media": { file: "forward-fix/site-media-remove.sql", sha256: "928595718e66a9346a46c77da6a215e0aa2a59a2bbb70dde2a3b2f791895f62e" },
  // engineer-registration-gate: see docs/operations/ENGINEER_RELEASE_ROLLBACK_PLAN_20261129.md. Rehearsed by engineer-account-scratch-proof.mjs.
  "engineer-registration-gate": { file: "forward-fix/engineer-registration-gate-restore-previous.sql", sha256: "3989f6614d65a7db7364294b3057439125392dc736c19c6cb93cf5de58f792ba" },
  // engineer-completion: see docs/operations/ENGINEER_RELEASE_ROLLBACK_PLAN_20261129.md. Rehearsed by engineer-account-scratch-proof.mjs.
  "engineer-completion": { file: "forward-fix/engineer-completion-restore-previous.sql", sha256: "cf6ab05fd954a34a4ae650086d3689b9e4d5b78ebb853cd4797c121f6676a23e" },
  // admin-users-location: restores public.admin_users_directory to its 20261122090001 definition. Refuses (RAISE, nothing changed) after a later migration.
  "admin-users-location": { file: "forward-fix/admin-users-location-restore-previous.sql", sha256: "a2bcbc14fafd61fbaaba7820b4ace834c29621dd4839e8ac9472fa86a198fc47" },
  // marketplace-exchange-notice-with-return-notes: the exchange-notice fix for a database that took both migrations in one push (plan prod-return-notes). Same SQL,
  // except that the return notes migration does not count as "later". Proved by return-notes-prod-scratch-proof.mjs.
  "marketplace-exchange-notice-with-return-notes": { file: "forward-fix/marketplace-exchange-notice-restore-previous-with-return-notes.sql", sha256: "605055879ac5de6fc457d7df9ec6a388a1b12593628595a5b7719697d25a1345" },
  // marketplace-notes-with-backup-console: the marketplace-notes fix for a database that took both migrations in one push (plan prod-notes-backup-console). Same SQL, except that the backup console
  // migration does not count as "later". Proved by backup-console-prod-scratch-proof.mjs.
  "marketplace-notes-with-backup-console": { file: "forward-fix/marketplace-notes-restore-previous-with-backup-console.sql", sha256: "a271a79028f2e0158278a939ccdb24116d8437ff7cd49b253b356c01d9df46cd" },
  // backup-console: drops the 3 added functions. Refuses (RAISE, nothing changed) after a later migration or once another function uses one of them. Proved by
  // backup-console-scratch-proof.mjs.
  "backup-console": { file: "forward-fix/backup-console-remove.sql", sha256: "359d2fcec072fe1ae1f071b48b6e81c650ab69d1d5b9499d765044fbc36e94a9" },
  // marketplace-clarity: restores the definitions the two migrations replace, the 3 CHECK constraints, and removes the 2 helpers and 3 seeded templates. Refuses
  // (RAISE, nothing changed) once a row uses the new values or a new template was edited. Proved by marketplace-clarity-scratch-proof.mjs.
  "marketplace-clarity": { file: "forward-fix/marketplace-clarity-restore-previous.sql", sha256: "3694eb9f87591fbb0d797c359513e42923372d093975829278b31a10a400fa2e" },
  // marketplace-retest: restores the 6 replaced definitions and drops the money helper. Refuses (RAISE, nothing changed) after a later migration or once another
  // function uses the helper. Proved by marketplace-retest-scratch-proof.mjs.
  "marketplace-retest": { file: "forward-fix/marketplace-retest-restore-previous.sql", sha256: "199ffa8b8f563cc75e833c2967862c9c69ce0206941952817b1fb3defca62b5c" },
  // marketplace-notes: restores the 4 replaced definitions and the CHECK constraint, drops the helper and the new template. Refuses (RAISE, nothing changed)
  // after a later migration, once a notification of the new kind exists, once the template was edited or another function uses the helper. Proved by
  // marketplace-notes-scratch-proof.mjs.
  "marketplace-notes": { file: "forward-fix/marketplace-notes-restore-previous.sql", sha256: "2d34a47e6bd112d883be77454f88381d36221c619a7566ddd2d3bbc25d11e4be" },
  // marketplace-exchange-notice: restores the replaced function and the CHECK constraint and deletes the new template. Refuses (RAISE, nothing changed) after a
  // later migration, once a notification of the new kind exists or once the template was edited. Proved by marketplace-exchange-notice-scratch-proof.mjs.
  "marketplace-exchange-notice": { file: "forward-fix/marketplace-exchange-notice-restore-previous.sql", sha256: "7095a1928a2e0ccb44a9bf88f5f632e040a0d50f6f41da71b3809eec3bdb582f" },
  // marketplace-return-notes: restores 6 functions, 11 templates' defaults and the preset constraint and deletes the 6 seeded ready messages. Refuses (RAISE,
  // nothing changed) after a later migration, once a ready message of the new kinds was added or edited, or once a changed template was edited. Proved by
  // marketplace-return-notes-scratch-proof.mjs.
  "marketplace-return-notes": { file: "forward-fix/marketplace-return-notes-restore-previous.sql", sha256: "f5fda4570bb3d0462c07c0247dc56f3984e2be45edcb58de8ab92c78176205d0" },
  // marketplace: refuses (RAISE) while any seller/product/order/import/stock row or marketplace media object exists; never deletes user data.
  // It is the only recovery of the "marketplace" plan. It restores exactly the media functions and constraint the 14 Marketplace migrations
  // re-created, so it is valid at 218 too (the verification migrations never touch them).
  // verification: restores what 20261115090002..006 changed. Those migrations are already applied on Acceptance, so NO plan uses it today;
  // kept (reviewed, pinned) for a future rollback of them. It does NOT undo the rows they wrote (only a restore-tested backup can).
  // marketplace-slug: drops the slug trigger and its 2 functions (20261124090001). Refuses (RAISE before any change) when another trigger, function body or object depends on them, or
  // when the trigger is not the expected one. The backfilled organizations.slug values are data and are NOT reverted. Combined Production undo order: marketplace-slug, THEN marketplace-v2.
  // marketplace-stock-notify: restores app.marketplace_stock_notify() to its exact pre-plan definition (md5 pinned in the file) and the DEFAULT texts + variables of the two stock templates
  // (20261124120001). Refuses (RAISE) when an admin edit uses product_name_ar / product_name_en. Admin overrides, version and written notifications are never touched. Undo order: stock-notify, slug, v2.
  "marketplace-stock-notify": { file: "forward-fix/marketplace-stock-notify-restore-previous.sql", sha256: "f43144328992e2067bef7b10dadf244660a958d7108a79650841322ac34f7450" },
  "marketplace-slug": { file: "forward-fix/marketplace-slug-remove.sql", sha256: "efd63ab7a3e48b56a70377fc4d16589a980c623d616e5eee5fe53b1c1f7b58a0" },
  marketplace: { file: "forward-fix/marketplace-remove.sql", sha256: "72bdfd9b68ef88f85338321d4eb79c711e2d0be3bbf1e708a96b001dee58b734" },
  // media-notify: refuses (RAISE) once an admin changed a limit or template or any notification was written from a template; never deletes user data.
  "media-notify": { file: "forward-fix/media-notify-remove.sql", sha256: "807149eb92e650ae6e3ffccea420fca110ba3a6bf3eed44f9a1be8f799ace6a5" },
  // registration-gate: function-only. Restores app.api_pre_request, app.admin_user_status_tab and public.admin_users_directory to their exact pre-plan definitions (md5 of
  // pg_get_functiondef and of the comment equal the live Acceptance values read before the plan) and drops the two added functions. Touches no data.
  "registration-gate": { file: "forward-fix/registration-gate-restore-previous.sql", sha256: "39f99de6d09a5a7d1b5e0250091ec2eadaa37c56c55b3e382857fe43daf22d18" },
  // prod-catchup: the NON-table part of the Production catch-up. Restores 14 functions to their exact PRODUCTION definitions (md5 of pg_get_functiondef and of the comment read live on
  // Production 2026-11-23), the showroom review trigger + guard (with the owner-only ACL), the two constraints and drops the 5 functions the catch-up adds. The table parts are the
  // "media-notify" and "marketplace" forward-fixes (re-proved against Production's pre-state: Production pre-state + 27 migrations + the three files = identical catalog fingerprint).
  // Undo order: media-notify, marketplace, prod-catchup.
  "prod-catchup": { file: "forward-fix/prod-catchup-restore-previous.sql", sha256: "1137c10d511193a4cee599a1105b5a3bbb6ae714fdd5f04b753a932c3740ce7a" },
  // marketplace-orders: removes the 18 migrations after 246 and maps the legacy orders back. Refuses (RAISE, nothing changed) once the new application wrote any row
  // or a seeded row was edited. Proved from the full plan and from every partly applied state by marketplace-orders-scratch-proof.mjs.
  "marketplace-orders": { file: "forward-fix/marketplace-orders-remove.sql", sha256: "436b2f648bcda0284bbc262188f2e6aeae33eb87275267e676c0fb03f6939e1c" },
  "marketplace-v2": { file: "forward-fix/marketplace-v2-remove.sql", sha256: "6f2e8ec3b8bbdba721245479165240ef51608da61396cc4ae9250fddb4fabc6a" },
  verification: { file: "forward-fix/verification-restore-previous.sql", sha256: "a50cd460c243b3580927c1f8b8e84ec1cc1109048c9b08b055a06b470570fcac" },
  m1: { file: "forward-fix/m1-restore-previous.sql", sha256: "5fe0da1eb5f08143b52ff90c41294d7e0e45ed7b7017926b6296898acfd28045" },
  m3a: { file: "forward-fix/m3a-restore-previous.sql", sha256: "d4161977e7664e3345d000ee87503fd3a5983935c81257dd082c0a5ef0b43ec3" },
  media: { file: "forward-fix/media-restore-previous.sql", sha256: "4f0f4ce33ed49ca85555756ff7186a33da6d3b6cca17f391da9bc4daf735f270" },
};
/** Versions on this checkout newer than the plan's latest applied that the plan does not list, and plan versions missing from the checkout (empty = the plan matches main). */
export function pendingDrift({ plan: name, localVersions }) {
  const P = plan(name);
  return {
    unplanned: localVersions.filter((v) => v > P.latest && !P.pending.includes(v)).sort(),
    missing: P.pending.filter((v) => !localVersions.includes(v))
  };
}
/** forwardFixSha256: { <fix name>: <sha256 of the file in this checkout, or undefined> } for every fix the plan needs. */
export function checkRecovery({ plan: name, label, forwardFixSha256 = {} }) {
  const P = plan(name), p = [];
  const prod = P.target === "production";
  const REG = prod ? PRODUCTION_RESTORE_VERIFIED_SNAPSHOTS : RESTORE_VERIFIED_SNAPSHOTS;
  // A plan that creates tables is not recoverable by function-only forward-fixes alone (they never restore rows), so it needs a pinned,
  // restore-verified snapshot taken AFTER Acceptance reached the plan's starting history (its migrations count must be >= plan.applied).
  if (P.freshBackup) {
    const snap = label ? REG[label] : undefined;
    if (!label) p.push(`plan ${name} needs --backup-label of a fresh restore-verified snapshot (migrations >= ${P.applied})`);
    else if (snap && snap.migrations < P.applied) p.push(`snapshot ${label} has ${snap.migrations} migrations; plan ${name} needs one taken at ${P.applied} or later`);
  }
  if (label && !Object.prototype.hasOwnProperty.call(REG, label)) {
    p.push(`backup label ${label} is not a pinned restore-verified ${prod ? "PRODUCTION " : ""}snapshot (${Object.keys(REG).join(", ") || "none pinned"}); add it to RESTORE_VERIFIED_SNAPSHOTS only after its restore test reports RESULT: PASS`);
  }
  for (const fx of P.fixes) {
    const F = FORWARD_FIX[fx];
    if (!F) { p.push(`plan ${name} needs forward-fix "${fx}" but none is pinned`); continue; }
    const got = forwardFixSha256[fx];
    if (got !== F.sha256) p.push(`forward-fix ${F.file} is missing or its sha256 (${got ?? "none"}) differs from the pinned ${F.sha256}`);
  }
  return p;
}
export const plan = (name) => {
  const p = PLANS[name];
  if (!p) throw new Error(`unknown plan "${name}"; expected one of ${Object.keys(PLANS).join(", ")}`);
  return p;
};
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

export function checkAcceptance({ plan: name, list, dry, localVersions, target = "acceptance" }) {
  const P = plan(name), p = [];
  if ((P.target ?? "acceptance") !== target) p.push(`plan ${name} targets ${P.target ?? "acceptance"}, but this gate was run for ${target}`);
  const rows = list?.migrations ?? [];
  const remote = rows.filter((r) => r.remote).map((r) => String(r.remote)).sort();
  const pending = rows.filter((r) => r.local && !r.remote).map((r) => String(r.local)).sort();
  if (remote.length !== P.applied) p.push(`Acceptance has ${remote.length} applied migrations, expected ${P.applied}`);
  if (remote.at(-1) !== P.latest) p.push(`latest applied is ${remote.at(-1)}, expected ${P.latest}`);
  const remoteOnly = rows.filter((r) => r.remote && !r.local);
  if (remoteOnly.length) p.push(`remote-only (history drift): ${remoteOnly.map((r) => r.remote).join(", ")}`);
  if (!same(pending, P.pending)) p.push(`pending is [${pending.join(", ")}], expected exactly [${P.pending.join(", ")}]`);
  // plain push must be possible: every pending version is newer than the latest applied (no --include-all needed)
  // A plan flagged outOfOrder (reviewed, owner GO) is the one exception: ALL its pending versions must then sort before the latest applied
  // (the push uses --include-all); otherwise any out-of-order pending version is refused.
  const older = pending.filter((v) => remote.length && v < remote.at(-1));
  // An outOfOrder plan may also declare `inOrderTail`: pending versions that sort AFTER the latest applied and apply in order in the same --include-all push. Every other pending version must be older.
  if (P.outOfOrder) {
    const tail = P.inOrderTail ?? [], newer = pending.filter((v) => !older.includes(v));
    if (!same(newer, tail)) p.push(`plan ${name} is flagged outOfOrder: the pending versions newer than the latest applied (${remote.at(-1)}) are [${newer.join(", ")}], expected exactly [${tail.join(", ")}]`);
  }
  else if (older.length) p.push(`out-of-order pending (would need --include-all, not allowed here): ${older.join(", ")}`);
  const would = (dry?.migrations ?? []).map((f) => String(f).slice(0, 14));
  if (dry?.dryRun !== true) p.push("the dry run output does not say dryRun:true");
  if (!same(would, P.pending)) p.push(`dry run would push [${would.join(", ")}], expected exactly [${P.pending.join(", ")}]`);
  for (const v of P.pending) if (!localVersions.includes(v)) p.push(`migration file ${v} is not in this checkout`);
  return p;
}

/** After the real push: applied + pending.length applied, latest = last pending, none pending, no remote-only. */
export function checkAcceptancePost({ plan: name, list, target = "acceptance" }) {
  const P = plan(name), p = [];
  if ((P.target ?? "acceptance") !== target) p.push(`plan ${name} targets ${P.target ?? "acceptance"}, but this gate was run for ${target}`);
  const rows = list?.migrations ?? [];
  const remote = rows.filter((r) => r.remote).map((r) => String(r.remote)).sort();
  const want = P.applied + P.pending.length;
  if (remote.length !== want) p.push(`${remote.length} applied after the push, expected ${want}`);
  const wantLatest = P.outOfOrder ? (P.inOrderTail?.at(-1) ?? P.latest) : P.pending.at(-1);
  if (remote.at(-1) !== wantLatest) p.push(`latest applied is ${remote.at(-1)}, expected ${wantLatest}`);
  for (const v of P.pending) if (!remote.includes(v)) p.push(`${v} is not applied`);
  const pending = rows.filter((r) => r.local && !r.remote);
  if (pending.length) p.push(`still pending: ${pending.map((r) => r.local).join(", ")}`);
  const remoteOnly = rows.filter((r) => r.remote && !r.local);
  if (remoteOnly.length) p.push(`remote-only: ${remoteOnly.map((r) => r.remote).join(", ")}`);
  return p;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const j = (f) => JSON.parse(readFileSync(f, "utf8").replace(/^[^{]*/, ""));
  const target = process.env.GATE_TARGET === "production" ? "production" : "acceptance"; // set only by production-preflight.sh / production-apply.sh
  try {
    const [a, b, c, d] = process.argv.slice(2);
    if (a === "describe") {
      const P = plan(b);
      console.log(`PRE_CONTRACT=${P.preContract}\nPOST_CONTRACT=${P.postContract}\nRECOVERY=${P.recovery}
N_PENDING=${P.pending.length}\nPOST_APPLIED=${P.applied + P.pending.length}\nLATEST=${P.outOfOrder ? (P.inOrderTail?.at(-1) ?? P.latest) : P.pending.at(-1)}\nINCLUDE_ALL=${P.outOfOrder ? 1 : 0}\nPENDING_CSV=${P.pending.join(',')}
OUT_OF_ORDER_CSV=${P.pending.filter((v) => !(P.inOrderTail ?? []).includes(v)).join(',')}
PENDING_VERSIONS="${P.pending.join(" ")}"\nEXPECT_CHANGED='${hostedExpected(P).join(";")}'`);
      process.exit(0);
    }
    if (a === "drift") {
      // node acceptance-gate.mjs drift <plan> <migrations dir>
      const d = pendingDrift({ plan: b, localVersions: readdirSync(c).filter((f) => f.endsWith(".sql")).map((f) => f.slice(0, 14)) });
      if (d.unplanned.length || d.missing.length) { console.error(`plan ${b} does not match this checkout\n  - not in the plan: ${d.unplanned.join(", ") || "none"}\n  - in the plan but missing here: ${d.missing.join(", ") || "none"}\nUpdate PC_LATER / PC_LATER_CHANGED and the forward-fix coverage first (docs/operations/PRODUCTION_CATCHUP_PLAN_20261123.md).`); process.exit(1); }
      console.log(`plan ${b}: matches this checkout (${plan(b).pending.length} pending, none unplanned)`);
      process.exit(0);
    }
    if (a === "recovery") {
      // node acceptance-gate.mjs recovery <plan> <label|none> <scripts/hosted-db dir containing forward-fix/>
      const shas = {};
      for (const fx of plan(b).fixes) {
        const F = FORWARD_FIX[fx];
        try { shas[fx] = createHash("sha256").update(readFileSync(resolve(d, F.file))).digest("hex"); } catch { shas[fx] = undefined; }
      }
      const problems = checkRecovery({ plan: b, label: c === "none" ? "" : c, forwardFixSha256: shas });
      if ((plan(b).target ?? "acceptance") !== target) problems.unshift(`plan ${b} targets ${plan(b).target ?? "acceptance"}, but this gate was run for ${target}`);
      if (problems.length) { console.error("Acceptance recovery gate: REFUSED\n" + problems.map((x) => `  - ${x}`).join("\n")); process.exit(1); }
      const snap = c !== "none" ? RESTORE_VERIFIED_SNAPSHOTS[c] : null;
      console.log(`Acceptance recovery gate: ok (plan ${b}: forward-fix ${plan(b).fixes.map((x) => `${x} sha256 ${FORWARD_FIX[x].sha256.slice(0, 12)}`).join(", ")} verified${snap ? `; snapshot ${c} is a HISTORICAL reference (restore PASS run ${snap.restoreRun}, ${snap.migrations} migrations), not a current recovery point` : ""})`);
      process.exit(0);
    }
    if (a === "post") {
      const problems = checkAcceptancePost({ plan: b, list: j(c), target });
      if (problems.length) { console.error("Acceptance post-push gate: FAILED\n" + problems.map((x) => `  - ${x}`).join("\n")); process.exit(1); }
      const P = plan(b);
      console.log(`Acceptance post-push gate: ok (${P.applied + P.pending.length} applied, latest ${P.pending.at(-1)}, none pending)`);
      process.exit(0);
    }
    const problems = checkAcceptance({ plan: a, list: j(b), dry: j(c), localVersions: readdirSync(d).filter((f) => f.endsWith(".sql")).map((f) => f.slice(0, 14)), target });
    if (problems.length) { console.error("Acceptance gate: REFUSED\n" + problems.map((x) => `  - ${x}`).join("\n")); process.exit(1); }
    const P = plan(a);
    console.log(`Acceptance gate: ok (plan ${a}: ${P.applied} applied, latest ${P.latest}, exactly [${P.pending.join(", ")}] pending, plain push, no drift)`);
  } catch (e) { console.error(`UNUSABLE INPUT: ${e.message}`); process.exit(2); }
}
