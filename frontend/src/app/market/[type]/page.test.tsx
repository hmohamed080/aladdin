import { beforeEach, describe, expect, it, vi } from "vitest";

const facets = vi.hoisted(() => vi.fn());
const seller = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  notFound: () => { throw new Error("NOT_FOUND"); },
  redirect: (to: string) => { throw new Error(`REDIRECT:${to}`); },
}));
vi.mock("@/server/queries/marketplace-public", () => ({ loadPublicFacets: facets, loadPublicSeller: seller }));
vi.mock("@/features/marketplace/live/seller-page", () => ({ renderSellerStorefront: vi.fn(async ({ params }: { params: Promise<{ slug: string }> }) => `SELLER:${(await params).slug}`) }));
vi.mock("../page", () => ({ default: vi.fn(async ({ searchParams }: { searchParams: Promise<Record<string, string>> }) => `CATALOGUE:${JSON.stringify(await searchParams)}`) }));

import Page from "./page";

const call = (type: string) => Page({ params: Promise.resolve({ type }), searchParams: Promise.resolve({}) });

describe("/market/<name>", () => {
  beforeEach(() => {
    facets.mockResolvedValue({ categories: [{ key: "finishes", types: [{ key: "sheeboard" }, { key: "wall_panel" }] }], brands: [{ key: "mark", name: "Mark", count: 1 }] });
    seller.mockResolvedValue(null);
  });

  it("a product type is the catalogue of that type", async () => {
    await expect(call("sheeboard")).resolves.toBe('CATALOGUE:{"type":"sheeboard"}');
  });

  it("a category has no page of its own", async () => {
    await expect(call("finishes")).rejects.toThrow("REDIRECT:/market");
  });

  it("a seller is its storefront, and wins over a brand with the same name", async () => {
    seller.mockResolvedValue({ slug: "mark" });
    await expect(call("mark")).resolves.toBe("SELLER:mark");
  });

  it("a brand is the catalogue of that brand", async () => {
    await expect(call("mark")).resolves.toBe('CATALOGUE:{"brand":"mark"}');
  });

  it("anything else is a 404, and so are the retired folders", async () => {
    await expect(call("nothing-here")).rejects.toThrow("NOT_FOUND");
    await expect(call("sellers")).rejects.toThrow("NOT_FOUND");
    await expect(call("products")).rejects.toThrow("NOT_FOUND");
    await expect(call("unknown_type")).rejects.toThrow("NOT_FOUND");
  });

  it("leaves a closed Marketplace to the storefront's own state", async () => {
    facets.mockResolvedValue({ categories: [], brands: [] });
    await expect(call("nothing-here")).resolves.toBe("SELLER:nothing-here");
  });
});
