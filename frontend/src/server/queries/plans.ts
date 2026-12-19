import "server-only";
import { plansDocumentSchema, type PlansDocument } from "@/lib/plans/schema";
import { getServerSupabase } from "@/lib/supabase/server";

/** The published plans; null before the first publish, on a failed read and for content this build cannot read. */
export async function loadPublishedPlans(): Promise<PlansDocument | null> {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("plans_published");
  if (error) return null;
  const parsed = plansDocumentSchema.safeParse((data as { content?: unknown } | null)?.content);
  return parsed.success ? parsed.data : null;
}
