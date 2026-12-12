import { beforeEach, describe, expect, it, vi } from "vitest";

const facets = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  notFound: () => { throw new Error("NOT_FOUND"); },
  redirect: (to: string) => { throw new Error(`REDIRECT:${to}`); },
}));
vi.mock("@/server/queries/marketplace-public", () => ({ loadPublicFacets: facets }));
vi.mock("../../page", () => ({ default: vi.fn(async ({ searchParams }: { searchParams: Promise<Record<string, string>> }) => `CATALOGUE:${JSON.stringify(await searchParams)}`) }));

import Page from "./page";

const call = (first: string, ...rest: string[]) => Page({ params: Promise.resolve({ type: first, brands: rest }), searchParams: Promise.resolve({ pmin: "10" }) });

describe("/market/<brand>/<brand> and /market/<type>/<brand>/<brand>", () => {
  beforeEach(() => facets.mockResolvedValue({ categories: [{ key: "finishes", types: [{ key: "sheeboard" }] }], brands: [{ key: "apple" }, { key: "samsung" }] }));

  it("filters by two brands", async () => {
    await expect(call("apple", "samsung")).resolves.toBe('CATALOGUE:{"pmin":"10","brand":"apple,samsung"}');
  });

  it("a leading product type is the type, the rest are brands", async () => {
    await expect(call("sheeboard", "apple", "samsung")).resolves.toBe('CATALOGUE:{"pmin":"10","type":"sheeboard","brand":"apple,samsung"}');
  });

  it("moves another order to the one alphabetical address, keeping the query, and refuses a repeated brand", async () => {
    await expect(call("samsung", "apple")).rejects.toThrow("REDIRECT:/market/apple/samsung?pmin=10");
    await expect(call("sheeboard", "samsung", "apple", "apple")).rejects.toThrow("NOT_FOUND");
  });

  it("refuses a brand no product has, such as an old product address", async () => {
    await expect(call("products", "oak-panel-8c57")).rejects.toThrow("NOT_FOUND");
    await expect(call("sheeboard", "oak-panel-8c57")).rejects.toThrow("NOT_FOUND");
  });

  it("refuses a segment that is not a brand slug", async () => {
    await expect(call("apple", "Bad Slug")).rejects.toThrow("NOT_FOUND");
    await expect(call("sheeboard", "x_y")).rejects.toThrow("NOT_FOUND");
  });
});
