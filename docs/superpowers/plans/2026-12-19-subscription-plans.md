# Subscription Plans Page and Admin Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A public `/plans` page whose content a Super Admin edits, publishes and restores from `/admin/plans`.

**Architecture:** Relational working tables hold the draft catalogue. One JSON document (`PlansDocument`) is what the admin saves, what a publish snapshots, what a restore writes back and what the public page renders. All access is through `SECURITY DEFINER` RPCs, following `supabase/migrations/20261206090001_site_content.sql`.

**Tech Stack:** Next.js App Router, React, TypeScript strict, zod, CSS modules (landing tokens), Supabase SQL + pgTAP, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-19-subscription-plans-design.md`

## Global Constraints

- Read root `AGENTS.md`, `supabase/AGENTS.md`, `frontend/AGENTS.md`, and `node_modules/next/dist/docs/` for any Next API used.
- Work in a new worktree on branch `feat/subscription-plans` from `origin/main`. `d:\marketplace` holds uncommitted home-page changes: do not touch them. Install with `pnpm install --frozen-lockfile --offline`.
- No local Docker: pgTAP runs only in CI. Never claim a database test passed before CI shows it.
- Never apply the migration to Acceptance or Production from this plan.
- No new runtime dependency.
- Permissions: `plans.view` (administrator, super_admin), `plans.manage` (super_admin).
- Colours, fonts, header and footer come from the landing page. No colour from the reference picture.
- Arabic is required in every text; English may be empty and falls back to Arabic.
- No assignment of plans to organizations, no limit enforcement, no prices.
- Nothing is published by the migration.

## Review Focus

1. Two admins save over each other: the second save is refused as stale, nothing is lost (Task 1, Task 4).
2. A plan or feature is deleted in the draft: the published page is unchanged until the next publish (Task 1).
3. Limit typed as `0`, negative, `1.5`, `1000001` or Arabic digits `١٠`: Arabic digits become `10`, the others are refused with a field message (Task 2).
4. A plan set to `hidden`: its card and column disappear, the rest still line up (Task 3).
5. Feature search matching nothing: an empty message, not a blank table (Task 3).

---

### Task 1: Database

**Files:**
- Create: `supabase/migrations/20261219100001_subscription_plans.sql`
- Create: `supabase/tests/480_subscription_plans_test.sql`
- Create: `docs/database/subscription-plans.md`
- Modify: `frontend/src/types/database.types.ts` (hand-add the tables and RPCs below)

**Interfaces:**
- Produces RPCs:
  - `plans_published() returns jsonb` (anon, authenticated): `{number, content}` or null.
  - `admin_plans() returns jsonb` (view): `{draft_version, draft, published: {number, published_at} | null, versions: [{number, published_at}], events: [{at, action, version_number, reason}]}`
  - `admin_plans_save_draft(p_content jsonb, p_expected_draft_version integer) returns integer`
  - `admin_plans_publish(p_expected_draft_version integer, p_reason text) returns integer` (version number)
  - `admin_plans_restore(p_number integer, p_expected_draft_version integer, p_reason text) returns integer` (new draft version)
  - `admin_plans_unpublish(p_reason text) returns boolean`
- Error messages (errcode `22023`): `stale draft`, `invalid plans content`, `unknown version`, `a reason of 3-500 characters is required`. Permission errors `42501`.

**Document shape** (`L` = `{ar, en}`):

```json
{"schema":1,
 "page":{"title":L,"subtitle":L,"tableTitle":L,"faqTitle":L,"faq":[{"q":L,"a":L}],"cta":{"title":L,"body":L,"primary":L,"secondary":L}},
 "plans":[{"key":"free","name":"Aladdin Free","status":"available","icon":"box","bullets":[L]}],
 "groups":[{"key":"products","title":L,"icon":"box","features":[{"key":"product_count","title":L,"type":"limit","values":{"free":{"included":true,"limit":10}}}]}]}
```

Array order is display order. `status`: `available|coming_soon|hidden`. `type`: `check|limit`. `limit: null` on an included limit feature means unlimited.

**Tables:** `subscription_plans`, `plan_feature_groups`, `plan_features`, `plan_feature_values` (PK feature, plan; both `on delete cascade`), `plan_page_drafts` (single row, `page jsonb`, `draft_version`), `plan_page_versions`, `plan_page_events`. Plans, groups and features have `key text unique check (key ~ '^[a-z][a-z0-9_]{0,39}$')`. The published pointer is `plan_page_drafts.published_version_id`. Versions and events are append-only; RLS on, no grant, no policy. Save **upserts by key** and deletes missing keys, so row ids survive for a later organization link.

- [ ] **Step 1: Write `480_subscription_plans_test.sql`** with the `act_as` helpers and seed users of `460_site_content_test.sql`, asserting:
  - no version exists after the migration; `plans_published()` is null
  - anon and authenticated have no table privilege on the seven tables; anon can execute only `plans_published()`
  - non-admin: `admin_plans()` throws `42501`; administrator reads, `save_draft` throws `42501`
  - Super Admin save returns `draft_version + 1`; saving again with the old number throws `stale draft`
  - `{"schema":1}`, a duplicate plan key, status `x`, limit `-1`, and a value for an unknown plan key each throw `invalid plans content`
  - publish returns `1` and `plans_published() -> 'content'` equals the saved document
  - after deleting a plan in the draft, `plans_published()` still contains it
  - a feature kept across two saves keeps the same `id`
  - restore of version 1 brings the plan back into `admin_plans() -> 'draft'`; restore of `9` throws `unknown version`
  - unpublish returns true then false; events record publish, restore, unpublish
  - `plans.view` belongs to administrator and super_admin, `plans.manage` to super_admin only
- [ ] **Step 2: Write the migration.** Permissions use `sort_order` 116 and 117. Seed the draft only:
  - plans: `free` (available, box), `plus`, `pro` (coming_soon, layers), `ultra` (coming_soon, gem); bullets from the spec's "نقاط الكروت"
  - groups/features and values exactly as the spec's table, keys: `products{product_count, product_options, product_images}`, `sales{orders, customers}`, `reports{sales_reports}`, `tools{team}`, `payments{cash_on_delivery, instapay}`
  - title `اختر الباقة المناسبة لنشاطك`; subtitle `خطط مرنة تناسب احتياجاتك وتساعدك على توسيع مبيعاتك والوصول لعملاء أكثر.`; table title `تفاصيل الباقات`; FAQ title `الأسئلة الشائعة`
  - FAQ: `هل أقدر أبدأ مجانًا؟` → `أيوه، باقة Aladdin Free متاحة الآن من غير أي رسوم.`; `هل الباقات المدفوعة متاحة الآن؟` → `لسه. Plus وPro وUltra هتتاح قريبًا.`; `متى ستكون باقات Plus وPro وUltra متاحة؟` → `هنعلن الموعد هنا أول ما يتحدد.`; `إزاي أضيف منتجاتي؟` → `بعد إنشاء حساب المعرض، افتح "منتجاتي" واضغط إضافة منتج.`; `إزاي أتواصل مع فريق الدعم؟` → `من صفحة "تواصل معنا".`
  - CTA: `ابدأ الآن مع علاء الدين` / `اعرض منتجاتك وخدماتك وابدأ رحلتك على المنصة.` / `ابدأ مجانًا` / `تواصل معنا`
  - English: a direct translation of each line.
- [ ] **Step 3: Hand-add types, write the database doc, commit** `feat(plans): subscription plans catalogue, draft and publish`.
- [ ] **Step 4: Push and open a draft PR** to run pgTAP in CI (ask the user first). Expected: `480_subscription_plans_test.sql` passes, no other test fails.

### Task 2: Document contract

**Files:** Create `frontend/src/lib/plans/schema.ts`, `frontend/src/lib/plans/schema.test.ts`

**Interfaces:** Produces `plansDocumentSchema` (zod), types `PlansDocument`, `Plan`, `FeatureGroup`, `Feature`, `L`; `text(l: L, locale: Locale): string`; `parseLimit(raw: string): number | null | "invalid"` (`""` → null).

Caps: 6 plans, 12 groups, 40 features per group, 20 FAQ items, names 60 and texts 500 characters.

- [ ] **Step 1: Failing tests**

```ts
expect(parseLimit("١٠")).toBe(10);
expect(parseLimit("")).toBeNull();
for (const bad of ["0", "-1", "1.5", "1000001", "abc"]) expect(parseLimit(bad)).toBe("invalid");
expect(text({ ar: "أ", en: "" }, "en")).toBe("أ");
expect(plansDocumentSchema.safeParse({ ...doc, plans: [doc.plans[0], doc.plans[0]] }).success).toBe(false);
```
(`doc` = a minimal valid document exported from `lib/plans/fixture.ts`, reused by later tasks.)

- [ ] **Step 2:** `pnpm exec vitest run src/lib/plans` → FAIL. **Step 3:** implement. **Step 4:** → PASS. **Step 5:** commit.

### Task 3: Public page

**Files:**
- Create: `frontend/src/app/plans/page.tsx`, `frontend/src/server/queries/plans.ts`, `frontend/src/features/plans/{plans-page.tsx,plan-table.tsx,plans-page.module.css,plans-page.test.tsx}`
- Create: `frontend/src/features/landing/brand/landing-brand-footer.tsx` (desktop footer moved out of `landing-brand.tsx`)
- Modify: `landing-brand.tsx`, `landing-brand-header.tsx`, `landing-brand-mobile-header.tsx`, `landing-brand-mobile.tsx`, `landing-brand-links.ts`, `landing-brand-content.ts`, `landing-brand-content.en.ts`

**Interfaces:**
- Produces `loadPublishedPlans(): Promise<PlansDocument | null>` (null on error, unpublished or invalid content); `<PlansPage doc={PlansDocument | null} locale={Locale} signedIn={boolean} />`.
- Header, mobile header and both footers gain `homeHref?: string` (default `""`), prefixed to every `#…` link, so `/plans` passes `homeHref="/"`.
- Footer link labels `الباقات والاشتراكات` / `Plans` → `/plans`, added to `platformLinks`.

- [ ] **Step 1: Failing tests** in `plans-page.test.tsx`:
  - `doc={null}` shows `قريبًا` and no table
  - `available` plan: link to `/auth/sign-up` (guest) or `/home` (signed in); `coming_soon` plan: disabled button `قريبًا`
  - a `hidden` plan appears in neither cards nor column headers, and each row has one cell per visible plan
  - included `limit: 10` renders `حتى 10`; `limit: null` renders `غير محدود`; not included renders `—`; every ✓/— cell has an accessible name (`متاحة` / `غير متاحة`)
  - searching `صور` leaves only that row and its group heading; searching `zzz` shows `لا توجد ميزة بهذا الاسم`
  - English with empty `en` falls back to Arabic
  - footer of `/` contains a link to `/plans`; header on `/plans` links `المتجر` to `/market` and `عن علاء الدين` to `/#why`
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3:** implement. The route copies `app/page.tsx` for cookies, locale, theme and `I18nMessagesProvider` with `landingMessages(locale)`, `dynamic = "force-dynamic"`. Table is a real `<table>` with `<th scope>`; below 900px it scrolls inside its own box with the first column `position: sticky; inset-inline-start: 0`. FAQ uses `<details>`. Colours only from `--lb-*` / `--landing-*` variables, so dark mode follows.
- [ ] **Step 4:** `pnpm exec vitest run src/features/plans src/features/landing src/app/page.test.tsx` → PASS. **Step 5:** commit.

### Task 4: Admin actions and access

**Files:** Create `frontend/src/server/actions/plans.ts`, `plans.test.ts`; modify `lib/permissions/admin.ts` (add `plans.view`, `plans.manage`, rule `"/admin/plans": "plans.view"`), `components/admin/admin-nav.tsx` (after site content, key `plans.title`), `lib/i18n/messages/{en,ar}.ts` (new `plans` namespace).

**Interfaces:** Produces `savePlansDraftAction(content: unknown, draftVersion: number)`, `publishPlansAction(draftVersion: number, reason: string)`, `restorePlansAction(number: number, draftVersion: number, reason: string)`, `unpublishPlansAction(reason: string)`, all `Promise<{ ok: boolean; code: string; issues?: {path: string; code: string}[] }>`.

- [ ] **Step 1: Failing tests**, modelled on `server/actions/media-limits.test.ts`: invalid document never reaches the RPC (`plans.errors.invalid` with `issues`); `42501` → `plans.errors.forbidden`; `stale draft` → `plans.errors.stale`; success revalidates `/admin/plans` and `/plans`; `requirementFor("/admin/plans")` is `"plans.view"`.
- [ ] **Step 2:** run → FAIL. **Step 3:** implement, following `server/actions/site-content.ts`. **Step 4:** run with `src/lib src/server/actions components/admin` → PASS. **Step 5:** commit.

### Task 5: Admin screen

**Files:** Create `frontend/src/app/admin/plans/page.tsx`, `frontend/src/features/admin/plans/{editor.tsx,plans-tab.tsx,features-tab.tsx,texts-tab.tsx,history-tab.tsx,editor-state.ts,editor-state.test.ts,editor.test.tsx}`

**Interfaces:**
- Consumes Task 2 types, Task 4 actions, `admin_plans()`.
- `editor-state.ts`: pure `(doc, ...) => PlansDocument` helpers `addPlan`, `removePlan(key)`, `addGroup`, `removeGroup(key)`, `addFeature(groupKey)`, `removeFeature(key)`, `move(list, index, -1|1)`, `setValue(featureKey, planKey, value)`. New keys are `p_`/`g_`/`f_` + 8 random `a-z0-9`; an existing key never changes.

- [ ] **Step 1: Failing tests**: `removePlan` also drops that plan from every feature's values; `addFeature` gives every plan `{included:false, limit:null}`; `move` at either end returns the list unchanged; with `plans.view` only, every input, save and publish control is disabled; typing `-1` in a limit shows the field error and blocks save; a `stale` result keeps the typed edits on screen and shows the reload message.
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3:** implement. Page guard `requireAdminRoute("/admin/plans")`, `AdminHeader`, existing primitives from `components/ui`. Tabs `الباقات | المزايا | النصوص | السجل`. Buttons `حفظ مسودة`, `معاينة`, `نشر`; publish, restore and unpublish ask for a reason; delete asks to confirm; publish is disabled while there are unsaved edits. `معاينة` renders `<PlansPage>` with the current document inside a dialog.
- [ ] **Step 4:** `pnpm exec vitest run src/features/admin/plans` → PASS. **Step 5:** commit.

### Task 6: Verify and hand over

- [ ] **Step 1:** `pnpm typecheck`, `pnpm lint`, `pnpm test` in `frontend` → no error.
- [ ] **Step 2:** Screenshots of `/plans` (Arabic/English, light/dark, 390px and 1440px) using `lib/plans/fixture.ts` through the preview dialog or a temporary local stub that is not committed. Report which were not possible without the migrated database.
- [ ] **Step 3:** Append to `docs/operations/AGENT_WORK_LOG.md`; note in `docs/operations/RUNTIME_STATE.md` that the migration is not applied anywhere.
- [ ] **Step 4:** Commit, then ask the user before pushing or marking the PR ready.
