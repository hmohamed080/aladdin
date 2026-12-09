import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { sealViewSession, VIEW_AS_SESSION_COOKIE } from "@/lib/admin/view-as/session-cookie";
import { sealTicket } from "@/lib/admin/view-as/ticket";

/**
 * ADR-0039 addendum: on the VIEW address the viewed account's token is server-held. The browser sends only the sealed,
 * HttpOnly `view_as_session` cookie; the middleware opens it and gives the app a synthetic Supabase cookie on the in-flight
 * request, and NEVER writes a Supabase cookie (or the token) to the response.
 */
type CookieAdapter = { getAll: () => { name: string; value: string }[]; setAll: (c: { name: string; value: string; options: object }[]) => void };

const KEY_BYTES = Uint8Array.from({ length: 32 }, (_, i) => i + 7);
process.env.VIEW_AS_TICKET_KEY = btoa(String.fromCharCode(...KEY_BYTES));
process.env.VIEW_AS_ORIGIN = "http://view.test:3000";

let adapter: CookieAdapter | null = null;
let live = true;
let refreshOnRead = false;
const rpc = vi.fn(async (name: string) => ({ data: name === "view_as_context" ? { active: live } : null, error: null }));
// Like the real client: a user exists only when the request carries a (synthetic) session cookie.
const getClaims = vi.fn(async () => {
  if (!adapter?.getAll().some((c) => c.name.startsWith("sb-") && c.value.startsWith("base64-"))) return { data: null, error: null };
  if (refreshOnRead) adapter?.setAll([{ name: "sb-127-auth-token", value: "REFRESHED-SECRET", options: { path: "/" } }]);
  return { data: { claims: { sub: "subject-1", role: "authenticated", exp: Math.floor(Date.now() / 1000) + 600, session_id: "s1" }, header: {}, signature: new Uint8Array() }, error: null };
});

vi.mock("@/lib/env", () => ({
  readPublicEnv: () => ({ NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:1", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon", NEXT_PUBLIC_APP_ENV: "local" }),
}));
vi.mock("@supabase/ssr", () => ({
  createServerClient: (_u: string, _k: string, options: { cookies: CookieAdapter }) => {
    adapter = options.cookies;
    return { auth: { getUser: vi.fn(), getClaims, signOut: vi.fn(), getSession: async () => ({ data: { session: null } }) }, rpc };
  },
}));

const { middleware, config } = await import("./middleware");

const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const jwt = (exp = Math.floor(Date.now() / 1000) + 3000) => `${b64({ alg: "HS256" })}.${b64({ sub: "subject-1", exp, session_id: "11111111-1111-4111-8111-111111111111", role: "authenticated", email: "x@example.test" })}.sig`;
const ACCESS = jwt();
const view = (path: string, cookie?: string, init: { method?: string } = {}) =>
  middleware(new NextRequest(new URL(path, "http://view.test:3000"), { ...init, headers: { host: "view.test:3000", ...(cookie ? { cookie } : {}) } }));
const forwardedCookies = (res: Response) => res.headers.get("x-middleware-request-cookie") ?? "";
const setCookies = (res: Response) => res.headers.getSetCookie().join("\n");

beforeEach(() => {
  adapter = null;
  live = true;
  refreshOnRead = false;
  rpc.mockClear();
  getClaims.mockClear();
});

describe("view address: server-held session", () => {
  it("opens the sealed cookie into a synthetic session cookie on the forwarded request only", async () => {
    const sealed = (await sealViewSession({ accessToken: ACCESS, subject: "subject-1" }, KEY_BYTES))!;
    const res = await view("/home/profile", `${VIEW_AS_SESSION_COOKIE}=${sealed.value}`);
    expect(res.status).toBe(200);
    const forwarded = forwardedCookies(res);
    expect(forwarded).toContain("sb-127-auth-token=base64-");
    expect(setCookies(res)).not.toMatch(/sb-/);
    expect(setCookies(res)).not.toContain(ACCESS);
    expect(rpc).toHaveBeenCalledWith("view_as_context");
  });

  it("ignores a Supabase cookie sent by the browser", async () => {
    const res = await view("/home/profile", "sb-127-auth-token=forged; sb-127-auth-token.0=forged");
    expect(forwardedCookies(res)).not.toContain("forged");
    expect(res.headers.get("location")).toContain("/view-as/closed");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("answers 'view ended' and clears the sealed cookie when the cookie is missing, forged, expired or a ticket", async () => {
    const ticket = await sealTicket({ accessToken: ACCESS, subject: "subject-1" }, KEY_BYTES);
    const expired = (await sealViewSession({ accessToken: ACCESS, subject: "subject-1" }, KEY_BYTES, Date.now() - 31 * 60_000))!;
    for (const cookie of [undefined, `${VIEW_AS_SESSION_COOKIE}=garbage`, `${VIEW_AS_SESSION_COOKIE}=${ticket}`, `${VIEW_AS_SESSION_COOKIE}=${expired.value}`]) {
      const res = await view("/home/profile", cookie);
      expect(res.headers.get("location")).toContain("/view-as/closed");
      expect(setCookies(res)).toContain(`${VIEW_AS_SESSION_COOKIE}=;`);
    }
  });

  it("closes the view when the database says it is no longer live", async () => {
    live = false;
    const sealed = (await sealViewSession({ accessToken: ACCESS, subject: "subject-1" }, KEY_BYTES))!;
    const res = await view("/home/profile", `${VIEW_AS_SESSION_COOKIE}=${sealed.value}`);
    expect(res.headers.get("location")).toContain("/view-as/closed");
  });

  it("never writes a Supabase cookie to the browser, even when the client refreshes", async () => {
    refreshOnRead = true;
    const sealed = (await sealViewSession({ accessToken: ACCESS, subject: "subject-1" }, KEY_BYTES))!;
    const res = await view("/home/settings", `${VIEW_AS_SESSION_COOKIE}=${sealed.value}`);
    expect(setCookies(res)).not.toMatch(/sb-|REFRESHED-SECRET/);
  });

  it("opens the session for media reads without a live-view round trip", async () => {
    const sealed = (await sealViewSession({ accessToken: ACCESS, subject: "subject-1" }, KEY_BYTES))!;
    const res = await view("/p/media/avatar?key=a", `${VIEW_AS_SESSION_COOKIE}=${sealed.value}`);
    expect(forwardedCookies(res)).toContain("sb-127-auth-token=base64-");
    expect(rpc).not.toHaveBeenCalled();
    expect(res.headers.get("cache-control")).toContain("no-store");
  });

  it("still refuses writes before anything is opened", async () => {
    const sealed = (await sealViewSession({ accessToken: ACCESS, subject: "subject-1" }, KEY_BYTES))!;
    const res = await view("/home/profile", `${VIEW_AS_SESSION_COOKIE}=${sealed.value}`, { method: "POST" });
    expect(res.status).toBe(403);
  });
});

describe("matcher", () => {
  it("brings the media routes back only for a request carrying the sealed view cookie, under the same literal name", () => {
    const entry = (config.matcher as unknown[]).find((m) => typeof m === "object") as { source: string; has: { type: string; key: string }[] };
    expect(entry.source).toContain("api/media");
    expect(entry.has).toEqual([{ type: "cookie", key: VIEW_AS_SESSION_COOKIE }]);
  });
});
