/**
 * Ready-made sections and whole-page templates for the Marketplace home. Both only combine what the builder already does:
 * a preset is a section type added with a design from the design system; a template re-orders, shows and hides the blocks of
 * the draft and sets some designs. Neither writes new content text, and an applied template is one undo step.
 */
import type { BlockStyle } from "@/features/marketplace/home/block-style";
import { orderOf } from "@/lib/site-content/marketplace-home";
import type { PageContent, SectionType } from "@/lib/site-content/schema";
import { addableTypes, addBlock, isCatalogBlock, setHidden, setStyle, typeOf } from "./sections";

export type Preset = { id: string; type: SectionType; style: BlockStyle };

export const PRESETS: readonly Preset[] = [
  { id: "campaign-dark", type: "campaign_hero", style: { background: "navy", color: "cream", radius: 20, spaceBefore: 16 } },
  { id: "percent-sand", type: "percent_banner", style: { background: "sand", radius: 20, shadow: "sm" } },
  { id: "collection-wide", type: "collection_banner", style: { radius: 32, titleSize: 48 } },
  { id: "flash-terra", type: "flash_window", style: { background: "terra", color: "cream", radius: 20 } },
  { id: "shortcuts-compact", type: "shortcuts", style: { background: "cream", paddingY: 8 } },
  { id: "newsletter-centered", type: "newsletter", style: { background: "navy", color: "cream", align: "center", radius: 12 } },
];

/** The presets whose section type can be added to this draft now. */
export function availablePresets(content: PageContent, now: Date): Preset[] {
  const addable = new Set(addableTypes(content, now));
  return PRESETS.filter((p) => addable.has(p.type));
}

/** Adds the preset's section after the picked block and gives it the preset's design. */
export function addPreset(content: PageContent, presetId: string, after: string | null, now: Date): { content: PageContent; id: string | null } {
  const preset = PRESETS.find((p) => p.id === presetId);
  if (!preset) return { content, id: after };
  const added = addBlock(content, preset.type, after, now);
  if (!added.id || added.id === after) return added;
  let next = added.content;
  for (const [key, value] of Object.entries(preset.style)) next = setStyle(next, added.id, key as keyof BlockStyle, value as never);
  return { content: next, id: added.id };
}

export type Template = {
  id: string;
  /** block groups from top to bottom: a section type, or a catalog block id; the rest keep their order after these */
  order: readonly string[];
  hide?: readonly string[];
  styles?: Readonly<Record<string, BlockStyle>>;
};

export const TEMPLATES: readonly Template[] = [
  { id: "offers-first", order: ["campaign_hero", "percent_banner", "flash_window", "shortcuts", "collection_banner", "catalog-recent", "catalog-categories", "catalog-new", "catalog-rows", "catalog-showrooms", "newsletter"] },
  { id: "catalog-first", order: ["shortcuts", "catalog-recent", "catalog-categories", "catalog-new", "catalog-rows", "campaign_hero", "flash_window", "percent_banner", "collection_banner", "catalog-showrooms", "newsletter"] },
  {
    id: "minimal",
    order: ["campaign_hero", "shortcuts", "catalog-categories", "catalog-new", "catalog-rows", "catalog-recent", "catalog-showrooms", "flash_window"],
    hide: ["percent_banner", "collection_banner", "newsletter"],
  },
  {
    id: "bold",
    order: ["campaign_hero", "percent_banner", "flash_window", "shortcuts", "collection_banner", "catalog-categories", "catalog-new", "catalog-rows", "catalog-recent", "catalog-showrooms", "newsletter"],
    styles: { campaign_hero: { background: "navy", color: "cream", radius: 20 }, percent_banner: { background: "terra", color: "cream", radius: 20 }, flash_window: { background: "navy", color: "cream", radius: 20 } },
  },
];

/** The ids a group of a template stands for: the one catalog block, or every section of that type. */
const idsOf = (content: PageContent, group: string): string[] =>
  isCatalogBlock(group) ? [group] : content.sections.filter((s) => typeOf(s) === group).map((s) => s.id);

/** The draft laid out by a template: its order, what it hides and shows, and the designs it sets. Text is never touched. */
export function applyTemplate(content: PageContent, templateId: string): PageContent {
  const template = TEMPLATES.find((t) => t.id === templateId);
  if (!template) return content;
  const hide = new Set(template.hide ?? []);
  const named = template.order.flatMap((group) => idsOf(content, group));
  // blocks the template does not name keep their place after the named ones
  let next: PageContent = { ...content, order: [...named, ...orderOf(content).filter((id) => !named.includes(id))] };
  for (const group of [...template.order, ...hide]) {
    for (const id of idsOf(next, group)) {
      next = setHidden(next, id, hide.has(group));
      for (const [key, value] of Object.entries(template.styles?.[group] ?? {})) next = setStyle(next, id, key as keyof BlockStyle, value as never);
    }
  }
  return next;
}
