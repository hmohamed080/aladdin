import { describe, expect, it } from "vitest";
import { demoHomeContent } from "@/features/marketplace/home/demo-content";
import { DEFAULT_MARKETPLACE_HOME } from "@/features/marketplace/home/marketplace-sections";
import { fromMarketplaceHome, toMarketplaceHome } from "./marketplace-home";
import { validatePage } from "./schema";

describe("marketplace home as an editable page", () => {
  it.each([
    ["the shipped default", DEFAULT_MARKETPLACE_HOME],
    ["the sample design", demoHomeContent(new Date("2030-01-10T12:00:00Z"))],
  ])("keeps %s unchanged through publish and load", (_name, content) => {
    const page = fromMarketplaceHome(content);
    expect(validatePage("marketplace_home", page.sections)).toEqual([]);
    expect(toMarketplaceHome(JSON.parse(JSON.stringify(page)))).toEqual(content);
  });

  it("leaves out a hidden section", () => {
    const page = fromMarketplaceHome(demoHomeContent(new Date()));
    page.sections.find((s) => s.id === "newsletter")!.hidden = true;
    expect(toMarketplaceHome(page)?.newsletter).toBeNull();
  });

  it("refuses content it cannot render", () => {
    expect(toMarketplaceHome(null)).toBeNull();
    expect(toMarketplaceHome({ schema: 1, sections: [{ id: "a", data: { type: "deals_bar", text: { ar: "أ", en: "A" }, href: "javascript:alert(1)" } }] })).toBeNull();
  });
});
