import "server-only";
import { demoCategories, demoFlashCards, demoHomeContent, demoRecentCards } from "@/features/marketplace/home/demo-content";
import { toHomeCard, type HomeCategory, type HomeRow, type MarketplaceHomeData as HomeView } from "@/features/marketplace/home/home-types";
import { DEFAULT_MARKETPLACE_HOME, type MarketplaceHomeContent } from "@/features/marketplace/home/marketplace-sections";
import type { Facets, PublicCard } from "@/features/marketplace/live/public-contract";
import { typeCover } from "@/features/marketplace/live/type-covers";
import { loadPublicCatalogPage } from "./marketplace-public";

const ROWS = 3;
const ROW_SIZE = 8;

/** Published home content. The admin builder (`lib/site-content`) will supply this; until then the defaults apply. */
export async function loadMarketplaceHomeContent(): Promise<MarketplaceHomeContent> {
  return DEFAULT_MARKETPLACE_HOME;
}

/** The catalog's product types, as the header bar, the category tiles and the footer list them. */
export function headerCategories(facets: Facets): HomeCategory[] {
  return facets.categories.flatMap((c) =>
    c.types.map((ty) => ({
      key: ty.key,
      label: { ar: ty.name_ar || ty.name_en, en: ty.name_en || ty.name_ar },
      href: `/market?category=${c.key}&type=${ty.key}`,
      image: typeCover(ty.key),
    })),
  );
}

export type MarketplaceHomeData = HomeView & { cards: PublicCard[] };

/**
 * Everything on the home that comes from the real catalog; every read degrades to an empty section. `demo` (local design
 * review only, see `isMarketplaceDemoEnabled`) swaps in sample campaigns, categories and cards.
 */
export async function loadMarketplaceHomeData(facets: Facets, newest: PublicCard[], demo = false): Promise<MarketplaceHomeData> {
  const content = demo ? demoHomeContent(new Date()) : await loadMarketplaceHomeContent();
  const top = facets.categories.filter((c) => c.count > 0).slice(0, ROWS);
  const flashKey = demo ? undefined : content.flash?.categoryKey;
  const [rowPages, flashPage] = await Promise.all([
    Promise.all(top.map((c) => loadPublicCatalogPage({ category: c.key, sort: "newest", page: 1, limit: ROW_SIZE }))),
    flashKey ? loadPublicCatalogPage({ category: flashKey, sort: "newest", page: 1, limit: ROW_SIZE }) : Promise.resolve(null),
  ]);
  const rows: HomeRow[] = top.flatMap((c, i) => {
    const items = rowPages[i]?.items ?? [];
    return items.length > 0 ? [{ category: { key: c.key, name_ar: c.name_ar, name_en: c.name_en }, items }] : [];
  });
  const flashCards = flashPage?.items ?? [];
  const cards = [...newest, ...rows.flatMap((r) => r.items), ...flashCards];
  const seen = new Map<string, string>();
  for (const card of cards) if (card.seller_official && card.seller_slug && !seen.has(card.seller_slug)) seen.set(card.seller_slug, card.seller_name);
  return {
    content,
    categories: demo ? demoCategories : headerCategories(facets),
    recentSample: demo ? demoRecentCards : [],
    demo,
    newest,
    rows,
    flashItems: demo ? demoFlashCards : flashCards.map(toHomeCard),
    showrooms: [...seen].slice(0, 12).map(([slug, name]) => ({ slug, name })),
    cards,
  };
}
