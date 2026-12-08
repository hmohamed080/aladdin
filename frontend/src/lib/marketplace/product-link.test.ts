import { describe, expect, it } from "vitest";
import { PRODUCT_CODE_RE, productLinkPath, productLinkUrl } from "./product-link";

describe("product link", () => {
  it("ends with the code, after the type", () => {
    expect(productLinkPath(["wallpaper"], "AL-7K3Q9")).toBe("/market/products/wallpaper/AL-7K3Q9");
    expect(productLinkUrl("https://example.test/", ["tiles"], "AL-4M8XD")).toBe("https://example.test/market/products/tiles/AL-4M8XD");
  });

  it("keeps deeper paths in front of the code", () => {
    expect(productLinkPath(["floors", "tiles"], "AL-4M8XD")).toBe("/market/products/floors/tiles/AL-4M8XD");
  });

  it("recognises only well-formed codes (no 0 O 1 I)", () => {
    expect(PRODUCT_CODE_RE.test("AL-7K3Q9")).toBe(true);
    expect(PRODUCT_CODE_RE.test("al-7k3q9")).toBe(true);
    expect(PRODUCT_CODE_RE.test("AL-7K3Q0")).toBe(false);
    expect(PRODUCT_CODE_RE.test("AL-7KI3Q")).toBe(false);
    expect(PRODUCT_CODE_RE.test("AL-7K3Q")).toBe(false);
  });
});
