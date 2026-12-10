# Switching video on for Acceptance - plan - 2026-12-10

Status: **draft. Nothing is deployed, bought or switched on.** Every hosted step needs the owner's own approval. Production is out
of scope.

## Why video is not visible today

The code and its migrations exist (gallery Video tab, the product video slot, review, buyer player). The app shows them only when
`VIDEO_ENABLED=true`, which needs `R2_STORAGE_ENABLED=true` and `MEDIA_EDGE_DELIVERY_ENABLED=true`
([ADR-0020](../decisions/ADR-0020-video-r2-hls.md), `frontend/src/lib/env/storage.ts`). Locally both video and edge delivery are
`false`.

## The three parts to run

1. **Media Worker** (`edge/media-worker`): serves the HLS files after checking each request. Its `wrangler.toml` is a template
   bound to the Production hostname `media.aladdindecore.com`, so Acceptance needs its **own** Worker name and hostname.
2. **Transcode worker** (`backend/app/workers/video_transcode.py`): turns each upload into HLS. Without it an upload stays
   "processing". A not-deployed Cloudflare Containers setup exists in `backend/cloudflare/transcode/`
   ([evaluation](../architecture/video-transcode-cloudflare-containers.md)).
3. **App settings** on `aladdin-frontend-preview`.

## Read this before approving

- `MEDIA_EDGE_DELIVERY_ENABLED=true` changes where **all images** come from on that environment, not only video. A wrong
  Worker setup breaks images on the preview.
- **Cost.** Cloudflare Containers needs Workers Paid ($5/month) plus about $0.25-0.40 per hour of source video (the
  evaluation's estimate of 2026-10-22; check current prices).
- PR #104 (open) already prepares an Acceptance preview of the media Worker with its database link. Check whether it is still
  usable before writing new setup.

## Already on Cloudflare (read-only check, 2026-12-10)

- Worker `aladdin-media-edge-preview` and Hyperdrive `aladdin-media-edge-preview` (Acceptance database, `media_edge_worker` role,
  caching disabled) exist, so steps 1 and 2 are done.
- The private bucket `aladdin-r2-acceptance-20261011-private` exists. Its CORS and lifecycle rules were not read.
- No transcode Worker is deployed.
- PR #104 is a draft, conflicts with `main` and is 460 commits behind. Its `[env.preview]` Worker config is not on `main`. Port the
  parts needed into a new PR instead of merging it.

## Steps, in order

| # | Step | Who |
| --- | --- | --- |
| 0 | Choose the transcode host (below). Review PR #104 | owner / agent |
| 1 | Acceptance database: create the login role for the media Worker and check the `net` function grants (`edge/media-worker/README.md`, steps 2) | owner (types the password) |
| 2 | Hyperdrive config for Acceptance with **caching disabled** (README step 3) | owner |
| 3 | Acceptance private bucket: CORS allows `PUT` from the preview origin; lifecycle aborts unfinished uploads after 7 days | owner |
| 4 | Deploy the Acceptance media Worker: own name and hostname, `VIDEO_ROUTES="on"`, `VIDEO_ALLOWED_ORIGINS` = the preview origin, ticket key as a secret (README steps 5-7) | owner |
| 5 | Preview app: `MEDIA_EDGE_ORIGIN`, `MEDIA_EDGE_TICKET_KID`, secret `MEDIA_EDGE_TICKET_SECRET`, `MEDIA_EDGE_DELIVERY_ENABLED=true`. **Check images before going on** | agent prepares, owner sets secrets |
| 6 | Deploy the transcode worker with its secrets (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `R2_*` scoped to the private bucket) | owner |
| 7 | `VIDEO_ENABLED=true` on the preview | agent / owner |
| 8 | Test: upload in the gallery, wait for ready, attach to a product, admin approval, play as a customer; delete it and confirm it stops playing | agent, owner signs in |

## Transcode host

- **Cloudflare Containers (recommended):** same platform, setup already written, stops when idle.
- **Your own computer, for a first test only:** run `--once` by hand with Acceptance keys. No monthly cost, but uploads wait until
  someone runs it, and the service key sits on that machine.
- A small VM or another job host: listed in ADR-0020.

## Rollback

Set `VIDEO_ENABLED=false` (hides video). Set `MEDIA_EDGE_DELIVERY_ENABLED=false` (images go back through the app). No data
changes; uploaded files stay in the private bucket.

## Not verified

- No hosted environment has run this path. The local end-to-end run is in [video-local-e2e.md](../guides/video-local-e2e.md).
- Which of the media Worker, buckets, roles or secrets already exist on Cloudflare or Acceptance was not read.
- Whether PR #104 still matches `main`.
