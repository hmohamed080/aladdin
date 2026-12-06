"use server";

import { revalidatePath } from "next/cache";
import { sitePageByKey } from "@/lib/site-content/pages";
import { pageContentSchema, validatePage, type ValidationIssue } from "@/lib/site-content/schema";
import { getServerSupabase } from "@/lib/supabase/server";
import type { Json } from "@/types/database.types";

export type SiteContentResult = { ok: boolean; code: string; issues?: ValidationIssue[] };

function failure(error: { code?: string; message?: string }): SiteContentResult {
  if (error.code === "42501") return { ok: false, code: "siteContent.errors.forbidden" };
  if (/stale draft/.test(error.message ?? "")) return { ok: false, code: "siteContent.errors.stale" };
  if (/reason/.test(error.message ?? "")) return { ok: false, code: "siteContent.errors.reason" };
  return { ok: false, code: "siteContent.errors.unavailable" };
}

const UNKNOWN: SiteContentResult = { ok: false, code: "siteContent.errors.unavailable" };

function done(key: string, code: string): SiteContentResult {
  const page = sitePageByKey(key);
  revalidatePath("/admin/site-content", "layout");
  if (page) revalidatePath(page.path);
  return { ok: true, code };
}

/** Validates every field before saving; the database checks the permission, the shape and the draft version again. */
export async function saveSiteDraftAction(key: string, content: unknown, draftVersion: number): Promise<SiteContentResult> {
  const page = sitePageByKey(key);
  if (!page) return UNKNOWN;
  const parsed = pageContentSchema.safeParse(content);
  if (!parsed.success) return { ok: false, code: "siteContent.errors.invalid" };
  const issues = validatePage(page.kind, parsed.data.sections);
  if (issues.length > 0) return { ok: false, code: "siteContent.errors.invalid", issues };
  const supabase = await getServerSupabase();
  const { error } = await supabase.rpc("admin_site_page_save_draft", { p_key: key, p_content: parsed.data as unknown as Json, p_expected_draft_version: draftVersion });
  return error ? failure(error) : done(key, "siteContent.saved");
}

export async function publishSiteDraftAction(key: string, draftVersion: number, reason: string): Promise<SiteContentResult> {
  if (!sitePageByKey(key)) return UNKNOWN;
  const supabase = await getServerSupabase();
  const { error } = await supabase.rpc("admin_site_page_publish", { p_key: key, p_expected_draft_version: draftVersion, p_reason: reason });
  return error ? failure(error) : done(key, "siteContent.published");
}

export async function discardSiteDraftAction(key: string, draftVersion: number, reason: string): Promise<SiteContentResult> {
  if (!sitePageByKey(key)) return UNKNOWN;
  const supabase = await getServerSupabase();
  const { error } = await supabase.rpc("admin_site_page_discard_draft", { p_key: key, p_expected_draft_version: draftVersion, p_reason: reason });
  return error ? failure(error) : done(key, "siteContent.discarded");
}

export async function restoreSiteVersionAction(key: string, number: number, draftVersion: number, reason: string): Promise<SiteContentResult> {
  if (!sitePageByKey(key)) return UNKNOWN;
  const supabase = await getServerSupabase();
  const { error } = await supabase.rpc("admin_site_page_restore", { p_key: key, p_number: number, p_expected_draft_version: draftVersion, p_reason: reason });
  return error ? failure(error) : done(key, "siteContent.restored");
}

export async function unpublishSitePageAction(key: string, reason: string): Promise<SiteContentResult> {
  if (!sitePageByKey(key)) return UNKNOWN;
  const supabase = await getServerSupabase();
  const { error } = await supabase.rpc("admin_site_page_unpublish", { p_key: key, p_reason: reason });
  return error ? failure(error) : done(key, "siteContent.unpublished");
}
