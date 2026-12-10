import { describe, expect, it } from "vitest";
import { CANONICAL_CATEGORY_CODES } from "@/features/commerce/constants";
import { resolveCatalogView } from "@/lib/ui/catalog-view";
import { parseShowroomCatalogParams } from "./catalog-params";

const SUPPLIER = "9c000000-cccc-4ccc-8ccc-000000000001";

describe("showroom catalog URL parsing", () => {
  it("defaults to an unfiltered first page", () => {
    expect(parseShowroomCatalogParams({})).toEqual({ q: undefined, category: undefined, supplier: undefined });
  });

  it("keeps a trimmed search term and a canonical category", () => {
    expect(parseShowroomCatalogParams({ q: "  marble ", category: "marble_alternative" })).toMatchObject({ q: "marble", category: "marble_alternative" });
  });

  it.each(CANONICAL_CATEGORY_CODES)("accepts the canonical category %s", (category) => {
    expect(parseShowroomCatalogParams({ category }).category).toBe(category);
  });

  it("drops anything that is not a category key — Arabic labels and upper-case text are not identifiers", () => {
    expect(parseShowroomCatalogParams({ category: "ورق حائط" }).category).toBeUndefined();
    expect(parseShowroomCatalogParams({ category: "walls" }).category).toBe("walls");
    expect(parseShowroomCatalogParams({ category: "WALLPAPER" }).category).toBeUndefined();
  });

  it("accepts only a well-formed supplier id", () => {
    expect(parseShowroomCatalogParams({ supplier: SUPPLIER }).supplier).toBe(SUPPLIER);
    expect(parseShowroomCatalogParams({ supplier: "x'--" }).supplier).toBeUndefined();
    expect(parseShowroomCatalogParams({ supplier: "not-a-uuid" }).supplier).toBeUndefined();
  });

  it("takes the first value of a repeated parameter", () => {
    expect(parseShowroomCatalogParams({ q: ["a", "b"], category: ["paints", "curtains"] })).toMatchObject({ q: "a", category: "paints" });
  });

  it("bounds an over-long search term", () => {
    expect(parseShowroomCatalogParams({ q: "x".repeat(500) }).q).toHaveLength(100);
  });

  it("has no page-size parameter — batching is a server read, not a URL knob", () => {
    expect(parseShowroomCatalogParams({ limit: "500" } as never)).not.toHaveProperty("limit");
  });
});


describe("catalog display preference", () => {
  it("defaults to grid and only honours the two known values", () => {
    expect(resolveCatalogView(undefined)).toBe("grid");
    expect(resolveCatalogView("grid")).toBe("grid");
    expect(resolveCatalogView("list")).toBe("list");
    expect(resolveCatalogView("table")).toBe("grid");
    expect(resolveCatalogView("")).toBe("grid");
  });

  it("normalizes the search text: trimmed, repeated spaces collapsed, letter case kept for the database to match", () => {
    expect(parseShowroomCatalogParams({ q: "  Interior   Wall  Paint " }).q).toBe("Interior Wall Paint");
    expect(parseShowroomCatalogParams({ q: "fx-SARA-58" }).q).toBe("fx-SARA-58");
    expect(parseShowroomCatalogParams({ q: "   " }).q).toBeUndefined();
  });
});
