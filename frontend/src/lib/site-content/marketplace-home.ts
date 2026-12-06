/**
 * The Marketplace home as an editable page: one section per surface. Converting the shipped content to a page and back
 * gives the same content, so publishing "the current design" changes nothing a visitor sees.
 */
import { CATALOG_BLOCKS, DEFAULT_ORDER, type HomeBlock } from "@/features/marketplace/home/blocks";
import type { CampaignHero, CollectionBanner, DealsBar, FlashWindow, MarketplaceHomeContent, Newsletter, PercentBanner, Shortcut } from "@/features/marketplace/home/marketplace-sections";
import { SECTION_SCHEMAS, pageContentSchema, validatePage, type PageContent, type Section, type SectionType } from "./schema";

/** The built-in (or a plain) design as a page; a page that was already arranged is kept as stored, not rebuilt here. */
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

const typeOf = (s: Section) => (s.data as { type: string }).type;
const isCatalog = (id: string) => (CATALOG_BLOCKS as readonly string[]).includes(id);

/**
 * Every block of a page, top to bottom, as ids: the page's own order, with anything it does not mention placed where the
 * built-in design has it. The deals bar belongs to the header and is not listed.
 */
export function orderOf(page: PageContent): string[] {
  const body = page.sections.filter((s) => typeOf(s) !== "deals_bar");
  const known = new Set([...body.map((s) => s.id), ...CATALOG_BLOCKS]);
  const rank = (id: string) => (DEFAULT_ORDER as readonly string[]).indexOf(isCatalog(id) ? id : typeOf(body.find((s) => s.id === id)!));
  const order = [...new Set(page.order ?? [])].filter((id) => known.has(id));
  for (const id of [...known].filter((id) => !order.includes(id)).sort((a, b) => rank(a) - rank(b))) {
    const before = order.findIndex((other) => rank(other) > rank(id));
    order.splice(before === -1 ? order.length : before, 0, id);
  }
  return order;
}

/**
 * The home content of a stored page, or null when any part of it is invalid (the caller keeps the shipped design).
 * The builder preview asks for the blocks of every page, so that each carries the section id it is picked by.
 */
export function toMarketplaceHome(raw: unknown, { builder = false } = {}): MarketplaceHomeContent | null {
  const page = pageContentSchema.safeParse(raw);
  if (!page.success || validatePage("marketplace_home", page.data.sections).length > 0) return null;
  const out: MarketplaceHomeContent = { dealsBar: null, campaignHero: null, shortcuts: [], flash: null, collectionBanner: null, percentBanner: null, newsletter: null };
  const parsed = new Map<string, object>();
  for (const section of page.data.sections) {
    if (section.hidden) continue;
    const type = section.data.type as SectionType;
    const data = Object.fromEntries(Object.entries(SECTION_SCHEMAS[type].parse(section.data)).filter(([key]) => key !== "type"));
    parsed.set(section.id, data);
    if (type === "deals_bar") out.dealsBar ??= data as unknown as DealsBar;
    else if (type === "campaign_hero") out.campaignHero ??= data as unknown as CampaignHero;
    else if (type === "shortcuts" && !out.shortcuts.length) out.shortcuts = (data as unknown as { items: Shortcut[] }).items;
    else if (type === "flash_window") out.flash ??= data as unknown as FlashWindow;
    else if (type === "collection_banner") out.collectionBanner ??= data as unknown as CollectionBanner;
    else if (type === "percent_banner") out.percentBanner ??= data as unknown as PercentBanner;
    else if (type === "newsletter") out.newsletter ??= data as unknown as Newsletter;
  }
  const content = page.data as PageContent;
  const arranged = content.order || content.catalog || content.sections.some((s) => s.style);
  if (!arranged && !builder) return out;
  const bar = content.sections.find((s) => !s.hidden && typeOf(s) === "deals_bar");
  if (bar?.style) out.dealsBarStyle = bar.style;
  if (bar && builder) out.dealsBarId = bar.id;
  out.blocks = orderOf(content).flatMap((id): HomeBlock[] => {
    if (isCatalog(id)) {
      const settings = content.catalog?.[id as (typeof CATALOG_BLOCKS)[number]];
      return settings?.hidden ? [] : [{ id, type: "catalog", style: settings?.style } as HomeBlock];
    }
    const section = content.sections.find((s) => s.id === id)!;
    const data = parsed.get(id);
    return data ? [{ id, type: typeOf(section), data, style: section.style } as HomeBlock] : [];
  });
  return out;
}
