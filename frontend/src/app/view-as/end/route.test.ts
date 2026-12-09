import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { sealViewSession, VIEW_AS_SESSION_COOKIE } from "@/lib/admin/view-as/session-cookie";

const KEY = Uint8Array.from({ length: 32 }, (_, i) => i + 5);
process.env.VIEW_AS_TICKET_KEY = btoa(String.fromCharCode(...KEY));
process.env.VIEW_AS_ORIGIN = "https://view.example.test";

const rpc = vi.fn(async () => ({ data: null, error: null }));
const clientFor = vi.fn((...args: [string]) => (args, { rpc }));
const endAuthSession = vi.fn(async (...args: [string]) => (args, true));
vi.mock("@/lib/supabase/server", () => ({ createServerSupabaseClient: (t: string) => clientFor(t) }));
vi.mock("@/lib/supabase/admin-server", () => ({ endViewAsAuthSession: (t: string) => endAuthSession(t) }));

const { GET, POST } = await import("./route");

const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const ACCESS = `${b64({ alg: "ES256" })}.${b64({ sub: "u-1", exp: Math.floor(Date.now() / 1000) + 3000 })}.SIG`;
const req = (method: "GET" | "POST", cookie: string, extra: Record<string, string> = {}) =>
  new NextRequest("https://view.example.test/view-as/end", { method, headers: { host: "view.example.test", origin: "https://view.example.test", cookie, ...extra } });

beforeEach(() => {
  rpc.mockClear();
  clientFor.mockClear();
  endAuthSession.mockClear();
});

describe("/view-as/end", () => {
  it("ends the view with the server-held token, signs that one Auth session out and clears the cookies", async () => {
    const sealed = (await sealViewSession({ accessToken: ACCESS, subject: "u-1" }, KEY))!;
    const res = await POST(req("POST", `${VIEW_AS_SESSION_COOKIE}=${sealed.value}; sb-abcdefghij-auth-token=x`));
    expect(clientFor).toHaveBeenCalledWith(ACCESS);
    expect(rpc).toHaveBeenCalledWith("view_as_end_self");
    expect(endAuthSession).toHaveBeenCalledWith(ACCESS);
    const cleared = res.headers.getSetCookie().join("\n");
    expect(cleared).toContain(`${VIEW_AS_SESSION_COOKIE}=;`);
    expect(cleared).toContain("sb-abcdefghij-auth-token=;");
  });

  it("the leave-the-page beacon ends the view but leaves the cookies for a newer view", async () => {
    const sealed = (await sealViewSession({ accessToken: ACCESS, subject: "u-1" }, KEY))!;
    const res = await POST(req("POST", `${VIEW_AS_SESSION_COOKIE}=${sealed.value}`, { "content-type": "text/plain" }));
    expect(res.status).toBe(204);
    expect(endAuthSession).toHaveBeenCalledOnce();
    expect(res.headers.getSetCookie()).toHaveLength(0);
  });

  it("does nothing for a missing or forged cookie, and refuses a cross-origin POST", async () => {
    await GET(req("GET", `${VIEW_AS_SESSION_COOKIE}=garbage`));
    expect(rpc).not.toHaveBeenCalled();
    expect((await POST(req("POST", "", { origin: "https://evil.example" }))).status).toBe(403);
  });
});
