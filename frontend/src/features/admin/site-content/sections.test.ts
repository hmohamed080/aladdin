import { describe, expect, it } from "vitest";
import { demoHomeContent } from "@/features/marketplace/home/demo-content";
import { fromMarketplaceHome, toMarketplaceHome } from "@/lib/site-content/marketplace-home";
import { readPageFile, toPageFile } from "@/lib/site-content/page-file";
import { validatePage } from "@/lib/site-content/schema";
import { historyOf, record, redo, undo } from "./history";
import { addableTypes, addBlock, blockList, cleanContent, duplicateBlock, editableFields, moveBlock, newListItem, removeBlock, resetStyle, sameContent, setHidden, setStyle, stepBlock } from "./sections";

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

  it("adds a missing section after the picked one, and never a second newsletter", () => {
    const content = page();
    expect(addableTypes(content, new Date())).toContain("newsletter");
    const added = addBlock(content, "newsletter", "shortcuts", new Date());
    const list = blockList(added.content);
    expect(list[list.indexOf("shortcuts") + 1]).toBe(added.id);
    expect(addableTypes(added.content, new Date())).not.toContain("newsletter");
    expect(validatePage("marketplace_home", added.content.sections)).toEqual([]);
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

describe("the page builder", () => {
  const blockIds = (content: ReturnType<typeof page>) => toMarketplaceHome(content)!.blocks?.map((b) => b.id);

  it("keeps the built-in design while nothing was arranged or styled", () => {
    expect(toMarketplaceHome(page())!.blocks).toBeUndefined();
    expect(blockList(page())[0]).toBe("deals-bar");
  });

  it("draws every block in the builder under the id the section list uses", () => {
    const drawn = toMarketplaceHome(page(), { builder: true })!;
    expect([drawn.dealsBarId, ...drawn.blocks!.map((b) => b.id)]).toEqual(blockList(page()).filter((id) => id !== "newsletter"));
  });

  it("reorders sections and catalog blocks, and keeps the deals bar in the header", () => {
    const moved = moveBlock(page(), "catalog-showrooms", "campaign-hero");
    expect(blockIds(moved)![0]).toBe("catalog-showrooms");
    expect(blockIds(stepBlock(moved, "catalog-showrooms", 1))![1]).toBe("catalog-showrooms");
    expect(moveBlock(page(), "deals-bar", "campaign-hero")).toEqual(page());
    expect(stepBlock(page(), "campaign-hero", -1)).toEqual(page());
  });

  it("copies a banner under it with its own id, and deletes sections but not catalog blocks", () => {
    const copy = duplicateBlock(page(), "campaign-hero");
    expect(copy.id).toBe("campaign-hero-2");
    expect(blockIds(copy.content)!.slice(0, 2)).toEqual(["campaign-hero", "campaign-hero-2"]);
    expect(validatePage("marketplace_home", copy.content.sections)).toEqual([]);
    expect(blockList(removeBlock(copy.content, copy.id))).toEqual(blockList(page()));
    expect(removeBlock(page(), "catalog-new")).toEqual(page());
    expect(duplicateBlock(page(), "deals-bar").content).toEqual(page());
  });

  it("hides and styles any block, and leaves no trace once reset", () => {
    const styled = setStyle(setStyle(page(), "campaign-hero", "background", "sand"), "catalog-new", "paddingY", 24);
    const blocks = toMarketplaceHome(styled)!.blocks!;
    expect(blocks.find((b) => b.id === "campaign-hero")!.style).toEqual({ background: "sand" });
    expect(blocks.find((b) => b.id === "catalog-new")!.style).toEqual({ paddingY: 24 });
    expect(blockIds(setHidden(styled, "catalog-new", true))).not.toContain("catalog-new");
    expect(toMarketplaceHome(cleanContent(resetStyle(resetStyle(styled, "campaign-hero"), "catalog-new")))!.blocks).toBeUndefined();
    expect(toPageFile("marketplace_home", styled)).toContain("paddingY");
    expect(readPageFile("marketplace_home", toPageFile("marketplace_home", styled))).toEqual(cleanContent(styled));
  });

  it("refuses a design value outside the design system", () => {
    expect(readPageFile("marketplace_home", toPageFile("marketplace_home", setStyle(page(), "campaign-hero", "radius", 13 as 12)))).toBeNull();
  });

  it("compares drafts without minding the order the database returns keys in", () => {
    const content = page();
    const shuffled = { sections: content.sections.map((s) => ({ data: s.data, id: s.id })), schema: 1 as const };
    expect(sameContent(content, shuffled)).toBe(true);
    expect(sameContent(content, setHidden(content, "shortcuts", true))).toBe(false);
  });

  it("undoes and redoes, counting quick typing in one field as one step", () => {
    let h = record(historyOf("a"), "ab", "title", 1000);
    h = record(h, "abc", "title", 1200);
    h = record(h, "abcd", "other", 1300);
    expect(undo(h).present).toBe("abc");
    expect(undo(undo(h)).present).toBe("a");
    expect(redo(undo(h)).present).toBe("abcd");
    expect(record(undo(h), "x", null, 5000).future).toEqual([]);
  });
});
