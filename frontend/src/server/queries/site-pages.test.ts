import { beforeEach, describe, expect, it, vi } from "vitest";
import { AUDIENCE_PAGES } from "@/features/landing/brand/landing-sections";
import { fromAudience, fromLanding } from "@/lib/site-content/landing-content";

vi.mock("server-only", () => ({}));
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/server", () => ({ getServerSupabase: async () => ({ rpc }) }));

import { loadAudienceSite, loadLandingSite } from "./site-pages";

const edited = () => {
  const page = fromAudience("companies");
  (page.sections[0]!.data as { title: string }).title = "عنوان معدّل";
  return page;
};

beforeEach(() => rpc.mockReset());

describe("loadAudienceSite", () => {
  it("returns the published page, validated", async () => {
    rpc.mockResolvedValue({ data: { content: edited() }, error: null });
    expect((await loadAudienceSite("companies"))?.title).toBe("عنوان معدّل");
    expect(rpc).toHaveBeenCalledWith("site_published_page", { p_key: "audience:companies" });
  });

  it("returns the draft only when asked for and the database lets the reader see it", async () => {
    rpc.mockImplementation(async (name: string) => (name === "admin_site_page" ? { data: { draft: edited() }, error: null } : { data: null, error: null }));
    expect((await loadAudienceSite("companies", true))?.title).toBe("عنوان معدّل");
    rpc.mockImplementation(async (name: string) => (name === "admin_site_page" ? { data: null, error: { code: "42501" } } : { data: { content: fromAudience("companies") }, error: null }));
    expect((await loadAudienceSite("companies", true))?.title).toBe(AUDIENCE_PAGES.companies.title);
  });

  it("falls back to nothing when nothing is published or the read fails", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    expect(await loadAudienceSite("companies")).toBeNull();
    rpc.mockResolvedValue({ data: null, error: { code: "XX000" } });
    expect(await loadAudienceSite("companies")).toBeNull();
  });
});

describe("loadLandingSite", () => {
  it("returns the hero and cards of the published landing, and nothing for an invalid one", async () => {
    rpc.mockResolvedValue({ data: { content: fromLanding() }, error: null });
    const site = await loadLandingSite();
    expect(site.hero?.panels).toHaveLength(5);
    expect(site.cards).toHaveLength(5);
    rpc.mockResolvedValue({ data: { content: { schema: 1, sections: [{ id: "hero", data: { type: "hero_accordion" } }] } }, error: null });
    expect(await loadLandingSite()).toEqual({ hero: null, cards: null });
  });
});
