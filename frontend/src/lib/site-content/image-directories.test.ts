import { describe, expect, it } from "vitest";
import { isRenderableImage, isSiteMediaSrc, siteMediaPath } from "./image-directories";

const ID = "0f3c9a52-1b7e-4d1a-9c3e-5a6b7c8d9e0f";

describe("uploaded pictures as image sources", () => {
  it("accepts the delivery path of an uploaded picture in its three stored types", () => {
    for (const extension of ["png", "jpg", "webp"] as const) expect(isRenderableImage(siteMediaPath(ID, extension))).toBe(true);
  });
  it("refuses anything else under /site-media/", () => {
    for (const src of [`/site-media/${ID}.gif`, `/site-media/${ID}.svg`, `/site-media/${ID}`, "/site-media/x.png", `/site-media/${ID.toUpperCase()}.png`,
      `/site-media/${ID}.png?x=1`, `/site-media/../brand/a.png`, `/site-media/${ID}/a.png`, `/site-media/site/shared/${ID}/original.png`]) {
      expect(isRenderableImage(src), src).toBe(false);
    }
  });
  it("still accepts the bundled folders and refuses remote URLs", () => {
    expect(isRenderableImage("/brand/aladdin-logo.png")).toBe(true);
    expect(isRenderableImage("https://example.com/a.png")).toBe(false);
    expect(isRenderableImage("//example.com/a.png")).toBe(false);
  });

  it("marks only uploaded pictures as not optimizable", () => {
    expect(isSiteMediaSrc(siteMediaPath(ID, "png"))).toBe(true);
    expect(isSiteMediaSrc("/brand/aladdin-logo.png")).toBe(false);
  });
  it("keeps /site-media out of the next/image allowlist (a revocable picture never enters the optimizer cache)", async () => {
    const { default: config } = await import("../../../next.config");
    const patterns = (config.images?.localPatterns ?? []).map((p) => p.pathname);
    expect(patterns.length).toBeGreaterThan(0);
    expect(patterns.some((p) => p?.startsWith("/site-media"))).toBe(false);
  });
});
