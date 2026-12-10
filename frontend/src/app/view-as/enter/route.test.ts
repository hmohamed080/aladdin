import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { sealTicket } from "@/lib/admin/view-as/ticket";
import { openViewSession, readViewSessionValue, VIEW_AS_SESSION_COOKIE } from "@/lib/admin/view-as/session-cookie";

const KEY = Uint8Array.from({ length: 32 }, (_, i) => i + 3);
process.env.VIEW_AS_TICKET_KEY = btoa(String.fromCharCode(...KEY));
process.env.VIEW_AS_ORIGIN = "https://view.example.test";
vi.mock("@/lib/env", () => ({
  readPublicEnv: () => ({ NEXT_PUBLIC_SUPABASE_URL: "https://abcdefghij.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon", NEXT_PUBLIC_APP_ENV: "production" }),
}));

const { POST } = await import("./route");

const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const ACCESS = `${b64({ alg: "ES256" })}.${b64({ sub: "u-1", exp: Math.floor(Date.now() / 1000) + 3000 })}.SIGNATURE`;

async function enter(ticket: string, host = "view.example.test", cookie?: string) {
  const body = new FormData();
  body.set("ticket", ticket);
  return POST(new NextRequest("https://view.example.test/view-as/enter", { method: "POST", body, headers: { host, ...(cookie ? { cookie } : {}) } }));
}

describe("POST /view-as/enter", () => {
  it("seals the session into an HttpOnly, host-only cookie and sends no token to the browser", async () => {
    const res = await enter(await sealTicket({ accessToken: ACCESS, subject: "u-1", landing: "/home/profile" }, KEY));
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("https://view.example.test/home/profile");
    const sealed = res.cookies.get(VIEW_AS_SESSION_COOKIE);
    expect(sealed).toMatchObject({ httpOnly: true, secure: true, sameSite: "lax", path: "/" });
    expect(sealed?.domain).toBeUndefined();
    expect(sealed?.maxAge).toBeGreaterThan(0);
    expect(sealed?.maxAge).toBeLessThanOrEqual(1800);
    expect(await openViewSession(sealed?.value, KEY)).toMatchObject({ accessToken: ACCESS, subject: "u-1" });
    const all = res.headers.getSetCookie().join("\n");
    expect(all).not.toContain(ACCESS);
    expect(all).not.toContain("SIGNATURE");
    // Every Supabase cookie in the response is a deletion.
    for (const c of res.headers.getSetCookie().filter((c) => c.startsWith("sb-"))) expect(c).toMatch(/^sb-[^=]+=;/);
  });

  it("splits the session of a large token into cookies and clears the parts it does not use", async () => {
    const large = `${b64({ alg: "ES256" })}.${b64({ sub: "u-1", exp: Math.floor(Date.now() / 1000) + 3000, user_metadata: { note: "x".repeat(5000) } })}.SIGNATURE`;
    const res = await enter(await sealTicket({ accessToken: large, subject: "u-1" }, KEY));
    expect(res.status).toBe(303);
    const parts = res.cookies.getAll().filter((c) => c.name.startsWith(VIEW_AS_SESSION_COOKIE));
    expect(parts.filter((c) => c.value).length).toBeGreaterThan(1);
    expect(parts.every((c) => c.value.length <= 3600)).toBe(true);
    expect(await openViewSession(readViewSessionValue((name) => res.cookies.get(name)?.value), KEY)).toMatchObject({ accessToken: large });
    expect(res.headers.getSetCookie().some((c) => c.startsWith(`${VIEW_AS_SESSION_COOKIE}.4=;`))).toBe(true);
  });

  it("makes the organization the admin picked the active one, and forgets an earlier pick otherwise", async () => {
    const org = "13700000-0000-4000-8000-000000000011";
    const picked = await enter(await sealTicket({ accessToken: ACCESS, subject: "u-1", org }, KEY));
    expect(picked.cookies.get("aladdin-org")).toMatchObject({ value: org, path: "/", sameSite: "lax" });
    const plain = await enter(await sealTicket({ accessToken: ACCESS, subject: "u-1" }, KEY));
    expect(plain.headers.getSetCookie().some((c) => c.startsWith("aladdin-org=;"))).toBe(true);
    expect(plain.headers.getSetCookie().some((c) => c.startsWith("aladdin-branch=;"))).toBe(true);
  });

  it("clears Supabase cookies an older login left on this address", async () => {
    const res = await enter(await sealTicket({ accessToken: ACCESS, subject: "u-1" }, KEY), "view.example.test", "sb-abcdefghij-auth-token=old; sb-other=old");
    const cleared = res.headers.getSetCookie().filter((c) => c.startsWith("sb-"));
    expect(cleared.some((c) => c.startsWith("sb-abcdefghij-auth-token=;"))).toBe(true);
    expect(cleared.some((c) => c.startsWith("sb-other=;"))).toBe(true);
  });

  it("refuses an invalid ticket, an expired access token and the admin address", async () => {
    expect((await enter("garbage")).status).toBe(400);
    const expired = `${b64({ alg: "ES256" })}.${b64({ sub: "u-1", exp: 1 })}.S`;
    expect((await enter(await sealTicket({ accessToken: expired, subject: "u-1" }, KEY))).status).toBe(400);
    expect((await enter(await sealTicket({ accessToken: ACCESS, subject: "u-1" }, KEY), "admin.example.test")).status).toBe(404);
  });
});
