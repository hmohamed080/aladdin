import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import type { Locale } from "@/lib/i18n/locales";
import { listProductOfferStates } from "@/server/queries/offers";
import { marketplacePrivateImageUrls } from "@/server/media/marketplace-public-images";
import { statusFilterToQuery, type MyProductsParams } from "./my-products-params";
import type { OwnProductCard } from "./own-products-results";

/** The whole-shelf counts the status tabs show (never derived from one batch). */
export type MyProductsCounts = { total: number; active: number; inactive: number; archived: number };

type CatalogItem = {
  id: string;
  name_ar: string;
  name_en: string;
  status: string;
  visible_to_b2b: boolean;
  review_status: "pending" | "approved" | "rejected";
  code: string | null;
  from_price: number | null;
  type_name_ar: string;
  type_name_en: string;
  category_name_ar: string;
  category_name_en: string;
  cover_key: string | null;
};

/**
 * One bounded batch of "My Products": the organization's UNIFIED products (ADR-0042) with everything a management card
 * needs. The first batch (server render) and every "Show more" (server action) go through here; the status tabs' counts
 * come from the same database call and cover the whole shelf.
 *
 * "Active" means visible to B2B buyers now (approved by the platform team, shown by the seller, not archived);
 * "inactive" is everything else that is not archived (waiting for review, rejected, or hidden by the seller).
 */
export async function loadMyProductsBatch(
  supabase: SupabaseClient<Database>,
  orgId: string,
  params: MyProductsParams,
  offset: number,
  limit: number,
  locale: Locale,
): Promise<{ cards: OwnProductCard[]; total: number; counts: MyProductsCounts }> {
  const { data } = await supabase.rpc("marketplace_seller_catalog_page", {
    p_organization_id: orgId,
    p_query: params.q ?? null,
    p_category: params.category ?? null,
    p_tab: statusFilterToQuery(params.status),
    p_sort: params.sort,
    p_limit: limit,
    p_offset: offset,
  });
  const page = (data ?? null) as { total?: number; counts?: Partial<MyProductsCounts>; items?: CatalogItem[] } | null;
  const items = page?.items ?? [];
  const urls = await marketplacePrivateImageUrls(supabase, items.map((i) => i.cover_key).filter((k): k is string => Boolean(k)), "card");
  const offerStates = await listProductOfferStates(supabase, items.map((i) => i.id));
  const ar = locale === "ar";
  const cards = items.map((r): OwnProductCard => ({
    id: r.id,
    name: ar ? r.name_ar : r.name_en,
    code: r.code,
    categoryCode: null,
    categoryLabel: ar ? r.category_name_ar : r.category_name_en,
    typeLabel: ar ? r.type_name_ar : r.type_name_en,
    unit: "",
    // The card's status vocabulary: published = visible to B2B now, archived keeps its own marker.
    status: r.visible_to_b2b ? "published" : "draft",
    archivedAt: r.status === "archived" ? "archived" : null,
    version: 0,
    reviewStatus: r.review_status,
    imageUrl: r.cover_key ? (urls.get(r.cover_key) ?? null) : null,
    sizeLabel: null,
    weightKg: null,
    colors: [],
    basePrice: r.from_price,
    offerState: offerStates.get(r.id),
  }));
  const c = page?.counts ?? {};
  return {
    cards,
    total: Number(page?.total ?? 0),
    counts: { total: Number(c.total ?? 0), active: Number(c.active ?? 0), inactive: Number(c.inactive ?? 0), archived: Number(c.archived ?? 0) },
  };
}
