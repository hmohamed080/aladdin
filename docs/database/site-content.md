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

## Page builder (Marketplace home, phase 1)

Approved 2026-12-05. `/admin/site-content` arranges the draft by drag and drop (or arrows), shows, hides, copies, deletes and
adds sections, edits the section picked in the list or in the live preview, and has undo and redo. The preview is
`/market?builder=1` in a frame: it redraws from messages of the same-origin Admin window, never navigates, and turns on only
when the viewer may read the draft.

The content gained optional keys. A page without them draws the built-in design exactly, and the database check needed no change:

- `order`: block ids from top to bottom. Blocks are the sections (except the deals bar, which stays in the header) and the
  catalog blocks `catalog-recent`, `catalog-categories`, `catalog-new`, `catalog-rows`, `catalog-showrooms`.
- `catalog`: `{ "<catalog block id>": { "hidden"?, "style"? } }`. Catalog blocks can be moved, hidden and styled, not deleted.
- `style` on a section: background and text colour from the brand colours, corner radius (0, 8, 12, 20, 32), shadow,
  alignment, spacing, title size, width and `hideOn` per device. Anything else is refused by `lib/site-content/schema.ts`.

Free positioning of elements inside a section is not offered.

## Pages and media (phase 2)

Approved 2026-12-06. No migration: it reads `admin_site_pages()` and uses the bundled pictures.

- `/admin/site-content` lists the seven public pages (`lib/site-content/pages.ts`, kept equal to the `site_pages` seed by a test) with
  what visitors see (published version or the built-in design), whether a draft waits, and the last publish. The Marketplace home
  opens in the builder at `/admin/site-content/marketplace-home`; the landing and the audience pages open at
  `/admin/site-content/landing` and `/admin/site-content/<audience>` (see below).
- `/admin/site-content/media` is the media library: the pictures of `frontend/public` that `next/image` may serve (`brand`, `demo`,
  `images`, `installer-auth`, `landing-brand`, `preview`), searchable. Every image field of the builder offers it. The list is
  generated (`node scripts/generate-media-library.mjs`, checked by a unit test), so adding a picture to `public/` means regenerating it.
- Not offered yet: uploading pictures. That needs a storage bucket, its policies, a table for the files and the image host in
  `next.config.ts`: a migration with its own Acceptance and Production steps.

## Templates and ready-made sections (phase 3)

The builder offers six ready-made sections (a section type added with a design from the design system) and four page layouts
(offers first, catalog first, minimal, bold) that re-order, show or hide and restyle the blocks of the draft. Text is never
changed and each is one undo step (`features/admin/site-content/presets.ts`). Sections the owner saves and reuses later need a table
and wait for the migration that also holds picture uploads.

## Landing and audience pages

The landing (`/`) and the five audience pages (`/for/<audience>`) read the published page (`site_published_page`) and fall back to the
built-in content when nothing is published or a stored page is invalid (`lib/site-content/landing-content.ts`,
`server/queries/site-pages.ts`). `?draft=1` shows the saved draft to an Admin who may see pages; everyone else gets the published page.

- The stored text is the Arabic page. The English landing keeps its built-in copy until the content gains per-language fields.
- Audience cards keep their picture and icon; an audience page keeps its hero picture. Only text, links and the hero accordion
  settings and pictures are edited. The audience of a card cannot be changed.
- These pages have a fixed layout, so the editor shows each section as a form (the same draft, preview link, publish, history and
  restore as the Marketplace home) and no section list or live frame.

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
- The builder for the landing and audience pages, new pages, templates, saved components, global styles and animations.
- Scheduled publishing of a version (sections carry their own `startsAt` / `endsAt`).

## Consequences

- Once a page is published, its time-limited surfaces end at the dates in the content; the sample countdown that restarts on
  every visit applies only while nothing is published.
- Applying the migration to a hosted database is a gated plan like every other migration.

## Related files

`supabase/migrations/20261206090001_site_content.sql` · `frontend/src/lib/site-content/` ·
`frontend/src/server/queries/marketplace-home.ts` · [Change proposal implementation](../frontend/change-proposal-implementation.md)
