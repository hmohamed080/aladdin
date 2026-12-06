import { beforeEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ user: vi.fn(), upload: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ getServerSupabase: async () => ({ auth: { getUser: mocks.user } }) }));
vi.mock("@/server/site-media/upload", () => ({ uploadSiteMedia: mocks.upload }));
import { POST } from "./route";

const URL_ = "https://x.test/api/admin/site-media";
function post({ origin = "https://x.test", file = new File([new Uint8Array(10)], "a.png", { type: "image/png" }) as unknown, length }: { origin?: string | null; file?: unknown; length?: number } = {}) {
  const body = new FormData();
  if (file !== undefined) body.set("file", file as Blob);
  const request = new Request(URL_, { method: "POST", body, headers: origin ? { origin } : {} });
  if (length !== undefined) Object.defineProperty(request, "headers", { value: new Headers({ ...(origin ? { origin } : {}), "content-length": String(length) }) });
  return POST(request);
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.user.mockResolvedValue({ data: { user: { id: "u" } } });
  mocks.upload.mockResolvedValue({ ok: true, item: { id: "1" } });
});

it("uploads for a signed-in same-origin request", async () => {
  const response = await post({ length: 100 });
  expect(response.status).toBe(200);
  expect(mocks.upload).toHaveBeenCalledTimes(1);
});
it("refuses a missing or foreign origin and an anonymous caller before reading the body", async () => {
  expect((await post({ origin: null, length: 100 })).status).toBe(403);
  expect((await post({ origin: "https://evil.test", length: 100 })).status).toBe(403);
  mocks.user.mockResolvedValue({ data: { user: null } });
  expect((await post({ length: 100 })).status).toBe(401);
  expect(mocks.upload).not.toHaveBeenCalled();
});
it("refuses an oversized body and a request without a file", async () => {
  expect((await post({ length: 6 * 1024 * 1024 })).status).toBe(413);
  expect((await post({ file: "text", length: 100 })).status).toBe(400);
  expect(mocks.upload).not.toHaveBeenCalled();
});
it("maps a missing permission to 403 and other refusals to 422", async () => {
  mocks.upload.mockResolvedValueOnce({ ok: false, code: "siteContent.errors.forbidden" });
  expect((await post({ length: 100 })).status).toBe(403);
  mocks.upload.mockResolvedValueOnce({ ok: false, code: "siteContent.media.errors.invalid" });
  expect((await post({ length: 100 })).status).toBe(422);
});
