import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  storage: vi.fn(), publicEnv: vi.fn(), put: vi.fn(), remove: vi.fn(),
}));
vi.mock("@/lib/env/storage", () => ({ readStorageEnv: mocks.storage }));
vi.mock("@/lib/env", () => ({ readPublicEnv: mocks.publicEnv }));
vi.mock("@/server/storage/site-bucket", () => ({ putSiteObject: mocks.put, deleteSiteObject: mocks.remove }));
import { uploadSiteMedia } from "./upload";

const ID = "0f3c9a52-1b7e-4d1a-9c3e-5a6b7c8d9e0f";
const KEY = `site/shared/${ID}/original.png`;
const ON = { SITE_MEDIA_UPLOAD_ENABLED: true, R2_SITE_BUCKET: "site", R2_STORAGE_ENABLED: true, R2_PRODUCTION_WRITES_APPROVED: false };

function client(overrides: Record<string, { data?: unknown; error?: { code?: string; message?: string } | null }> = {}) {
  const rpc = vi.fn(async (name: string) => overrides[name] ?? (name === "admin_site_media_prepare" ? { data: { id: ID, storage_key: KEY }, error: null } : { data: true, error: null }));
  return { rpc } as unknown as Parameters<typeof uploadSiteMedia>[0] & { rpc: typeof rpc };
}
const png = async () => new Uint8Array(await sharp({ create: { width: 64, height: 48, channels: 3, background: { r: 51, g: 102, b: 153 } } }).png().toBuffer());
const fileOf = (bytes: BlobPart, type: string, name = "a.png") => new File([bytes], name, { type });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.storage.mockReturnValue(ON);
  mocks.publicEnv.mockReturnValue({ NEXT_PUBLIC_APP_ENV: "staging" });
  mocks.put.mockResolvedValue(undefined);
  mocks.remove.mockResolvedValue(undefined);
});

describe("uploadSiteMedia", () => {
  it("stores a real picture: reserves first, writes the re-encoded bytes once, then confirms", async () => {
    const supabase = client();
    const result = await uploadSiteMedia(supabase, fileOf(await png(), "image/png"), " Hero ");
    expect(result).toMatchObject({ ok: true, item: { id: ID, src: `/site-media/${ID}.png`, contentType: "image/png", label: "Hero", inUse: false } });
    const order = supabase.rpc.mock.calls.map((call) => call[0]);
    expect(order).toEqual(["admin_site_media_prepare", "admin_site_media_finalize"]);
    expect(supabase.rpc).toHaveBeenCalledWith("admin_site_media_prepare", { p_content_type: "image/png", p_label: "Hero" });
    expect(mocks.put).toHaveBeenCalledTimes(1);
    const [key, bytes, type] = mocks.put.mock.calls[0]!;
    expect([key, type]).toEqual([KEY, "image/png"]);
    expect((await sharp(bytes).metadata()).format).toBe("png");
    const finalize = (supabase.rpc.mock.calls as unknown as [string, { p_id: string; p_size: number; p_sha256: string }][])[1]![1];
    expect(finalize).toMatchObject({ p_id: ID, p_size: bytes.byteLength });
    expect(finalize.p_sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it("is off unless the flag, the site bucket and R2 routing are on, and Production also needs its approval switch", async () => {
    for (const env of [{ ...ON, SITE_MEDIA_UPLOAD_ENABLED: false }, { ...ON, R2_SITE_BUCKET: undefined }, { ...ON, R2_STORAGE_ENABLED: false }]) {
      mocks.storage.mockReturnValue(env);
      const supabase = client();
      expect(await uploadSiteMedia(supabase, fileOf(await png(), "image/png"), "")).toEqual({ ok: false, code: "siteContent.media.errors.disabled" });
      expect(supabase.rpc).not.toHaveBeenCalled();
    }
    mocks.publicEnv.mockReturnValue({ NEXT_PUBLIC_APP_ENV: "production" });
    expect(await uploadSiteMedia(client(), fileOf(await png(), "image/png"), "")).toEqual({ ok: false, code: "siteContent.media.errors.disabled" });
    mocks.storage.mockReturnValue({ ...ON, R2_PRODUCTION_WRITES_APPROVED: true });
    expect((await uploadSiteMedia(client(), fileOf(await png(), "image/png"), "")).ok).toBe(true);
  });

  it("refuses other types, empty and oversized files before touching the database", async () => {
    const supabase = client();
    expect(await uploadSiteMedia(supabase, fileOf("<svg/>", "image/svg+xml", "a.svg"), "")).toEqual({ ok: false, code: "siteContent.media.errors.type" });
    expect(await uploadSiteMedia(supabase, fileOf("", "image/png"), "")).toEqual({ ok: false, code: "siteContent.media.errors.size" });
    expect(await uploadSiteMedia(supabase, fileOf(new Uint8Array(5 * 1024 * 1024 + 1), "image/png"), "")).toEqual({ ok: false, code: "siteContent.media.errors.size" });
    expect(supabase.rpc).not.toHaveBeenCalled();
  });

  it("never trusts the name or the declared type: a script or another format called .png is refused and gives its place back", async () => {
    const jpeg = new Uint8Array(await sharp({ create: { width: 8, height: 8, channels: 3, background: "white" } }).jpeg().toBuffer());
    for (const bytes of [new TextEncoder().encode("<script>alert(1)</script>"), jpeg, new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])]) {
      const supabase = client();
      expect(await uploadSiteMedia(supabase, fileOf(bytes, "image/png", "photo.png"), "")).toEqual({ ok: false, code: "siteContent.media.errors.invalid" });
      expect(supabase.rpc).toHaveBeenCalledWith("admin_site_media_abandon", { p_id: ID });
      expect(supabase.rpc).not.toHaveBeenCalledWith("admin_site_media_finalize", expect.anything());
    }
    expect(mocks.put).not.toHaveBeenCalled();
  });

  it("asks the database for the permission before any byte is processed or written", async () => {
    const supabase = client({ admin_site_media_prepare: { data: null, error: { code: "42501", message: "permission site_content.manage is required" } } });
    expect(await uploadSiteMedia(supabase, fileOf(await png(), "image/png"), "")).toEqual({ ok: false, code: "siteContent.errors.forbidden" });
    expect(mocks.put).not.toHaveBeenCalled();
    expect(supabase.rpc).toHaveBeenCalledTimes(1);
  });

  it("reports a full library", async () => {
    const supabase = client({ admin_site_media_prepare: { data: null, error: { code: "54000", message: "the picture library is full" } } });
    expect(await uploadSiteMedia(supabase, fileOf(await png(), "image/png"), "")).toEqual({ ok: false, code: "siteContent.media.errors.full" });
  });

  it("removes the object and gives the place back when the confirmation fails", async () => {
    const supabase = client({ admin_site_media_finalize: { data: null, error: { code: "XX000", message: "boom" } } });
    expect(await uploadSiteMedia(supabase, fileOf(await png(), "image/png"), "")).toEqual({ ok: false, code: "siteContent.media.errors.unavailable" });
    expect(mocks.remove).toHaveBeenCalledWith(KEY);
    expect(supabase.rpc).toHaveBeenCalledWith("admin_site_media_abandon", { p_id: ID });
  });

  it("gives the place back when the bucket write fails", async () => {
    mocks.put.mockRejectedValue(new Error("r2 down"));
    const supabase = client();
    expect((await uploadSiteMedia(supabase, fileOf(await png(), "image/png"), "")).ok).toBe(false);
    expect(supabase.rpc).toHaveBeenCalledWith("admin_site_media_abandon", { p_id: ID });
    expect(supabase.rpc).not.toHaveBeenCalledWith("admin_site_media_finalize", expect.anything());
  });
});
