import { beforeEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), read: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ rpc: mocks.rpc }) }));
vi.mock("@/lib/env", () => ({ readPublicEnv: () => ({ NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon" }) }));
vi.mock("@/server/storage/site-bucket", () => ({ readSiteObject: mocks.read }));
import { GET } from "./route";

const ID = "0f3c9a52-1b7e-4d1a-9c3e-5a6b7c8d9e0f";
const get = (file: string) => GET(new Request(`https://x.test/site-media/${file}`), { params: Promise.resolve({ file }) });
beforeEach(() => {
  vi.clearAllMocks();
  mocks.rpc.mockResolvedValue({ data: { storage_key: `site/shared/${ID}/original.webp`, content_type: "image/webp" }, error: null });
  mocks.read.mockResolvedValue(new Uint8Array([1, 2, 3]));
});

it("serves a stored picture with a long immutable cache and no sniffing", async () => {
  const response = await get(`${ID}.webp`);
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("image/webp");
  expect(response.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
  expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  expect(mocks.read).toHaveBeenCalledWith(`site/shared/${ID}/original.webp`, expect.any(Number));
});
it("reads the key from the database, never from the URL, and refuses malformed names before any lookup", async () => {
  for (const file of ["x.png", `${ID}.gif`, `${ID}.png/extra`, "..%2F..%2Fa.png", `${ID.toUpperCase()}.png`]) expect((await get(file)).status, file).toBe(404);
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("answers 404 for an unknown or deleted picture, a different extension than the stored one, and a storage failure", async () => {
  mocks.rpc.mockResolvedValueOnce({ data: null, error: null });
  expect((await get(`${ID}.webp`)).status).toBe(404);
  expect((await get(`${ID}.png`)).status).toBe(404);
  mocks.read.mockRejectedValueOnce(new Error("r2 down"));
  expect((await get(`${ID}.webp`)).status).toBe(404);
});
