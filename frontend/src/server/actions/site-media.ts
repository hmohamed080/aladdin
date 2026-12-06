"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getServerSupabase } from "@/lib/supabase/server";
import { deleteSiteMedia, listSiteMedia } from "@/server/site-media/library";
import type { SiteMediaItem } from "@/lib/site-content/site-media";
import { siteMediaUploadEnabled } from "@/server/site-media/upload";

export type SiteMediaListResult = { ok: true; items: SiteMediaItem[]; uploadEnabled: boolean } | { ok: false; code: string };

/** The uploaded pictures for the library and the image fields. Uploading itself is `POST /api/admin/site-media` (a 5 MB body). */
export async function listSiteMediaAction(): Promise<SiteMediaListResult> {
  const result = await listSiteMedia(await getServerSupabase());
  return result.ok ? { ...result, uploadEnabled: siteMediaUploadEnabled() } : result;
}

export async function deleteSiteMediaAction(id: string, reason: string): Promise<{ ok: boolean; code: string }> {
  if (!z.string().uuid().safeParse(id).success) return { ok: false, code: "siteContent.errors.unavailable" };
  const result = await deleteSiteMedia(await getServerSupabase(), id, reason);
  if (result.ok) revalidatePath("/admin/site-content/media");
  return result;
}
