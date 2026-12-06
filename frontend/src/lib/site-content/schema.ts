import { z } from "zod";
import { ALIGNS, DEVICES, INKS, RADII, RANGES, SHADOWS, STEPS, SURFACES, type BlockStyle } from "@/features/marketplace/home/block-style";
import { CATALOG_BLOCKS } from "@/features/marketplace/home/blocks";
import { AUDIENCE_SLUGS } from "@/lib/taxonomy/audiences";
import { isRenderableImage } from "./image-directories";

/**
 * Validated shapes of the editable site content (Change Proposal §13). One schema per section type; a page is an ordered
 * list of sections. The same schemas validate an admin edit before it is saved and a published row before it is rendered,
 * so a malformed override can never reach a visitor: the loader falls back to the shipped default instead.
 *
 * Links are limited to same-site paths or https URLs, and every image needs alternative text (§13 "Media library with
 * alternative text"). No section accepts raw HTML.
 */
const text = (max: number) => z.string().trim().min(1).max(max);
const href = z.string().trim().max(300).refine((v) => /^\/(?!\/)/.test(v) || /^#[\w-]+$/.test(v) || /^https:\/\//.test(v), "Link must be a site path, an anchor or an https URL");
const imageSrc = z.string().trim().max(300).refine(isRenderableImage, "Image must be a path in the site's image folders, for example /assets/photo.webp");
const image = z.object({ src: imageSrc, alt: text(200) });
const iso = z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Invalid date");
const localized = z.object({ ar: text(400), en: text(400) });
/** A line the design may leave blank (both languages are still present). */
const optionalLine = z.object({ ar: z.string().trim().max(400), en: z.string().trim().max(400) });

export const heroPanelSchema = z.object({ id: z.string().regex(/^[a-z0-9-]{1,40}$/), title: text(40), headline: text(120), body: text(300), cta: z.object({ label: text(40), href }), image });
export const heroAccordionSchema = z.object({
  type: z.literal("hero_accordion"),
  label: text(80),
  autoplay: z.boolean(),
  autoplayMs: z.number().int().min(3000).max(20000),
  hoverDelayMs: z.number().int().min(0).max(1000),
  pause: text(60),
  play: text(60),
  collapsible: z.boolean(),
  startIndex: z.number().int().min(0).max(4),
  layout: z.enum(["auto", "horizontal", "vertical"]),
  pointerMotion: z.boolean(),
  radius: z.number().int().min(0).max(48),
  gap: z.number().int().min(0).max(32),
  panels: z.array(heroPanelSchema).length(5),
});

export const audienceCardsSchema = z.object({
  type: z.literal("audience_cards"),
  cards: z
    .array(z.object({ slug: z.enum(AUDIENCE_SLUGS), title: text(60), body: text(240) }))
    .length(5)
    .refine((cards) => new Set(cards.map((c) => c.slug)).size === cards.length, "one card per audience"),
});

const pair = z.object({ title: text(80), body: text(300) });
export const audiencePageSchema = z.object({
  type: z.literal("audience_page"),
  slug: z.enum(AUDIENCE_SLUGS),
  title: text(80),
  intro: text(300),
  whoFor: text(200),
  need: text(200),
  gets: text(200),
  benefits: z.array(pair).min(1).max(6),
  pathTitle: text(80),
  how: z.array(pair).min(1).max(6),
  features: z.array(pair).min(1).max(8),
  faq: z.array(z.tuple([text(160), text(600)])).min(1).max(12),
  cta: text(40),
  extra: z.object({ title: text(80), body: text(300), points: z.array(text(120)).min(1).max(8) }),
});

const schedule = { startsAt: iso.optional(), endsAt: iso.optional() };
const refineWindow = <T extends { startsAt?: string; endsAt?: string }>(v: T) => !v.startsAt || !v.endsAt || Date.parse(v.startsAt) < Date.parse(v.endsAt);
const windowMessage = { message: "endsAt must be after startsAt", path: ["endsAt"] };

export const dealsBarSchema = z.object({ type: z.literal("deals_bar"), text: localized, href, ...schedule }).refine(refineWindow, windowMessage);
const sideOffer = z.object({ id: z.string().regex(/^[a-z0-9-]{1,30}$/), title: localized, body: localized, href, icon: z.enum(["stock", "home"]).optional() });
export const campaignHeroSchema = z.object({ type: z.literal("campaign_hero"), eyebrow: localized, title: localized, body: optionalLine, cta: localized, href, image: z.object({ src: imageSrc, alt: localized }), offers: z.array(sideOffer).max(4).optional(), timed: z.boolean().optional(), ...schedule }).refine(refineWindow, windowMessage);
export const SHORTCUT_ICONS = ["deals", "flash", "discount", "play", "voucher", "reward", "pros", "cart", "orders", "returns"] as const;
export const shortcutsSchema = z.object({ type: z.literal("shortcuts"), items: z.array(z.object({ id: z.enum(SHORTCUT_ICONS), label: localized, href })).max(8) });
export const flashSchema = z.object({ type: z.literal("flash_window"), title: localized, body: localized.optional(), categoryKey: z.string().regex(/^[a-z0-9_]{1,64}$/), startsAt: iso.optional(), endsAt: iso }).refine(refineWindow, windowMessage);
export const collectionBannerSchema = z.object({ type: z.literal("collection_banner"), title: localized, body: localized, cta: localized, href, image: z.object({ src: imageSrc, alt: localized }), ...schedule }).refine(refineWindow, windowMessage);

export const percentBannerSchema = z.object({ type: z.literal("percent_banner"), lead: localized, percent: z.number().int().min(1).max(99), off: localized, body: localized, cta: localized, href, images: z.array(imageSrc).max(6), ...schedule }).refine(refineWindow, windowMessage);
export const newsletterSchema = z.object({ type: z.literal("newsletter"), title: localized, body: localized });

export const SECTION_SCHEMAS = {
  hero_accordion: heroAccordionSchema,
  audience_cards: audienceCardsSchema,
  audience_page: audiencePageSchema,
  deals_bar: dealsBarSchema,
  campaign_hero: campaignHeroSchema,
  shortcuts: shortcutsSchema,
  flash_window: flashSchema,
  collection_banner: collectionBannerSchema,
  percent_banner: percentBannerSchema,
  newsletter: newsletterSchema,
} as const;
export type SectionType = keyof typeof SECTION_SCHEMAS;
export const SECTION_TYPES = Object.keys(SECTION_SCHEMAS) as SectionType[];

/** Which section types each page kind may hold (the "approved blocks" of the design system). */
export const PAGE_KINDS = {
  landing: ["hero_accordion", "audience_cards"],
  audience: ["audience_page"],
  marketplace_home: ["deals_bar", "campaign_hero", "shortcuts", "flash_window", "collection_banner", "percent_banner", "newsletter"],
} as const satisfies Record<string, readonly SectionType[]>;
export type PageKind = keyof typeof PAGE_KINDS;

const range = ([min, max]: readonly [number, number]) => z.number().int().min(min).max(max).optional();
const step = (steps: readonly number[]) => z.number().refine((n) => steps.includes(n), "not a design-system step").optional();
export const blockStyleSchema = z
  .object({
    background: z.enum(SURFACES).optional(),
    color: z.enum(INKS).optional(),
    radius: z.union([z.literal(RADII[0]), z.literal(RADII[1]), z.literal(RADII[2]), z.literal(RADII[3]), z.literal(RADII[4])]).optional(),
    shadow: z.enum(SHADOWS).optional(),
    align: z.enum(ALIGNS).optional(),
    paddingY: step(STEPS.paddingY),
    paddingX: step(STEPS.paddingX),
    spaceBefore: step(STEPS.spaceBefore),
    spaceAfter: step(STEPS.spaceAfter),
    titleSize: step(STEPS.titleSize),
    width: range(RANGES.width),
    hideOn: z.array(z.enum(DEVICES)).max(3).optional(),
  })
  .strict();

export type Section = { id: string; data: unknown; hidden?: boolean; style?: BlockStyle };
export type CatalogSettings = Partial<Record<(typeof CATALOG_BLOCKS)[number], { hidden?: boolean; style?: BlockStyle }>>;

/** What a page's draft and published versions hold (docs/database/site-content.md). */
export type PageContent = {
  schema: 1;
  sections: Section[];
  /** ids of sections and catalog blocks, top to bottom; absent = the built-in order */
  order?: string[];
  /** settings of the blocks filled from the catalog */
  catalog?: CatalogSettings;
};
export const pageContentSchema = z.object({
  schema: z.literal(1),
  sections: z.array(z.object({ id: z.string().regex(/^(?!catalog-)[a-z0-9_-]{1,40}$/), hidden: z.boolean().optional(), style: blockStyleSchema.optional(), data: z.record(z.string(), z.unknown()) })).max(40),
  order: z.array(z.string().regex(/^[a-z0-9_-]{1,40}$/)).max(60).optional(),
  catalog: z.record(z.enum(CATALOG_BLOCKS), z.object({ hidden: z.boolean().optional(), style: blockStyleSchema.optional() })).optional(),
});

export type ValidationIssue = { sectionId: string; message: string };

/** Validate an ordered list of sections for a page kind. Empty result = valid. */
export function validatePage(kind: PageKind, sections: readonly Section[]): ValidationIssue[] {
  const allowed = PAGE_KINDS[kind] as readonly string[];
  const issues: ValidationIssue[] = [];
  const ids = new Set<string>();
  for (const section of sections) {
    if (ids.has(section.id)) issues.push({ sectionId: section.id, message: "Duplicate section id" });
    ids.add(section.id);
    const type = (section.data as { type?: unknown } | null)?.type;
    if (typeof type !== "string" || !(type in SECTION_SCHEMAS)) {
      issues.push({ sectionId: section.id, message: "Unknown section type" });
      continue;
    }
    if (!allowed.includes(type)) {
      issues.push({ sectionId: section.id, message: `Section type ${type} is not allowed on a ${kind} page` });
      continue;
    }
    const parsed = SECTION_SCHEMAS[type as SectionType].safeParse(section.data);
    if (!parsed.success) for (const issue of parsed.error.issues) issues.push({ sectionId: section.id, message: `${issue.path.join(".") || "section"}: ${issue.message}` });
  }
  return issues;
}
