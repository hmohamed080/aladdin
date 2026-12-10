import "server-only";
import type { PendingReview, PublicReviews } from "@/features/marketplace/live/public-contract";
import { getServerSupabase } from "@/lib/supabase/server";

/** The ratings of a product that is public now (summary + the newest reviews); null when there is nothing to show. */
export async function loadPublicReviews(slug: string, limit = 10): Promise<PublicReviews | null> {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("marketplace_public_reviews", { p_slug: slug, p_limit: limit, p_offset: 0 });
  if (error || !data || typeof data !== "object") return null;
  return data as unknown as PublicReviews;
}

/** Products of one of the caller's delivered orders that they have not rated yet. */
export async function loadPendingReviews(orderId: string): Promise<PendingReview[]> {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("marketplace_review_pending", { p_order_id: orderId });
  return error || !Array.isArray(data) ? [] : (data as unknown as PendingReview[]);
}
