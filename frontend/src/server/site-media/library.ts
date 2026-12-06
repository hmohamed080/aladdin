import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { siteMediaPath } from "@/lib/site-content/image-directories";
import { deleteSiteObject } from "@/server/storage/site-bucket";
import { SITE_MEDIA_TYPES, type SiteMediaItem } from "@/lib/site-content/site-media";

const row = z.object({ id: z.string().uuid(), content_type: z.enum(["image/png", "image/jpeg", "image/webp"]), size_bytes: z.number().int(),
  label: z.string().nullable(), created_at: z.string(), in_use: z.boolean() });

/** The uploaded pictures, newest first. The database checks `site_content.view` (or manage). */
export async function listSiteMedia(supabase: SupabaseClient): Promise<{ ok: true; items: SiteMediaItem[] } | { ok: false; code: string }> {
  const { data, error } = await supabase.rpc("admin_site_media_list");
  if (error) return { ok: false, code: error.code === "42501" ? "siteContent.errors.forbidden" : "siteContent.errors.unavailable" };
  const parsed = z.array(row).safeParse(data ?? []);
  if (!parsed.success) return { ok: false, code: "siteContent.errors.unavailable" };
  return { ok: true, items: parsed.data.map((r) => ({ id: r.id, src: siteMediaPath(r.id, SITE_MEDIA_TYPES[r.content_type]), contentType: r.content_type,
    sizeBytes: r.size_bytes, label: r.label, createdAt: r.created_at, inUse: r.in_use })) };
}

/**
 * Marks the picture deleted (the database refuses one a draft or a published page uses) and then removes the bytes. If the
 * byte removal fails the row is already deleted, so the picture is gone for everyone and the leftover object is unreachable.
 */
export async function deleteSiteMedia(supabase: SupabaseClient, id: string, reason: string): Promise<{ ok: boolean; code: string }> {
  const { data, error } = await supabase.rpc("admin_site_media_delete", { p_id: id, p_reason: reason });
  if (error) {
    if (error.code === "42501") return { ok: false, code: "siteContent.errors.forbidden" };
    if (error.code === "23503") return { ok: false, code: "siteContent.media.errors.inUse" };
    if (/reason/.test(error.message ?? "")) return { ok: false, code: "siteContent.errors.reason" };
    return { ok: false, code: "siteContent.errors.unavailable" };
  }
  if (typeof data === "string") await deleteSiteObject(data).catch(() => console.warn(JSON.stringify({ event: "site_media.object_delete_failed" })));
  return { ok: true, code: "siteContent.media.deleted" };
}
