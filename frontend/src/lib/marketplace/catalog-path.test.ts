import { describe, expect, it } from "vitest";
import { catalogPath } from "./product-link";

describe("catalogPath", () => {
  it("puts the product type in the path", () => {
    expect(catalogPath("type=wallpaper")).toBe("/market/wallpaper");
    expect(catalogPath("category=walls&type=wallpaper&sort=price_asc")).toBe("/market/wallpaper?sort=price_asc");
    expect(catalogPath("type=wallpaper", "#catalog")).toBe("/market/wallpaper#catalog");
  });
  it("has no category pages", () => {
    expect(catalogPath("category=finishing_accessories")).toBe("/market");
    expect(catalogPath("category=walls&q=oak")).toBe("/market?q=oak");
  });
  it("keeps everything else on /market", () => {
    expect(catalogPath()).toBe("/market");
    expect(catalogPath("type=../admin")).toBe("/market");
  });
});
