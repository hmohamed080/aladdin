import { beforeEach, describe, expect, it, vi } from "vitest";

const loadPublicSellerLogo = vi.fn();
vi.mock("@/server/media/seller-logo", () => ({ loadPublicSellerLogo: (slug: string) => loadPublicSellerLogo(slug) }));
vi.mock("@/server/auth/client-rate-limit", () => ({ clientRateLimit: async () => ({ outcome: "allowed" }) }));

import { GET } from "./route";

const call = (slug: string) => GET(new Request(`http://x/market/sellers/${slug}/logo`), { params: Promise.resolve({ slug }) });

describe("seller logo route", () => {
  beforeEach(() => loadPublicSellerLogo.mockReset());

  it("answers 404 for a malformed slug without touching storage", async () => {
    expect((await call("Bad Slug!")).status).toBe(404);
    expect(loadPublicSellerLogo).not.toHaveBeenCalled();
  });

  it("answers 404 when the seller has no public logo", async () => {
    loadPublicSellerLogo.mockResolvedValue(null);
    expect((await call("some-shop")).status).toBe(404);
  });

  it("serves only image bytes, hardened, and keeps them in the browser for minutes", async () => {
    loadPublicSellerLogo.mockResolvedValue({ bytes: new Uint8Array([1, 2, 3]).buffer, mimeType: "image/png" });
    const res = await call("some-shop");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("content-security-policy")).toBe("sandbox");
    expect(res.headers.get("cache-control")).toBe("private, max-age=300");
  });

  it("refuses a stored type that is not an image", async () => {
    loadPublicSellerLogo.mockResolvedValue({ bytes: new ArrayBuffer(1), mimeType: "text/html" });
    expect((await call("some-shop")).status).toBe(404);
  });
});
