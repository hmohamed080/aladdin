/** Editing helpers for a Marketplace home draft. Pure, so they are tested without a browser. */
import { demoHomeContent } from "@/features/marketplace/home/demo-content";
import { fromMarketplaceHome } from "@/lib/site-content/marketplace-home";
import type { PageContent, Section } from "@/lib/site-content/schema";

const SCHEDULED = new Set(["deals_bar", "campaign_hero", "percent_banner", "collection_banner", "flash_window"]);

export const typeOf = (s: Section) => (s.data as { type: string }).type;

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

/** An empty date means "no limit": the key is left out of the stored section. */
export function cleanContent(content: PageContent): PageContent {
  return {
    schema: 1,
    sections: content.sections.map((s) => ({ ...s, data: Object.fromEntries(Object.entries(s.data as Record<string, unknown>).filter(([k, v]) => !((k === "startsAt" || k === "endsAt") && !v))) })),
  };
}

/** Sections the page does not have yet, offered with sample text and added hidden, so nothing appears by accident. */
export function missingSections(content: PageContent, now: Date): Section[] {
  const present = new Set(content.sections.map(typeOf));
  return fromMarketplaceHome(demoHomeContent(now)).sections.filter((s) => !present.has(typeOf(s))).map((s) => ({ ...s, hidden: true }));
}
