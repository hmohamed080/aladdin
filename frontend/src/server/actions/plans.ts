"use server";

import { revalidatePath } from "next/cache";
import { plansDocumentSchema } from "@/lib/plans/schema";
import { getServerSupabase } from "@/lib/supabase/server";
import type { Json } from "@/types/database.types";

export type PlansResult = { ok: boolean; code: string; issues?: { path: string; code: string }[] };

function failure(error: { code?: string; message?: string }): PlansResult {
  const message = error.message ?? "";
  if (error.code === "42501") return { ok: false, code: "plans.errors.forbidden" };
  if (/stale draft/.test(message)) return { ok: false, code: "plans.errors.stale" };
  if (/reason/.test(message)) return { ok: false, code: "plans.errors.reason" };
  if (/invalid plans content/.test(message)) return { ok: false, code: "plans.errors.invalid" };
  return { ok: false, code: "plans.errors.unavailable" };
}

function done(code: string): PlansResult {
  revalidatePath("/admin/plans");
  revalidatePath("/plans");
  return { ok: true, code };
}

/** Validates every field before saving; the database checks the permission, the shape and the draft version again. */
export async function savePlansDraftAction(content: unknown, draftVersion: number): Promise<PlansResult> {
  const parsed = plansDocumentSchema.safeParse(content);
  if (!parsed.success) {
    return { ok: false, code: "plans.errors.invalid", issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), code: i.code })) };
  }
  const supabase = await getServerSupabase();
  const { error } = await supabase.rpc("admin_plans_save_draft", { p_content: parsed.data as unknown as Json, p_expected_draft_version: draftVersion });
  return error ? failure(error) : done("plans.saved");
}

export async function publishPlansAction(draftVersion: number, reason: string): Promise<PlansResult> {
  const supabase = await getServerSupabase();
  const { error } = await supabase.rpc("admin_plans_publish", { p_expected_draft_version: draftVersion, p_reason: reason });
  return error ? failure(error) : done("plans.published");
}

export async function restorePlansAction(number: number, draftVersion: number, reason: string): Promise<PlansResult> {
  const supabase = await getServerSupabase();
  const { error } = await supabase.rpc("admin_plans_restore", { p_number: number, p_expected_draft_version: draftVersion, p_reason: reason });
  return error ? failure(error) : done("plans.restored");
}

export async function unpublishPlansAction(reason: string): Promise<PlansResult> {
  const supabase = await getServerSupabase();
  const { error } = await supabase.rpc("admin_plans_unpublish", { p_reason: reason });
  return error ? failure(error) : done("plans.unpublished");
}
