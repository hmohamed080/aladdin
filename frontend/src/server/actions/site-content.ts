"use server";

import { revalidatePath } from "next/cache";
import { pageContentSchema, validatePage, type ValidationIssue } from "@/lib/site-content/schema";
import { getServerSupabase } from "@/lib/supabase/server";
import type { Json } from "@/types/database.types";

/** Only the Marketplace home has an editor so far. */
const KEY = "marketplace_home";

export type SiteContentResult = { ok: boolean; code: string; issues?: ValidationIssue[] };

function failure(error: { code?: string; message?: string }): SiteContentResult {
  if (error.code === "42501") return { ok: false, code: "siteContent.errors.forbidden" };
  if (/stale draft/.test(error.message ?? "")) return { ok: false, code: "siteContent.errors.stale" };
  if (/reason/.test(error.message ?? "")) return { ok: false, code: "siteContent.errors.reason" };
  return { ok: false, code: "siteContent.errors.unavailable" };
}

function done(code: string): SiteContentResult {
  revalidatePath("/admin/site-content", "layout");
  revalidatePath("/market");
  return { ok: true, code };
}

/** Validates every field before saving; the database checks the permission, the shape and the draft version again. */
export async function saveSiteDraftAction(content: unknown, draftVersion: number): Promise<SiteContentResult> {
  const parsed = pageContentSchema.safeParse(content);
  if (!parsed.success) return { ok: false, code: "siteContent.errors.invalid" };
  const issues = validatePage(KEY, parsed.data.sections);
  if (issues.length > 0) return { ok: false, code: "siteContent.errors.invalid", issues };
  const supabase = await getServerSupabase();
  const { error } = await supabase.rpc("admin_site_page_save_draft", { p_key: KEY, p_content: parsed.data as unknown as Json, p_expected_draft_version: draftVersion });
  return error ? failure(error) : done("siteContent.saved");
}

export async function publishSiteDraftAction(draftVersion: number, reason: string): Promise<SiteContentResult> {
  const supabase = await getServerSupabase();
  const { error } = await supabase.rpc("admin_site_page_publish", { p_key: KEY, p_expected_draft_version: draftVersion, p_reason: reason });
  return error ? failure(error) : done("siteContent.published");
}

export async function discardSiteDraftAction(draftVersion: number, reason: string): Promise<SiteContentResult> {
  const supabase = await getServerSupabase();
  const { error } = await supabase.rpc("admin_site_page_discard_draft", { p_key: KEY, p_expected_draft_version: draftVersion, p_reason: reason });
  return error ? failure(error) : done("siteContent.discarded");
}

export async function restoreSiteVersionAction(number: number, draftVersion: number, reason: string): Promise<SiteContentResult> {
  const supabase = await getServerSupabase();
  const { error } = await supabase.rpc("admin_site_page_restore", { p_key: KEY, p_number: number, p_expected_draft_version: draftVersion, p_reason: reason });
  return error ? failure(error) : done("siteContent.restored");
}

export async function unpublishSitePageAction(reason: string): Promise<SiteContentResult> {
  const supabase = await getServerSupabase();
  const { error } = await supabase.rpc("admin_site_page_unpublish", { p_key: KEY, p_reason: reason });
  return error ? failure(error) : done("siteContent.unpublished");
}
