# Subscription plans

**Status:** Approved by the owner 2026-12-19 · migration `20261219100001` (not applied anywhere)

## Purpose

Hold the plans catalogue behind the public `/plans` page, so the owner adds, edits and orders plans and features from
`/admin/plans` without a code change.

## Current decision

- Tables: `subscription_plans`, `plan_feature_groups`, `plan_features`, `plan_feature_values` (the draft catalogue);
  `plan_page_drafts` (one row: page texts, draft version, published pointer); `plan_page_versions` and
  `plan_page_events` (append-only). RLS is on, with no grant and no policy: access is through the functions.
- One JSON document is what the Admin saves, a publish snapshots, a restore writes back and `/plans` renders. The
  application validates it with `frontend/src/lib/plans/schema.ts`; `app.plans_check` validates it again.
- A save matches rows by `key`, so a kept plan or feature keeps its `id`. A later organization-to-plan link can rely on
  `subscription_plans.id` and `plan_features.key`.
- A save carries the draft version it was based on; an outdated one is refused (`stale draft`).
- The migration seeds a draft and publishes nothing.

| Function | Who | Returns |
|---|---|---|
| `plans_published()` | anyone | `{number, content}` or null; `hidden` plans and their feature values are left out (the stored version keeps them) |
| `admin_plans()` | `plans.view` | draft, draft version, published version, versions, events |
| `admin_plans_save_draft(content, expected_version)` | `plans.manage` | new draft version |
| `admin_plans_publish(expected_version, reason)` | `plans.manage` | version number |
| `admin_plans_restore(number, expected_version, reason)` | `plans.manage` | new draft version |
| `admin_plans_unpublish(reason)` | `plans.manage` | false when nothing was published |

## Not in this version

No organization is assigned to a plan, no limit is enforced, and there are no prices. A published limit (for example 10
products on Free) is a statement to visitors only.

## Verification

`supabase/tests/480_subscription_plans_test.sql`.
