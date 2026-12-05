/**
 * The Marketplace home as an editable page: one section per surface. Converting the shipped content to a page and back
 * gives the same content, so publishing "the current design" changes nothing a visitor sees.
 */
import type { CampaignHero, CollectionBanner, DealsBar, FlashWindow, MarketplaceHomeContent, Newsletter, PercentBanner, Shortcut } from "@/features/marketplace/home/marketplace-sections";
import { SECTION_SCHEMAS, pageContentSchema, validatePage, type PageContent, type Section, type SectionType } from "./schema";

export function fromMarketplaceHome(content: MarketplaceHomeContent): PageContent {
  const sections: Section[] = [];
  const add = (id: string, type: SectionType, data: object | null) => {
    if (data) sections.push({ id, data: { type, ...data } });
  };
  add("deals-bar", "deals_bar", content.dealsBar);
  add("campaign-hero", "campaign_hero", content.campaignHero);
  add("shortcuts", "shortcuts", { items: content.shortcuts });
  add("percent-banner", "percent_banner", content.percentBanner);
  add("flash", "flash_window", content.flash);
  add("collection-banner", "collection_banner", content.collectionBanner);
  add("newsletter", "newsletter", content.newsletter);
  return { schema: 1, sections };
}

/** The home content of a stored page, or null when any part of it is invalid (the caller keeps the shipped design). */
export function toMarketplaceHome(raw: unknown): MarketplaceHomeContent | null {
  const page = pageContentSchema.safeParse(raw);
  if (!page.success || validatePage("marketplace_home", page.data.sections).length > 0) return null;
  const out: MarketplaceHomeContent = { dealsBar: null, campaignHero: null, shortcuts: [], flash: null, collectionBanner: null, percentBanner: null, newsletter: null };
  for (const section of page.data.sections) {
    if (section.hidden) continue;
    const type = section.data.type as SectionType;
    const data = Object.fromEntries(Object.entries(SECTION_SCHEMAS[type].parse(section.data)).filter(([key]) => key !== "type"));
    if (type === "deals_bar") out.dealsBar ??= data as unknown as DealsBar;
    else if (type === "campaign_hero") out.campaignHero ??= data as unknown as CampaignHero;
    else if (type === "shortcuts") out.shortcuts = (data as unknown as { items: Shortcut[] }).items;
    else if (type === "flash_window") out.flash ??= data as unknown as FlashWindow;
    else if (type === "collection_banner") out.collectionBanner ??= data as unknown as CollectionBanner;
    else if (type === "percent_banner") out.percentBanner ??= data as unknown as PercentBanner;
    else if (type === "newsletter") out.newsletter ??= data as unknown as Newsletter;
  }
  return out;
}
