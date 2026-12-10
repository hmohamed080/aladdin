import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { sealViewSession, VIEW_AS_SESSION_COOKIE } from "@/lib/admin/view-as/session-cookie";

const KEY = Uint8Array.from({ length: 32 }, (_, i) => i + 5);
process.env.VIEW_AS_TICKET_KEY = btoa(String.fromCharCode(...KEY));
process.env.VIEW_AS_ORIGIN = "https://view.example.test";

const rpc = vi.fn(async () => ({ data: null, error: null }));
const clientFor = vi.fn<(token: string) => { rpc: typeof rpc }>(() => ({ rpc }));
const endAuthSession = vi.fn<(token: string) => Promise<boolean>>(async () => true);
vi.mock("@/lib/supabase/server", () => ({ createServerSupabaseClient: (t: string) => clientFor(t) }));
vi.mock("@/lib/supabase/admin-server", () => ({ endViewAsAuthSession: (t: string) => endAuthSession(t) }));

const { GET, POST } = await import("./route");

const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const ACCESS = `${b64({ alg: "ES256" })}.${b64({ sub: "u-1", exp: Math.floor(Date.now() / 1000) + 3000 })}.SIG`;
const req = (method: "GET" | "POST", cookie: string, extra: Record<string, string> = {}, base = "https://view.example.test") =>
  new NextRequest(`${base}/view-as/end`, { method, headers: { host: new URL(base).host, origin: "https://view.example.test", cookie, ...extra } });
const liveCookie = async () => `${VIEW_AS_SESSION_COOKIE}=${(await sealViewSession({ accessToken: ACCESS, subject: "u-1" }, KEY))!.value}`;

beforeEach(() => {
  rpc.mockClear();
  clientFor.mockClear();
  endAuthSession.mockClear();
});

describe("/view-as/end", () => {
  it("a GET ends nothing, even with a live view cookie: it only redirects to the closed page", async () => {
    const res = await GET(req("GET", await liveCookie()));
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("https://view.example.test/view-as/closed");
    expect(rpc).not.toHaveBeenCalled();
    expect(endAuthSession).not.toHaveBeenCalled();
    expect(res.headers.getSetCookie()).toHaveLength(0);
  });

  it("is 404 on another host", async () => {
    expect((await GET(req("GET", "", {}, "https://admin.example.test"))).status).toBe(404);
  });

  it("refuses a POST from another origin", async () => {
    const res = await POST(req("POST", await liveCookie(), { origin: "https://evil.example" }));
    expect(res.status).toBe(403);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("a POST from the view origin ends the view with the server-held token and clears the cookies", async () => {
    const res = await POST(req("POST", `${await liveCookie()}; sb-abcdefghij-auth-token=x`));
    expect(clientFor).toHaveBeenCalledWith(ACCESS);
    expect(rpc).toHaveBeenCalledWith("view_as_end_self");
    expect(endAuthSession).toHaveBeenCalledWith(ACCESS);
    const cleared = res.headers.getSetCookie().join("\n");
    expect(cleared).toContain(`${VIEW_AS_SESSION_COOKIE}=;`);
    expect(cleared).toContain("sb-abcdefghij-auth-token=;");
  });

  it("the leave-the-page beacon ends the view but leaves the cookies for a newer view", async () => {
    const res = await POST(req("POST", await liveCookie(), { "content-type": "text/plain" }));
    expect(res.status).toBe(204);
    expect(endAuthSession).toHaveBeenCalledOnce();
    expect(res.headers.getSetCookie()).toHaveLength(0);
  });

  it("calls nothing for a forged cookie", async () => {
    await POST(req("POST", `${VIEW_AS_SESSION_COOKIE}=garbage`));
    expect(rpc).not.toHaveBeenCalled();
    expect(endAuthSession).not.toHaveBeenCalled();
  });
});
