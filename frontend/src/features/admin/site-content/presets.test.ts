import { describe, expect, it } from "vitest";
import { demoHomeContent } from "@/features/marketplace/home/demo-content";
import { fromMarketplaceHome, orderOf } from "@/lib/site-content/marketplace-home";
import { pageContentSchema } from "@/lib/site-content/schema";
import { addPreset, applyTemplate, availablePresets, PRESETS, TEMPLATES } from "./presets";
import { blockList, isHidden, sectionOf, styleOf, typeOf } from "./sections";

const now = new Date("2030-01-10T12:00:00Z");
const page = () => fromMarketplaceHome(demoHomeContent(now));

describe("ready-made sections", () => {
  it("adds a repeatable section with its design after the picked block", () => {
    const start = page();
    const { content, id } = addPreset(start, "percent-sand", "shortcuts", now);
    expect(id).not.toBeNull();
    expect(styleOf(content, id!)).toEqual({ background: "sand", radius: 20, shadow: "sm" });
    expect(typeOf(sectionOf(content, id!)!)).toBe("percent_banner");
    const order = blockList(content);
    expect(order[order.indexOf("shortcuts") + 1]).toBe(id);
    expect(pageContentSchema.safeParse(content).success).toBe(true);
  });

  it("offers a preset only while its section type can still be added", () => {
    const start = page();
    expect(availablePresets(start, now).map((p) => p.id)).not.toContain("flash-terra");
    const without = { ...start, sections: start.sections.filter((s) => typeOf(s) !== "flash_window") };
    expect(availablePresets(without, now).map((p) => p.id)).toContain("flash-terra");
    expect(addPreset(start, "flash-terra", null, now).content).toBe(start);
    expect(PRESETS.length).toBeGreaterThan(0);
  });
});

describe("page layouts", () => {
  it.each(TEMPLATES.map((t) => t.id))("%s keeps every block and every text, and stays valid", (id) => {
    const start = page();
    const next = applyTemplate(start, id);
    expect([...orderOf(next)].sort()).toEqual([...orderOf(start)].sort());
    expect(next.sections.map((s) => s.data)).toEqual(start.sections.map((s) => s.data));
    expect(pageContentSchema.safeParse(next).success).toBe(true);
  });

  it("puts the catalog first and hides what the minimal layout drops", () => {
    const start = page();
    const catalog = applyTemplate(start, "catalog-first");
    const order = orderOf(catalog);
    expect(order.indexOf("catalog-new")).toBeLessThan(order.findIndex((id) => sectionOf(catalog, id) && typeOf(sectionOf(catalog, id)!) === "percent_banner"));
    const minimal = applyTemplate(start, "minimal");
    for (const section of minimal.sections.filter((s) => ["percent_banner", "collection_banner", "newsletter"].includes(typeOf(s)))) expect(isHidden(minimal, section.id)).toBe(true);
    expect(minimal.sections.filter((s) => typeOf(s) === "campaign_hero").every((s) => !s.hidden)).toBe(true);
  });

  it("styles the banners of the bold layout and leaves the others as they were", () => {
    const start = page();
    const bold = applyTemplate(start, "bold");
    const hero = bold.sections.find((s) => typeOf(s) === "campaign_hero")!;
    expect(styleOf(bold, hero.id)).toMatchObject({ background: "navy", color: "cream" });
    const shortcuts = bold.sections.find((s) => typeOf(s) === "shortcuts")!;
    expect(styleOf(bold, shortcuts.id)).toEqual(styleOf(start, shortcuts.id));
  });

  it("ignores an unknown layout", () => {
    const start = page();
    expect(applyTemplate(start, "nope")).toBe(start);
  });
});
