"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getServerSupabase } from "@/lib/supabase/server";

/** A buyer's rating of a product they received. One RPC bound to the signed-in user; the database decides who may rate. */
const schema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{1,120}$/),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional(),
  body: z.string().trim().max(2000).optional(),
});

export type ReviewResult = { ok: true } | { ok: false; code: "invalid" | "auth" | "notAllowed" | "failed" };

export async function submitReviewAction(input: unknown): Promise<ReviewResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "invalid" };
  const supabase = await getServerSupabase();
  const { error } = await supabase.rpc("marketplace_review_submit", {
    p_slug: parsed.data.slug,
    p_rating: parsed.data.rating,
    p_title: parsed.data.title || undefined,
    p_body: parsed.data.body || undefined,
  });
  if (error) return { ok: false, code: error.code === "42501" ? (error.message.includes("authentication") ? "auth" : "notAllowed") : error.code === "22023" ? "invalid" : "failed" };
  revalidatePath(`/market/products/${parsed.data.slug}`);
  return { ok: true };
}
