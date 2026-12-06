import type { BlockStyle } from "./block-style";
import type { CampaignHero, CollectionBanner, FlashWindow, MarketplaceHomeContent, Newsletter, PercentBanner, Shortcut } from "./marketplace-sections";

/** The blocks filled from the catalog: they can be moved, styled and hidden, not written or deleted. */
export const CATALOG_BLOCKS = ["catalog-recent", "catalog-categories", "catalog-new", "catalog-rows", "catalog-showrooms"] as const;
export type CatalogBlockId = (typeof CATALOG_BLOCKS)[number];

type Of<T extends string, D> = { id: string; type: T; data: D; style?: BlockStyle };
export type HomeBlock =
  | Of<"campaign_hero", CampaignHero>
  | Of<"shortcuts", { items: Shortcut[] }>
  | Of<"percent_banner", PercentBanner>
  | Of<"flash_window", FlashWindow>
  | Of<"collection_banner", CollectionBanner>
  | Of<"newsletter", Newsletter>
  | { id: CatalogBlockId; type: "catalog"; style?: BlockStyle };

/** The order of the built-in design. A content block is named by its section type, a catalog block by its id. */
export const DEFAULT_ORDER = ["campaign_hero", "shortcuts", "percent_banner", "catalog-recent", "flash_window", "catalog-categories", "collection_banner", "catalog-new", "catalog-rows", "catalog-showrooms", "newsletter"] as const;

/** The blocks to draw: the page's own list when it has one, else the content in the built-in order. */
export function blocksOf(content: MarketplaceHomeContent): HomeBlock[] {
  if (content.blocks) return content.blocks;
  const data: Record<string, object | null> = {
    campaign_hero: content.campaignHero,
    shortcuts: content.shortcuts.length ? { items: content.shortcuts } : null,
    percent_banner: content.percentBanner,
    flash_window: content.flash,
    collection_banner: content.collectionBanner,
    newsletter: content.newsletter,
  };
  return DEFAULT_ORDER.flatMap((key): HomeBlock[] => {
    if ((CATALOG_BLOCKS as readonly string[]).includes(key)) return [{ id: key as CatalogBlockId, type: "catalog" }];
    return data[key] ? [{ id: key, type: key, data: data[key] } as HomeBlock] : [];
  });
}
