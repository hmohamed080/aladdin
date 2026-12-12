import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  notFound: () => { throw new Error("NOT_FOUND"); },
  redirect: (to: string) => { throw new Error(`REDIRECT:${to}`); },
}));
vi.mock("@/lib/env", () => ({ isMarketplacePreviewEnabled: () => true }));
vi.mock("@/server/storage/media", () => ({ privilegedStorageClient: () => ({ rpc }) }));
vi.mock("./product-view", () => ({ ProductView: vi.fn(async ({ params }: { params: Promise<{ slug: string }> }) => `PAGE:${(await params).slug}`) }));

import Page from "./page";

const call = (type: string, sp: Record<string, string> = {}) => Page({ params: Promise.resolve({ type }), searchParams: Promise.resolve(sp) });

describe("product page /market/<slug>/p", () => {
  beforeEach(() => rpc.mockReset());

  it("shows the product behind a slug", async () => {
    await expect(call("natural-oak")).resolves.toBe("PAGE:natural-oak");
  });

  it("moves a shared code to the slug address, keeping the query", async () => {
    rpc.mockResolvedValue({ data: [{ slug: "natural-oak" }], error: null });
    await expect(call("AL-7K3Q9", { gov: "cairo" })).rejects.toThrow("REDIRECT:/market/natural-oak/p?gov=cairo");
    expect(rpc).toHaveBeenCalledWith("marketplace_public_product_by_code", { p_code: "AL-7K3Q9" });
  });

  it("falls through to the product view when a code-shaped name is not a code", async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    await expect(call("al-7k3q9")).resolves.toBe("PAGE:al-7k3q9");
  });

  it("lower-cases an upper-case slug and refuses a malformed address", async () => {
    await expect(call("Natural-Oak")).rejects.toThrow("REDIRECT:/market/natural-oak/p");
    await expect(call("not a slug")).rejects.toThrow("NOT_FOUND");
  });
});
