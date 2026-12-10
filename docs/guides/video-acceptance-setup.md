# Video on the Acceptance preview: setup steps

Acceptance only. Nothing here touches Production. Each step is the owner's to run or approve. Do them in order; the app flags
come last, because with `MEDIA_EDGE_DELIVERY_ENABLED=true` and a missing key or a wrong Worker, **images** break too.

Background: [ADR-0020](../decisions/ADR-0020-video-r2-hls.md),
[transcoding on Containers](../architecture/video-transcode-cloudflare-containers.md).

## 1. R2 CORS and lifecycle

Cloudflare dashboard, R2, `aladdin-r2-acceptance-20261011-private`, Settings. Keep any rule already there and add:

```json
[
  {
    "AllowedOrigins": ["https://aladdin-frontend-preview.bstalent9.workers.dev"],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["content-type", "content-length"],
    "MaxAgeSeconds": 3600
  }
]
```

Lifecycle rule: abort incomplete multipart uploads after 7 days.

## 2. Deploy the two Workers

In GitHub, Settings, Environments, `cloudflare-preview`, add the variables `CLOUDFLARE_MEDIA_PREVIEW_ENABLED=true` and
`CLOUDFLARE_TRANSCODE_PREVIEW_ENABLED=true`. Then run the workflows **Cloudflare media preview** and
**Cloudflare transcode preview** from `main`.

## 3. Transcode secrets

Create an R2 API token limited to the acceptance private bucket (Object Read & Write). Then, from the repository root, run each
command and paste the value at its prompt:

```bash
pnpm --dir edge/backend-worker exec wrangler secret put SUPABASE_SERVICE_ROLE_KEY -c ../../backend/cloudflare/transcode/wrangler.jsonc --env preview
pnpm --dir edge/backend-worker exec wrangler secret put R2_ACCESS_KEY_ID -c ../../backend/cloudflare/transcode/wrangler.jsonc --env preview
pnpm --dir edge/backend-worker exec wrangler secret put R2_SECRET_ACCESS_KEY -c ../../backend/cloudflare/transcode/wrangler.jsonc --env preview
```

The service-role key is the **Acceptance** project's (`nxossqhdfltcqdwvbewi`).

## 4. Ticket key

In Git Bash. Create a Cloudflare API token with only Account, Workers Scripts, Edit, on this account, expiring today.

```bash
unset NODE_OPTIONS NODE_TLS_REJECT_UNAUTHORIZED
read -rsp 'Cloudflare API token: ' CF_MEDIA_KEY_TOKEN; echo; export CF_MEDIA_KEY_TOKEN
node scripts/hosted-db/media-edge-ticket-key.mjs
```

That only checks. If it passes, run it again with `--apply`, then `unset CF_MEDIA_KEY_TOKEN` and delete the token.

## 5. App flags (a separate small PR)

After 1-4: add to `env.preview.vars` in `frontend/wrangler.jsonc` `MEDIA_EDGE_ORIGIN` (the media Worker's workers.dev address),
`MEDIA_EDGE_DELIVERY_ENABLED="true"`, deploy the preview and **check that images still load**. Only then add
`VIDEO_ENABLED="true"`. They are not in the first PR on purpose: a preview deploy would switch them on before the keys exist.

## 6. Test

Upload a video in the showroom gallery, wait for "ready" (the transcoder runs every 10 minutes), attach it to a product, approve
it as admin, play it as a customer, then delete it and confirm it stops playing.

## Rollback

Remove `VIDEO_ENABLED`, then `MEDIA_EDGE_DELIVERY_ENABLED`, and deploy the preview. No data changes.
