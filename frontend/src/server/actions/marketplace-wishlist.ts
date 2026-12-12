"use server";

import type { PublicCard } from "@/features/marketplace/live/public-contract";
import type { MarketplaceImageMap } from "@/lib/storage/marketplace-images";
import { isMarketplacePreviewEnabled } from "@/lib/env";
import { getServerSupabase } from "@/lib/supabase/server";
import { marketplacePublicImageUrls } from "@/server/media/marketplace-public-images";
import { loadPublicCatalogPage, loadPublicProduct } from "@/server/queries/marketplace-public";

export type WishlistItems = { items: PublicCard[]; missing: string[]; images: MarketplaceImageMap };

const SLUG = /^[a-z0-9-]{1,120}$/;
const MAX = 48;

/**
 * The cards of the saved products, from the same public reads every visitor gets: a product that is no longer public is
 * reported as missing. Read only; the list itself stays in the visitor's browser.
 */
export async function wishlistItemsAction(input: unknown): Promise<WishlistItems> {
  const slugs = Array.isArray(input) ? [...new Set(input.filter((s): s is string => typeof s === "string" && SLUG.test(s)))].slice(0, MAX) : [];
  if (!isMarketplacePreviewEnabled() || slugs.length === 0) return { items: [], missing: slugs, images: {} };

  const products = (await Promise.all(slugs.map(loadPublicProduct))).filter((p) => p !== null);
  // the card shape comes from the catalog, asked once per product type and showroom
  const groups = new Map(products.map((p) => [`${p.product_type_key}|${p.seller_slug ?? ""}`, p]));
  const pages = await Promise.all([...groups.values()].map((p) =>
    loadPublicCatalogPage({ type: p.product_type_key, seller: p.seller_slug, sort: "newest", page: 1, limit: 60 })));
  const cards = new Map(pages.flatMap((page) => page?.items ?? []).map((card) => [card.slug, card]));

  const items = slugs.map((s) => cards.get(s)).filter((card) => card !== undefined);
  const images = await marketplacePublicImageUrls(await getServerSupabase(), items.flatMap((c) => [c.image_id, ...(c.image_ids ?? [])]));
  return { items, missing: slugs.filter((s) => !cards.has(s)), images };
}
