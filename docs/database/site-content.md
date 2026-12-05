# Site content (admin-managed pages)

**Status:** Approved by the owner 2026-12-05 (phases 1 and 2) · migration `20261206090001`

## Purpose

Keep the editable content of the public pages in the database, so the same code shows the same published content in every
environment that holds it, and the owner changes it from Admin without a code change.

## Current decision

- A **page** has a fixed key and kind. Keys are seeded by migration: `marketplace_home`, `landing`, and one `audience:<slug>`
  for each of the five audience pages. Creating new pages is not part of phases 1 and 2.
- A page holds at most one **draft** and points at most at one **published version**. Versions are immutable and numbered.
- The owner publishes directly (draft, preview, publish). The four-eyes workflow in `lib/site-content/workflow.ts` is not used.
- **No published version means the shipped design.** The migration publishes nothing, so applying it changes no page.
- Content is `{ "schema": 1, "sections": [ { "id", "hidden"?, "data": { "type", ... } } ] }`. The database checks the shape,
  the allowed section types per page kind and the size. The application validates every field with `lib/site-content` before it
  saves and again before it renders; an invalid published page renders the shipped design.
- Moving a design between environments is **export a file, import it as a draft**, then preview and publish. No environment holds
  credentials for another, and products, users and orders are never part of the file.

## Rationale

- Publishing nothing in the migration is what keeps the current design unchanged until the owner chooses otherwise.
- File export/import needs no cross-environment secret and leaves the publish decision in the target environment.

## Scope

| Object | Notes |
|---|---|
| `site_pages` | `key`, `kind`, `draft`, `draft_version` (optimistic concurrency), `draft_updated_at/by`, `published_version_id` |
| `site_page_versions` | `page_key`, `number`, `content`, `published_at/by`; append-only |
| `site_page_events` | `publish`, `unpublish`, `restore`, `discard` with actor and mandatory reason; append-only |

All three tables: RLS enabled, no policy, no grant. Access only through `SECURITY DEFINER` functions.

| Function | Who | Does |
|---|---|---|
| `site_published_page(key)` | anon, authenticated | number and content of the published version, or null |
| `admin_site_pages()` | `site_content.view` | list with draft and published state |
| `admin_site_page(key)` | `site_content.view` | draft, published content, versions and events |
| `admin_site_page_save_draft(key, content, expected_draft_version)` | `site_content.manage` | create or replace the draft |
| `admin_site_page_discard_draft(key, expected_draft_version, reason)` | `site_content.manage` | drop the draft |
| `admin_site_page_publish(key, expected_draft_version, reason)` | `site_content.manage` | draft becomes the next version and goes live |
| `admin_site_page_restore(key, number, expected_draft_version, reason)` | `site_content.manage` | copy an old version into the draft |
| `admin_site_page_unpublish(key, reason)` | `site_content.manage` | back to the shipped design |

Permissions: `site_content.view` (Administrator and higher), `site_content.manage` (Super Admin).

A write with a stale `expected_draft_version` is refused (`22023`, message `stale draft`) so two tabs cannot overwrite each other.

## What is deferred

- Media library and uploads. An image is a path already shipped with the code, in the folders `next/image` may serve (`lib/site-content/image-directories.ts`); remote URLs are refused.
- Page builder for new pages, templates, global styles and animations.
- Scheduled publishing of a version (sections carry their own `startsAt` / `endsAt`).

## Consequences

- Once a page is published, its time-limited surfaces end at the dates in the content; the sample countdown that restarts on
  every visit applies only while nothing is published.
- Applying the migration to a hosted database is a gated plan like every other migration.

## Related files

`supabase/migrations/20261206090001_site_content.sql` · `frontend/src/lib/site-content/` ·
`frontend/src/server/queries/marketplace-home.ts` · [Change proposal implementation](../frontend/change-proposal-implementation.md)
