import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readStorageEnv } from "@/lib/env/storage";
import { siteMediaPath } from "@/lib/site-content/image-directories";
import { verifyMediaBytes, withMediaProcessingSlot } from "@/server/storage/validation";
import { runtimeImageProcessor } from "@/server/storage/image-processing/runtime";
import { deleteSiteObject, putSiteObject } from "@/server/storage/site-bucket";
import { readPublicEnv } from "@/lib/env";
import { isDecodeRefusal, isFinalRefusal } from "@/server/storage/content-refusal";

import { SITE_MEDIA_MAX_BYTES, SITE_MEDIA_TYPES, type SiteMediaItem } from "@/lib/site-content/site-media";

export type SiteMediaUpload = { ok: true; item: SiteMediaItem } | { ok: false; code: string };

type SiteMediaType = keyof typeof SITE_MEDIA_TYPES;
const isType = (value: string): value is SiteMediaType => Object.hasOwn(SITE_MEDIA_TYPES, value);

const E = (name: string) => `siteContent.media.errors.${name}`;

/** Whether this environment accepts uploads at all (the flag, the bucket and R2 routing). */
export function siteMediaUploadEnabled(): boolean {
  const env = readStorageEnv();
  if (!env.SITE_MEDIA_UPLOAD_ENABLED || !env.R2_SITE_BUCKET || !env.R2_STORAGE_ENABLED) return false;
  // Production writes need the owner's approval switch as well, exactly like user media.
  return readPublicEnv().NEXT_PUBLIC_APP_ENV !== "production" || env.R2_PRODUCTION_WRITES_APPROVED;
}

function mapRpcError(error: { code?: string; message?: string }): string {
  if (error.code === "42501") return "siteContent.errors.forbidden";
  if (error.code === "54000") return E("full");
  return E("unavailable");
}

/**
 * Stores one picture. Order matters: the database reserves a place (and checks `site_content.manage` again) BEFORE any byte is
 * decoded or written, the real type is proven from the bytes (the file name and the declared type are never trusted), the
 * stored original is the re-encoded picture (sRGB, bounded edge, no metadata), and a failure at any step gives the place back
 * at once (ADR-0032).
 */
export async function uploadSiteMedia(supabase: SupabaseClient, file: File, label: string): Promise<SiteMediaUpload> {
  if (!siteMediaUploadEnabled()) return { ok: false, code: E("disabled") };
  if (!isType(file.type)) return { ok: false, code: E("type") };
  if (file.size <= 0 || file.size > SITE_MEDIA_MAX_BYTES) return { ok: false, code: E("size") };
  const contentType = file.type;
  const { data, error } = await supabase.rpc("admin_site_media_prepare", { p_content_type: contentType, p_label: label.trim().slice(0, 80) });
  const reserved = data as { id?: string; storage_key?: string } | null;
  if (error || !reserved?.id || !reserved.storage_key) return { ok: false, code: error ? mapRpcError(error) : E("unavailable") };
  const { id, storage_key: key } = reserved;
  let written = false;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.byteLength > SITE_MEDIA_MAX_BYTES) throw new Refusal("size");
    await verifyMediaBytes(bytes, contentType, SITE_MEDIA_MAX_BYTES).catch((e: unknown) => { throw isDecodeRefusal(e) ? new Refusal("invalid") : e; });
    const stored = await withMediaProcessingSlot(() => runtimeImageProcessor().reencodeOriginal(bytes, contentType, SITE_MEDIA_MAX_BYTES))
      .catch((e: unknown) => { throw isFinalRefusal(e) ? new Refusal("invalid") : e; });
    if (stored.contentType !== contentType) throw new Refusal("invalid");
    written = true;
    await putSiteObject(key, stored.bytes, stored.contentType);
    const sha256 = createHash("sha256").update(stored.bytes).digest("hex");
    const { error: finalizeError } = await supabase.rpc("admin_site_media_finalize", { p_id: id, p_size: stored.bytes.byteLength, p_sha256: sha256 });
    if (finalizeError) throw finalizeError;
    return { ok: true, item: { id, src: siteMediaPath(id, SITE_MEDIA_TYPES[contentType]), contentType, sizeBytes: stored.bytes.byteLength,
      label: label.trim() || null, createdAt: new Date().toISOString(), inUse: false } };
  } catch (e) {
    // Give the place back at once; a leftover object is unreachable (no row) and removed best-effort.
    if (written) await deleteSiteObject(key).catch(() => undefined);
    await supabase.rpc("admin_site_media_abandon", { p_id: id });
    console.warn(JSON.stringify({ event: "site_media.upload_failed", reason: e instanceof Refusal ? e.code : "unavailable" }));
    return { ok: false, code: e instanceof Refusal ? E(e.code) : E("unavailable") };
  }
}

class Refusal extends Error { constructor(readonly code: string) { super(code); } }
