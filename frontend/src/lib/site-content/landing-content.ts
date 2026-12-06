/**
 * The landing page and the five audience pages as editable pages, and back. Like the Marketplace home, converting the shipped
 * content to a page and back gives the same content, so publishing the current design changes nothing a visitor sees.
 *
 * The stored text is the Arabic page (the language these pages are written in); the English landing keeps its built-in copy.
 */
import { AUDIENCE_CARDS, AUDIENCE_PAGES, HERO_ACCORDION, type AudienceCardContent, type AudiencePageContent, type HeroAccordionContent } from "@/features/landing/brand/landing-sections";
import type { AudienceSlug } from "@/lib/taxonomy/audiences";
import { audienceCardsSchema, audiencePageSchema, heroAccordionSchema, pageContentSchema, type PageContent } from "./schema";

const HERO_ID = "hero";
const CARDS_ID = "audience-cards";
const PAGE_ID = "page";

export function fromLanding(hero: HeroAccordionContent = HERO_ACCORDION, cards: AudienceCardContent[] = AUDIENCE_CARDS): PageContent {
  return {
    schema: 1,
    sections: [
      { id: HERO_ID, data: { type: "hero_accordion", ...structuredClone(hero) } },
      { id: CARDS_ID, data: { type: "audience_cards", cards: cards.map(({ slug, title, body }) => ({ slug, title, body })) } },
    ],
  };
}

export function fromAudience(slug: AudienceSlug, page: AudiencePageContent = AUDIENCE_PAGES[slug]): PageContent {
  const { img, ...rest } = structuredClone(page);
  void img;
  return { schema: 1, sections: [{ id: PAGE_ID, data: { type: "audience_page", ...rest } }] };
}

const sectionData = (raw: unknown, type: string): unknown => {
  const parsed = pageContentSchema.safeParse(raw);
  return parsed.success ? parsed.data.sections.find((s) => !s.hidden && (s.data as { type?: unknown }).type === type)?.data : undefined;
};

/** The landing's hero and audience cards from a stored page; each is null when it is missing or invalid (the built-in one stays). */
export function toLanding(raw: unknown): { hero: HeroAccordionContent | null; cards: AudienceCardContent[] | null } {
  const hero = heroAccordionSchema.safeParse(sectionData(raw, "hero_accordion"));
  const cards = audienceCardsSchema.safeParse(sectionData(raw, "audience_cards"));
  return {
    hero: hero.success ? (({ type, ...rest }) => (void type, rest))(hero.data) : null,
    // the icon and picture of a card belong to its audience, not to the text
    cards: cards.success ? cards.data.cards.flatMap((c) => { const shipped = AUDIENCE_CARDS.find((s) => s.slug === c.slug); return shipped ? [{ ...shipped, title: c.title, body: c.body }] : []; }) : null,
  };
}

/** One audience page from a stored page, or null (the built-in one stays). */
export function toAudience(slug: AudienceSlug, raw: unknown): AudiencePageContent | null {
  const parsed = audiencePageSchema.safeParse(sectionData(raw, "audience_page"));
  if (!parsed.success || parsed.data.slug !== slug) return null;
  const { type, ...rest } = parsed.data;
  void type;
  return { ...rest, img: AUDIENCE_PAGES[slug].img };
}
