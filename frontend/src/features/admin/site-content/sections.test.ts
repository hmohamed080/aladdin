import { describe, expect, it } from "vitest";
import { demoHomeContent } from "@/features/marketplace/home/demo-content";
import { fromMarketplaceHome, toMarketplaceHome } from "@/lib/site-content/marketplace-home";
import { readPageFile, toPageFile } from "@/lib/site-content/page-file";
import { validatePage } from "@/lib/site-content/schema";
import { cleanContent, editableFields, missingSections, newListItem } from "./sections";

const design = demoHomeContent(new Date("2030-01-10T12:00:00Z"));
const page = () => fromMarketplaceHome({ ...design, newsletter: null });

describe("editing the Marketplace home", () => {
  it("offers a schedule on a time-limited section and drops it again when left empty", () => {
    const content = page();
    const hero = content.sections.find((s) => s.id === "campaign-hero")!;
    const fields = Object.fromEntries(editableFields(hero));
    expect([fields.startsAt, fields.endsAt]).toEqual(["", ""]);
    hero.data = { ...(hero.data as object), startsAt: "", endsAt: "" };
    expect(toMarketplaceHome(cleanContent(content))).toEqual({ ...design, newsletter: null });
  });

  it("offers the missing sections hidden, so adding one changes nothing a visitor sees", () => {
    const content = page();
    const added = missingSections(content, new Date());
    expect(added.length).toBeGreaterThan(0);
    const all = { schema: 1 as const, sections: [...content.sections, ...added] };
    expect(validatePage("marketplace_home", all.sections)).toEqual([]);
    expect(toMarketplaceHome(all)).toEqual({ ...design, newsletter: null });
  });

  it("can refill an emptied list once the new item is filled in", () => {
    const content = page();
    const filled = { ar: "نص", en: "Text" };
    const put = (id: string, key: string, item: unknown) => {
      const section = content.sections.find((s) => s.id === id)!;
      section.data = { ...(section.data as object), [key]: [item] };
    };
    put("shortcuts", "items", { ...(newListItem("items") as object), label: filled });
    put("campaign-hero", "offers", { ...(newListItem("offers") as object), title: filled, body: filled });
    put("percent-banner", "images", "/assets/photo.webp");
    expect(validatePage("marketplace_home", content.sections)).toEqual([]);
  });

  it("accepts only image paths the site can serve", () => {
    for (const src of ["https://example.com/a.webp", "/elsewhere/a.webp", "/assets/../a.webp", "/assets/a.webp?x=1", ""]) {
      const content = page();
      const section = content.sections.find((s) => s.id === "percent-banner")!;
      section.data = { ...(section.data as object), images: [src] };
      expect(validatePage("marketplace_home", content.sections), src).not.toEqual([]);
    }
  });

  it("moves a design through a file, only for the same page", () => {
    const content = page();
    expect(readPageFile("marketplace_home", toPageFile("marketplace_home", content))).toEqual(JSON.parse(JSON.stringify(content)));
    expect(readPageFile("landing", toPageFile("marketplace_home", content))).toBeNull();
    expect(readPageFile("marketplace_home", "not json")).toBeNull();
  });
});
