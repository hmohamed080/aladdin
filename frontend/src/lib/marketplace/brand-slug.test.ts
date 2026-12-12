import { describe, expect, it } from "vitest";
import { brandSlug, canonicalBrands } from "./brand-slug";

describe("brand slug", () => {
  it("makes one address out of every spelling", () => {
    expect(brandSlug("Mark")).toBe("mark");
    expect(brandSlug("  MARK ")).toBe("mark");
    expect(brandSlug("Al-Ahram  Tiles!")).toBe("al-ahram-tiles");
    expect(brandSlug("--x--")).toBe("x");
  });

  it("gives an Arabic-only or empty brand no slug", () => {
    expect(brandSlug("الشركة")).toBeNull();
    expect(brandSlug("")).toBeNull();
    expect(brandSlug(null)).toBeNull();
  });

  it("orders, de-duplicates and drops malformed brands", () => {
    expect(canonicalBrands(["samsung", "apple", "apple", "Bad Slug", "x_y"])).toEqual(["apple", "samsung"]);
  });
});
