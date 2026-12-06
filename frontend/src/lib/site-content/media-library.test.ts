import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isRenderableImage } from "./image-directories";
import { MEDIA_LIBRARY } from "./media-library";
import { SITE_PAGES } from "./pages";

describe("media library", () => {
  it("matches the pictures in public/ (run scripts/generate-media-library.mjs after changing them)", () => {
    expect(() => execFileSync(process.execPath, [join(process.cwd(), "scripts", "generate-media-library.mjs"), "--check"], { stdio: "pipe" })).not.toThrow();
  });

  it("only lists pictures next/image may serve, once each", () => {
    expect(MEDIA_LIBRARY.length).toBeGreaterThan(0);
    expect(MEDIA_LIBRARY.filter((src) => !isRenderableImage(src))).toEqual([]);
    expect(new Set(MEDIA_LIBRARY).size).toBe(MEDIA_LIBRARY.length);
  });
});

describe("page list", () => {
  it("has exactly the pages the database seeds", () => {
    const sql = readFileSync(join(process.cwd(), "..", "supabase", "migrations", "20261206090001_site_content.sql"), "utf8");
    const seeded = [...sql.matchAll(/^\s+\('((?:marketplace_home|landing|audience:[a-z-]+))', '/gm)].map((m) => m[1]);
    expect(SITE_PAGES.map((page) => page.key).sort()).toEqual([...seeded].sort());
  });
});
