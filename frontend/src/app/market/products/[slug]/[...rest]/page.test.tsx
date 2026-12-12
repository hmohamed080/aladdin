import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
const redirectTo = vi.hoisted(() => vi.fn((to: string) => { throw new Error(`REDIRECT:${to}`); }));
vi.mock("next/navigation", () => ({
  notFound: () => { throw new Error("NOT_FOUND"); },
  redirect: redirectTo,
}));
vi.mock("@/lib/env", () => ({ isMarketplacePreviewEnabled: () => true }));
vi.mock("@/server/storage/media", () => ({ privilegedStorageClient: () => ({ rpc }) }));
vi.mock("../product-view", () => ({ ProductView: vi.fn(async ({ params }: { params: Promise<{ slug: string }> }) => `PAGE:${(await params).slug}`) }));

import Page from "./page";

const call = (slug: string, rest: string[], sp: Record<string, string> = {}) =>
  Page({ params: Promise.resolve({ slug, rest }), searchParams: Promise.resolve(sp) });

describe("product link by code", () => {
  beforeEach(() => rpc.mockReset());

  it("renders the product behind the code when the path is right", async () => {
    rpc.mockResolvedValue({ data: [{ slug: "oak-wallpaper", path: ["wallpaper"] }], error: null });
    await expect(call("wallpaper", ["AL-7K3Q9"])).resolves.toBe("PAGE:oak-wallpaper");
    expect(rpc).toHaveBeenCalledWith("marketplace_public_product_by_code", { p_code: "AL-7K3Q9" });
  });

  it("corrects a wrong type or a lower-case code with a redirect, keeping the query", async () => {
    rpc.mockResolvedValue({ data: [{ slug: "oak-wallpaper", path: ["wallpaper"] }], error: null });
    await expect(call("tiles", ["al-7k3q9"], { gov: "cairo" })).rejects.toThrow("REDIRECT:/market/products/wallpaper/AL-7K3Q9?gov=cairo");
  });

  it("is a 404 for a malformed code without asking the database, and for a code that resolves to nothing", async () => {
    await expect(call("wallpaper", ["nope"])).rejects.toThrow("NOT_FOUND");
    expect(rpc).not.toHaveBeenCalled();
    rpc.mockResolvedValue({ data: [], error: null });
    await expect(call("wallpaper", ["AL-7K3Q9"])).rejects.toThrow("NOT_FOUND");
  });
});
