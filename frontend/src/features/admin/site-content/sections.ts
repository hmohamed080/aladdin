/** The page builder's operations on a Marketplace home draft. Pure, so they are tested without a browser. */
import type { BlockStyle } from "@/features/marketplace/home/block-style";
import { CATALOG_BLOCKS, type CatalogBlockId } from "@/features/marketplace/home/blocks";
import { demoHomeContent } from "@/features/marketplace/home/demo-content";
import { fromMarketplaceHome, orderOf } from "@/lib/site-content/marketplace-home";
import type { PageContent, Section, SectionType } from "@/lib/site-content/schema";

const SCHEDULED = new Set(["deals_bar", "campaign_hero", "percent_banner", "collection_banner", "flash_window"]);
/** Types a page may hold more than once. The others feed the header, the catalog or a form that exists once. */
const REPEATABLE = new Set(["campaign_hero", "shortcuts", "percent_banner", "collection_banner"]);
const DEALS_BAR = "deals_bar";

export const typeOf = (s: Section) => (s.data as { type: string }).type;
export const isCatalogBlock = (id: string): id is CatalogBlockId => (CATALOG_BLOCKS as readonly string[]).includes(id);
export const sectionOf = (content: PageContent, id: string) => content.sections.find((s) => s.id === id);

/** The deals bar first (it sits in the header and does not move), then the blocks in page order. */
export function blockList(content: PageContent): string[] {
  return [...content.sections.filter((s) => typeOf(s) === DEALS_BAR).map((s) => s.id), ...orderOf(content)];
}

export const isMovable = (content: PageContent, id: string) => {
  const section = sectionOf(content, id);
  return !section || typeOf(section) !== DEALS_BAR;
};
export const isHidden = (content: PageContent, id: string) => Boolean(isCatalogBlock(id) ? content.catalog?.[id]?.hidden : sectionOf(content, id)?.hidden);
export const styleOf = (content: PageContent, id: string): BlockStyle => (isCatalogBlock(id) ? content.catalog?.[id]?.style : sectionOf(content, id)?.style) ?? {};
export const canDuplicate = (content: PageContent, id: string) => {
  const section = sectionOf(content, id);
  return Boolean(section) && REPEATABLE.has(typeOf(section!));
};

/** Moves a block to the place of `target` in the page order. */
export function moveBlock(content: PageContent, id: string, target: string): PageContent {
  const order = orderOf(content);
  const from = order.indexOf(id);
  const to = order.indexOf(target);
  if (from === -1 || to === -1 || from === to) return content;
  order.splice(to, 0, ...order.splice(from, 1));
  return { ...content, order };
}

export function stepBlock(content: PageContent, id: string, by: -1 | 1): PageContent {
  const order = orderOf(content);
  const target = order[order.indexOf(id) + by];
  return order.includes(id) && target ? moveBlock(content, id, target) : content;
}

type Change = { hidden?: boolean; style?: BlockStyle; data?: unknown };

function change(content: PageContent, id: string, patch: Change): PageContent {
  if (isCatalogBlock(id)) {
    const { hidden, style } = { ...content.catalog?.[id], ...patch };
    const catalog = { ...content.catalog, [id]: { ...(hidden ? { hidden } : {}), ...(style ? { style } : {}) } };
    if (!hidden && !style) delete catalog[id];
    const next: PageContent = { ...content, catalog };
    if (!Object.keys(catalog).length) delete next.catalog;
    return next;
  }
  return { ...content, sections: content.sections.map((s) => (s.id === id ? ({ ...s, ...patch } as Section) : s)) };
}

export const setHidden = (content: PageContent, id: string, hidden: boolean) => change(content, id, { hidden });
export const setData = (content: PageContent, id: string, data: unknown) => change(content, id, { data });

/** Sets one design control; `undefined` (or an empty list) returns it to the built-in design. */
export function setStyle<K extends keyof BlockStyle>(content: PageContent, id: string, key: K, value: BlockStyle[K]): PageContent {
  const style: BlockStyle = { ...styleOf(content, id), [key]: value };
  if (value === undefined || (Array.isArray(value) && value.length === 0)) delete style[key];
  return change(content, id, { style: Object.keys(style).length ? style : undefined });
}
export const resetStyle = (content: PageContent, id: string) => change(content, id, { style: undefined });

const freeId = (content: PageContent, base: string) => {
  const used = new Set(content.sections.map((s) => s.id));
  let id = base;
  for (let n = 2; used.has(id); n++) id = `${base.slice(0, 36)}-${n}`;
  return id;
};

/** Puts a section into the page after `after` (at the end when that is not a movable block). */
function insert(content: PageContent, section: Section, after: string | null): PageContent {
  const sections = [...content.sections, section];
  if (typeOf(section) === DEALS_BAR) return { ...content, sections };
  const order = orderOf(content);
  const at = after ? order.indexOf(after) : -1;
  order.splice(at === -1 ? order.length : at + 1, 0, section.id);
  return { ...content, sections, order };
}

export function duplicateBlock(content: PageContent, id: string): { content: PageContent; id: string } {
  if (!canDuplicate(content, id)) return { content, id };
  const source = sectionOf(content, id)!;
  const copy = { ...structuredClone(source), id: freeId(content, source.id) };
  return { content: insert(content, copy, id), id: copy.id };
}

/** Catalog blocks cannot be removed, only hidden. */
export function removeBlock(content: PageContent, id: string): PageContent {
  if (isCatalogBlock(id)) return content;
  return { ...content, sections: content.sections.filter((s) => s.id !== id), ...(content.order ? { order: content.order.filter((x) => x !== id) } : {}) };
}

const samples = (now: Date) => fromMarketplaceHome(demoHomeContent(now)).sections;

/** The section types that can be added now: every missing one, and another of a repeatable one. */
export function addableTypes(content: PageContent, now: Date): SectionType[] {
  const present = new Set(content.sections.map(typeOf));
  return samples(now).map((s) => typeOf(s) as SectionType).filter((type) => !present.has(type) || REPEATABLE.has(type));
}

/** Adds a section filled with sample text after the picked block. Visitors see it only once the draft is published. */
export function addBlock(content: PageContent, type: SectionType, after: string | null, now: Date): { content: PageContent; id: string | null } {
  const sample = samples(now).find((s) => typeOf(s) === type);
  if (!sample || !addableTypes(content, now).includes(type)) return { content, id: after };
  const section = { ...sample, id: freeId(content, sample.id) };
  return { content: insert(content, section, after), id: section.id };
}

/** The fields of a section, showing the schedule of a time-limited one even when it has no dates yet. */
export function editableFields(section: Section): [string, unknown][] {
  const data = section.data as Record<string, unknown>;
  const all = SCHEDULED.has(typeOf(section)) ? { ...data, startsAt: data.startsAt ?? "", endsAt: data.endsAt ?? "" } : data;
  return Object.entries(all).filter(([k]) => k !== "type");
}

/** What "Add item" starts from when a list has been emptied: blank text, which validation asks to be filled. */
export function newListItem(list: string): unknown {
  const blank = () => ({ ar: "", en: "" });
  if (list === "items") return { id: "deals", label: blank(), href: "/market" };
  if (list === "offers") return { id: "offer-1", title: blank(), body: blank(), href: "/market" };
  if (list === "images") return "";
  return undefined;
}

/** What is stored: an empty date means "no limit", and a cleared setting leaves no key behind. */
export function cleanContent(content: PageContent): PageContent {
  const sections = content.sections.map((s) => ({
    ...s,
    data: Object.fromEntries(Object.entries(s.data as Record<string, unknown>).filter(([k, v]) => !((k === "startsAt" || k === "endsAt") && !v))),
  }));
  // the JSON round trip drops the keys that were set back to undefined
  return JSON.parse(JSON.stringify({ ...content, sections })) as PageContent;
}

/** Equality that ignores key order, which the database does not keep. */
export function sameContent(a: PageContent | null, b: PageContent | null): boolean {
  const sorted = (_key: string, v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([p], [q]) => (p < q ? -1 : 1))) : v);
  const stable = (c: PageContent | null) => JSON.stringify(c && cleanContent(c), sorted);
  return stable(a) === stable(b);
}
