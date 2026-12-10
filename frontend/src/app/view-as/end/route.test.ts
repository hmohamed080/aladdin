import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const rpc = vi.fn();
vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({ auth: { getSession: async () => ({ data: { session: { access_token: "t" } } }) }, rpc }),
}));
vi.mock("@/lib/env", () => ({ readPublicEnv: () => ({ NEXT_PUBLIC_SUPABASE_URL: "http://x", NEXT_PUBLIC_SUPABASE_ANON_KEY: "k" }) }));
vi.mock("@/lib/env/view-as", () => ({
  isViewAsHost: (h: string | null) => h === "view.test",
  readViewAsOrigin: () => new URL("http://view.test"),
}));
vi.mock("@/lib/supabase/admin-server", () => ({ endViewAsAuthSession: vi.fn() }));

import { GET, POST } from "./route";

describe("/view-as/end", () => {
  it("a GET ends nothing: it only redirects to the closed page", async () => {
    rpc.mockClear();
    const res = await GET(new NextRequest("http://view.test/view-as/end", { headers: { host: "view.test" } }));
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("http://view.test/view-as/closed");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("a GET on another host is 404", async () => {
    const res = await GET(new NextRequest("http://admin.test/view-as/end", { headers: { host: "admin.test" } }));
    expect(res.status).toBe(404);
  });

  it("a POST from another origin is refused", async () => {
    rpc.mockClear();
    const res = await POST(new NextRequest("http://view.test/view-as/end", { method: "POST", headers: { host: "view.test", origin: "http://evil.test" } }));
    expect(res.status).toBe(403);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("a POST from the view origin ends the view", async () => {
    rpc.mockClear();
    const res = await POST(new NextRequest("http://view.test/view-as/end", { method: "POST", headers: { host: "view.test", origin: "http://view.test", "content-type": "text/plain" } }));
    expect(res.status).toBe(204);
    expect(rpc).toHaveBeenCalledWith("view_as_end_self");
  });
});
