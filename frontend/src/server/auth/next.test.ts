import { describe, expect, it } from "vitest";
import { isMarketplaceReturn, postAuthDestination, sanitizeNext } from "./next";

const ORDER = "/market/orders/1cbc7227-7c69-4a56-a4ab-9da5d005d837";

describe("Marketplace return after sign-in", () => {
  it("keeps the cart, the checkout and the buyer's orders as the post-sign-in destination", () => {
    for (const path of ["/market/cart", "/market/checkout", "/market/checkout?method=delivery&gov=cairo", "/market/orders", ORDER]) {
      expect(isMarketplaceReturn(path)).toBe(true);
      expect(sanitizeNext(path)).toBe(path);
      expect(postAuthDestination(path, "/home")).toBe(path);
      expect(postAuthDestination(path, "/showroom/home")).toBe(path);
    }
  });

  it("does not open any other Marketplace or look-alike path", () => {
    for (const path of ["/market/cart/x", "/market/cart?next=//evil.example", "/market/cartx", "/market/checkoutx", "/market/orders/not-a-uuid",
      "/market/orders/../admin", "/market/checkout?next=//evil.example", "//market/checkout", "https://x.test/market/checkout"]) {
      expect(isMarketplaceReturn(path)).toBe(false);
      expect(sanitizeNext(path)).toBe("/b2b");
    }
  });

  it("returns to whichever browsing page the buyer was on, with its filters", () => {
    for (const path of ["/market", "/market?q=%D9%88%D8%B1%D9%82&page=2", "/market/wishlist", "/market/corner_trim?sort=price_asc", "/market/wood_alternative/natural-oak-1", "/market/sellers/acme"]) {
      expect(sanitizeNext(path)).toBe(path);
      expect(postAuthDestination(path, "/home")).toBe(path);
    }
    expect(sanitizeNext("/market?next=//evil.example")).toBe("/b2b");
    expect(postAuthDestination("/market/corner_trim", "/onboarding/business")).toBe("/onboarding/business");
  });

  it("keeps the buyer's returns pages", () => {
    for (const path of ["/market/returns", "/market/returns/new?order=1cbc7227-7c69-4a56-a4ab-9da5d005d837", "/market/returns/1cbc7227-7c69-4a56-a4ab-9da5d005d837"]) {
      expect(sanitizeNext(path)).toBe(path);
      expect(postAuthDestination(path, "/home")).toBe(path);
    }
    expect(sanitizeNext("/market/returns/not-a-uuid")).toBe("/b2b");
    expect(sanitizeNext("/market/returnsx")).toBe("/b2b");
  });

  it("returns to an account page whatever the landing surface", () => {
    for (const path of ["/settings/profile", "/settings/addresses", "/business/applications", "/business/new"]) {
      expect(sanitizeNext(path)).toBe(path);
      for (const landing of ["/home", "/b2b", "/admin"]) expect(postAuthDestination(path, landing)).toBe(path);
      expect(postAuthDestination(path, "/onboarding/business")).toBe("/onboarding/business");
    }
    expect(sanitizeNext("/business-verification/file/x")).toBe("/b2b");
  });

  it("returns a business caller to the Showroom page they opened, and nobody else", () => {
    for (const path of ["/showroom", "/showroom/home", "/showroom/marketplace/orders"]) {
      expect(sanitizeNext(path)).toBe(path);
      expect(postAuthDestination(path, "/b2b")).toBe(path);
      expect(postAuthDestination(path, "/home")).toBe("/home");
      expect(postAuthDestination(path, "/admin")).toBe("/admin");
    }
    expect(sanitizeNext("/showroomx")).toBe("/b2b");
  });

  it("leaves the workspace rule unchanged: a deep link survives only inside the caller's landing surface", () => {
    expect(postAuthDestination("/home/jobs", "/home")).toBe("/home/jobs");
    expect(postAuthDestination("/b2b/leads", "/home")).toBe("/home");
    expect(postAuthDestination("/b2b", "/b2b")).toBe("/b2b");
  });
});
