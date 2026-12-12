import { describe, expect, it } from "vitest";
import { PRODUCT_CODE_RE, catalogPath, productLinkPath, productLinkUrl, productPagePath } from "./product-link";

describe("product link", () => {
  it("is /market/<code>/p", () => {
    expect(productLinkPath("AL-7K3Q9")).toBe("/market/AL-7K3Q9/p");
    expect(productLinkUrl("https://example.test/", "AL-4M8XD")).toBe("https://example.test/market/AL-4M8XD/p");
  });

  it("gives a product its own page at /market/<type>/<slug>/p", () => {
    expect(productPagePath("oak-panel", "wall_panel")).toBe("/market/wall_panel/oak-panel/p");
    expect(productPagePath("oak-panel")).toBe("/market/oak-panel/p");
  });

  it("puts the type and the brands in the path, brands in alphabetical order, and keeps the other filters in the query", () => {
    expect(catalogPath("type=sheeboard&brand=samsung,apple&pmin=10&category=x")).toBe("/market/sheeboard/apple/samsung?pmin=10");
    expect(catalogPath("brand=apple")).toBe("/market/apple");
    expect(catalogPath("type=sheeboard")).toBe("/market/sheeboard");
    expect(catalogPath("")).toBe("/market");
    expect(catalogPath("brand=Bad Slug,x_y")).toBe("/market");
  });

  it("recognises only well-formed codes (no 0 O 1 I)", () => {
    expect(PRODUCT_CODE_RE.test("AL-7K3Q9")).toBe(true);
    expect(PRODUCT_CODE_RE.test("al-7k3q9")).toBe(true);
    expect(PRODUCT_CODE_RE.test("AL-7K3Q0")).toBe(false);
    expect(PRODUCT_CODE_RE.test("AL-7KI3Q")).toBe(false);
    expect(PRODUCT_CODE_RE.test("AL-7K3Q")).toBe(false);
  });
});
