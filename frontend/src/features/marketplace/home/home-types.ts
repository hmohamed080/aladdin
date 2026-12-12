import { productPagePath } from "@/lib/marketplace/product-link";
import type { PublicCard } from "../live/public-contract";
import type { Locale } from "../marketplace-types";
import type { Localized, MarketplaceHomeContent } from "./marketplace-sections";

/** A compact home card. `src` is a shipped file; `imageId` is a catalog photo. */
export type HomeCard = {
  key: string;
  href: string;
  title: Localized;
  src?: string;
  imageId?: string | null;
  priceEgp: number | null;
  oldPriceEgp?: number;
  unit?: Localized;
  discountPct?: number;
};

export type HomeCategory = { key: string; label: Localized; href: string; image: string | null };

export type HomeRow = { category: { key: string; name_ar: string; name_en: string }; items: PublicCard[] };

export type MarketplaceHomeData = {
  content: MarketplaceHomeContent;
  categories: HomeCategory[];
  /** shown in "Recently viewed" while this browser has no history; empty outside the local demo */
  recentSample: HomeCard[];
  newest: PublicCard[];
  rows: HomeRow[];
  flashItems: HomeCard[];
  showrooms: { slug: string; name: string }[];
  /** local design demo only: shows the controls that have no backend yet (wishlist hearts) */
  demo?: boolean;
};

export const label = (o: Localized, locale: Locale) => o[locale] || o.ar;

export const toHomeCard = (card: PublicCard): HomeCard => ({
  key: card.slug,
  href: productPagePath(card.slug, card.product_type_key),
  title: { ar: card.name_ar || card.name_en, en: card.name_en || card.name_ar },
  imageId: card.image_id,
  priceEgp: card.from_price_egp === null ? null : Number(card.from_price_egp),
});
