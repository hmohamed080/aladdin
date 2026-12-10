import { describe, expect, it } from "vitest";
import { createServerClient } from "@supabase/ssr";
import { openViewSession, sealViewSession, supabaseAuthCookieName, syntheticSupabaseCookie, VIEW_AS_SESSION_TTL_MS, readViewSessionValue, viewSessionCookieChunks } from "./session-cookie";
import { sealTicket } from "./ticket";

const key = Uint8Array.from({ length: 32 }, (_, i) => i + 1);
const other = Uint8Array.from({ length: 32 }, (_, i) => 99 - i);
const URL_ = "https://abcdefghij.supabase.co";
const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const NOW = 1_800_000_000_000;
const jwt = (expMs: number) => `${b64({ alg: "ES256" })}.${b64({ sub: "u-1", exp: Math.floor(expMs / 1000), iat: Math.floor(NOW / 1000), role: "authenticated", aud: "authenticated", email: "a@example.test", app_metadata: { provider: "email" }, user_metadata: { full_name: "A" } })}.SIGNATURE`;

describe("view session cookie", () => {
  it("round-trips, never shows the token in the sealed text, and caps the life at the 30-minute window", async () => {
    const token = jwt(NOW + 3_600_000);
    const sealed = (await sealViewSession({ accessToken: token, subject: "u-1" }, key, NOW))!;
    expect(sealed.value).not.toContain("SIGNATURE");
    expect(sealed.value).not.toContain(token.split(".")[1]);
    expect(sealed.maxAgeSeconds).toBe(VIEW_AS_SESSION_TTL_MS / 1000);
    expect(await openViewSession(sealed.value, key, NOW + 1000)).toMatchObject({ accessToken: token, subject: "u-1" });
    expect(await openViewSession(sealed.value, key, NOW + VIEW_AS_SESSION_TTL_MS + 1)).toBeNull();
  });

  it("never outlives the access token itself", async () => {
    const sealed = (await sealViewSession({ accessToken: jwt(NOW + 120_000), subject: "u-1" }, key, NOW))!;
    expect(sealed.maxAgeSeconds).toBe(120);
    expect(await sealViewSession({ accessToken: jwt(NOW - 1), subject: "u-1" }, key, NOW)).toBeNull();
    expect(await sealViewSession({ accessToken: "not-a-jwt", subject: "u-1" }, key, NOW)).toBeNull();
  });

  it("refuses another key, tampering, garbage, and a hand-off ticket presented as a cookie", async () => {
    const token = jwt(NOW + 3_600_000);
    const sealed = (await sealViewSession({ accessToken: token, subject: "u-1" }, key, NOW))!;
    expect(await openViewSession(sealed.value, other, NOW)).toBeNull();
    expect(await openViewSession(sealed.value.slice(0, -2) + (sealed.value.endsWith("AA") ? "BB" : "AA"), key, NOW)).toBeNull();
    expect(await openViewSession("garbage", key, NOW)).toBeNull();
    expect(await openViewSession(undefined, key, NOW)).toBeNull();
    const ticket = await sealTicket({ accessToken: token, subject: "u-1" }, key, NOW);
    expect(await openViewSession(ticket, key, NOW)).toBeNull();
  });
});

describe("synthetic Supabase cookie (in-flight request only)", () => {
  it("is named like the project's Auth cookie and is read back by @supabase/ssr as that session", async () => {
    const token = jwt(Date.now() + 600_000);
    const cookie = syntheticSupabaseCookie(URL_, token)!;
    expect(cookie.name).toBe(supabaseAuthCookieName(URL_));
    expect(cookie.name).toBe("sb-abcdefghij-auth-token");
    // CI runs on Node 20, which has no WebSocket: the client refuses to start without a Realtime transport. Nothing connects.
    const client = createServerClient(URL_, "anon", { cookies: { getAll: () => [cookie], setAll: () => undefined }, realtime: { transport: class {} as never } });
    const { data } = await client.auth.getSession();
    expect(data.session?.access_token).toBe(token);
    expect(data.session?.user.id).toBe("u-1");
    expect(data.session?.user.email).toBe("a@example.test");
  });

  it("carries no refresh token, so nothing can mint a new token from it", () => {
    const cookie = syntheticSupabaseCookie(URL_, jwt(Date.now() + 600_000))!;
    const json = JSON.parse(atob(cookie.value.slice("base64-".length).replace(/-/g, "+").replace(/_/g, "/")));
    expect(json.refresh_token).toBe("");
  });

  it("is refused for a token without identity claims", () => {
    expect(syntheticSupabaseCookie(URL_, "x.y.z")).toBeNull();
    expect(syntheticSupabaseCookie(URL_, `${b64({})}.${b64({ exp: 1 })}.s`)).toBeNull();
  });
});

describe("sealed cookie parts", () => {
  it("cuts a large value into cookies under the browser limit and puts it back together", () => {
    const value = "a".repeat(3600) + "b".repeat(3600) + "c";
    const chunks = viewSessionCookieChunks(value)!;
    expect(chunks.map((c) => c.name)).toEqual(["view_as_session", "view_as_session.1", "view_as_session.2"]);
    expect(chunks.every((c) => c.name.length + c.value.length < 4000)).toBe(true);
    const jar = new Map(chunks.map((c) => [c.name, c.value]));
    expect(readViewSessionValue((name) => jar.get(name))).toBe(value);
  });

  it("refuses a value that does not fit", () => {
    expect(viewSessionCookieChunks("a".repeat(3600 * 5 + 1))).toBeNull();
  });
});
