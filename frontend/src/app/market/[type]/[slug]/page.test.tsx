import { beforeEach, describe, expect, it, vi } from "vitest";

const load = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  notFound: () => { throw new Error("NOT_FOUND"); },
  redirect: (to: string) => { throw new Error(`REDIRECT:${to}`); },
}));
vi.mock("@/lib/env", () => ({ isMarketplacePreviewEnabled: () => true }));
vi.mock("@/server/queries/marketplace-public", () => ({ loadPublicProduct: load }));
vi.mock("../../products/[slug]/product-view", () => ({ ProductView: vi.fn(async ({ params }: { params: Promise<{ slug: string }> }) => `PAGE:${(await params).slug}`) }));

import OldPage from "../../products/[slug]/page";
import Page from "./page";

const call = (type: string, slug: string, sp: Record<string, string> = {}) =>
  Page({ params: Promise.resolve({ type, slug }), searchParams: Promise.resolve(sp) });

describe("product address by type", () => {
  beforeEach(() => load.mockReset());

  it("shows the product under its own type", async () => {
    load.mockResolvedValue({ product_type_key: "wood_alternative" });
    await expect(call("wood_alternative", "natural-oak")).resolves.toBe("PAGE:natural-oak");
  });

  it("corrects a wrong type, keeping the query", async () => {
    load.mockResolvedValue({ product_type_key: "wood_alternative" });
    await expect(call("wallpaper", "natural-oak", { gov: "cairo" })).rejects.toThrow("REDIRECT:/market/wood_alternative/natural-oak?gov=cairo");
  });

  it("moves the old address to the new one", async () => {
    load.mockResolvedValue({ product_type_key: "wood_alternative" });
    await expect(OldPage({ params: Promise.resolve({ slug: "natural-oak" }), searchParams: Promise.resolve({}) })).rejects.toThrow("REDIRECT:/market/wood_alternative/natural-oak");
  });

  it("leaves an unknown product to the product view, and refuses a malformed address", async () => {
    load.mockResolvedValue(null);
    await expect(call("wallpaper", "nothing")).resolves.toBe("PAGE:nothing");
    await expect(call("Not A Type", "natural-oak")).rejects.toThrow("NOT_FOUND");
  });
});
