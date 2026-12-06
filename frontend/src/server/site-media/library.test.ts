import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ remove: vi.fn() }));
vi.mock("@/server/storage/site-bucket", () => ({ deleteSiteObject: mocks.remove }));
import { deleteSiteMedia, listSiteMedia } from "./library";

const ID = "0f3c9a52-1b7e-4d1a-9c3e-5a6b7c8d9e0f";
const supabase = (result: { data?: unknown; error?: { code?: string; message?: string } | null }) => ({ rpc: vi.fn(async () => ({ data: null, error: null, ...result })) }) as never;
beforeEach(() => { vi.clearAllMocks(); mocks.remove.mockResolvedValue(undefined); });

describe("listSiteMedia", () => {
  it("maps rows to the path a page uses, by stored type", async () => {
    const rows = [{ id: ID, content_type: "image/jpeg", size_bytes: 10, label: null, created_at: "2030-01-01T00:00:00Z", in_use: true }];
    expect(await listSiteMedia(supabase({ data: rows }))).toEqual({ ok: true, items: [{ id: ID, src: `/site-media/${ID}.jpg`, contentType: "image/jpeg", sizeBytes: 10, label: null, createdAt: "2030-01-01T00:00:00Z", inUse: true }] });
  });
  it("answers forbidden and unavailable plainly", async () => {
    expect(await listSiteMedia(supabase({ error: { code: "42501" } }))).toEqual({ ok: false, code: "siteContent.errors.forbidden" });
    expect(await listSiteMedia(supabase({ data: [{ id: "x" }] }))).toEqual({ ok: false, code: "siteContent.errors.unavailable" });
  });
});

describe("deleteSiteMedia", () => {
  it("deletes the bytes only after the database marked the picture deleted", async () => {
    expect(await deleteSiteMedia(supabase({ data: `site/shared/${ID}/original.png` }), ID, "not needed")).toEqual({ ok: true, code: "siteContent.media.deleted" });
    expect(mocks.remove).toHaveBeenCalledWith(`site/shared/${ID}/original.png`);
  });
  it("keeps the bytes when a page uses the picture", async () => {
    expect(await deleteSiteMedia(supabase({ error: { code: "23503", message: "the picture is used by a page" } }), ID, "not needed")).toEqual({ ok: false, code: "siteContent.media.errors.inUse" });
    expect(mocks.remove).not.toHaveBeenCalled();
  });
  it("keeps the bytes when the permission is missing", async () => {
    expect(await deleteSiteMedia(supabase({ error: { code: "42501" } }), ID, "not needed")).toEqual({ ok: false, code: "siteContent.errors.forbidden" });
    expect(mocks.remove).not.toHaveBeenCalled();
  });
  it("still succeeds when only the byte removal fails", async () => {
    mocks.remove.mockRejectedValue(new Error("r2 down"));
    expect((await deleteSiteMedia(supabase({ data: `site/shared/${ID}/original.png` }), ID, "not needed")).ok).toBe(true);
  });
});
