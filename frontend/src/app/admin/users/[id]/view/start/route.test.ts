import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));
vi.mock("react", async (orig) => ({ ...(await orig<typeof import("react")>()), cache: <T,>(fn: T) => fn }));
const rpc = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ getServerSupabase: vi.fn(async () => ({ rpc })) }));
const loadAdminAccess = vi.fn();
vi.mock("@/server/authorization/admin", () => ({ loadAdminAccess }));
const issueViewAsSession = vi.fn();
const endViewAsAuthSession = vi.fn();
vi.mock("@/lib/supabase/admin-server", () => ({ issueViewAsSession, endViewAsAuthSession }));

const { POST } = await import("./route");
const { openTicket } = await import("@/lib/admin/view-as/ticket");

const ID = "70000009-0000-4000-8000-000000000009";
const ORIGIN = "https://app.example";
const VIEW_ORIGIN = "https://view.example";
const KEY = Buffer.alloc(32, 7).toString("base64");
const session = () => ({
  session_id: "s1",
  kind: "craftsman",
  subject_user_id: ID,
  started_at: new Date().toISOString(),
  expires_at: new Date(Date.now() + 25 * 60_000).toISOString(),
  subject_name: "Ahmed",
});
const call = (id = ID, headers: Record<string, string> = { origin: ORIGIN, "sec-fetch-site": "same-origin" }) =>
  POST(new NextRequest(`${ORIGIN}/admin/users/${id}/view/start`, { method: "POST", headers }), { params: Promise.resolve({ id }) });

beforeEach(() => {
  rpc.mockReset();
  issueViewAsSession.mockReset();
  endViewAsAuthSession.mockReset();
  loadAdminAccess.mockReset();
  loadAdminAccess.mockResolvedValue({ isStaff: true, rank: 80, permissions: ["users.view_as"], roles: [] });
  rpc.mockImplementation(async (name: string) => {
    if (name === "admin_view_as_begin") return { data: session(), error: null };
    if (name === "admin_view_as_attach_session") return { data: true, error: null };
    return { data: 0, error: null };
  });
  issueViewAsSession.mockResolvedValue({ accessToken: "ACCESS-TOKEN-X", authSessionId: "11111111-1111-4111-8111-111111111111" });
  vi.stubEnv("ADMIN_VIEW_AS_ENABLED", "true");
  vi.stubEnv("VIEW_AS_ORIGIN", VIEW_ORIGIN);
  vi.stubEnv("VIEW_AS_TICKET_KEY", KEY);
});
afterEach(() => vi.unstubAllEnvs());

describe("POST /admin/users/[id]/view/start — the only place a view session opens", () => {
  it("opens the audited session, binds the issued Auth session and hands a sealed ticket to the VIEW address (never cached)", async () => {
    const res = await call();
    expect(res.status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("admin_view_as_end_all");
    expect(rpc).toHaveBeenCalledWith("admin_view_as_begin", { p_subject: ID, p_kind: "craftsman" });
    expect(rpc).toHaveBeenCalledWith("admin_view_as_attach_session", {
      p_subject: ID,
      p_kind: "craftsman",
      p_subject_auth_session: "11111111-1111-4111-8111-111111111111",
    });
    const html = await res.text();
    expect(html).toContain(`action="${VIEW_ORIGIN}/view-as/enter"`);
    expect(html).toContain('name="ticket"');
    expect(html).not.toContain("ACCESS-TOKEN-X"); // the raw tokens are sealed, never in the page
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });

  it("carries the picked organization inside the sealed ticket, and ignores a value that is not an id", async () => {
    const ticketOf = async (org: string) => {
      const form = new FormData();
      form.set("kind", "showroom");
      form.set("org", org);
      const res = await POST(new NextRequest(`${ORIGIN}/admin/users/${ID}/view/start`, { method: "POST", body: form, headers: { origin: ORIGIN } }), { params: Promise.resolve({ id: ID }) });
      const sealed = /name="ticket" value="([^"]+)"/.exec(await res.text())![1]!;
      return openTicket(sealed, Uint8Array.from(Buffer.alloc(32, 7)));
    };
    const org = "13700000-0000-4000-8000-000000000011";
    expect((await ticketOf(org))?.org).toBe(org);
    expect((await ticketOf("../x; path=/"))?.org).toBeUndefined();
  });

  it.each([
    ["a foreign Origin", { origin: "https://evil.example", "sec-fetch-site": "cross-site" }],
    ["no Origin at all", { "sec-fetch-site": "same-origin" }],
    ["a cross-site fetch even with our Origin", { origin: ORIGIN, "sec-fetch-site": "cross-site" }],
    ["a same-site (sibling subdomain) fetch", { origin: ORIGIN, "sec-fetch-site": "same-site" }],
  ])("refuses %s without touching the database (no forged audit row)", async (_n, headers) => {
    const res = await call(ID, headers);
    expect(res.status).toBe(403);
    expect(rpc).not.toHaveBeenCalled();
    expect(issueViewAsSession).not.toHaveBeenCalled();
  });

  it("404s when the feature is off, not configured, the id is malformed, or the caller lacks users.view_as", async () => {
    vi.stubEnv("ADMIN_VIEW_AS_ENABLED", "false");
    expect((await call()).status).toBe(404);
    vi.stubEnv("ADMIN_VIEW_AS_ENABLED", "true");
    vi.stubEnv("VIEW_AS_ORIGIN", "");
    expect((await call()).status).toBe(404);
    vi.stubEnv("VIEW_AS_ORIGIN", VIEW_ORIGIN);
    vi.stubEnv("VIEW_AS_TICKET_KEY", "");
    expect((await call()).status).toBe(404);
    vi.stubEnv("VIEW_AS_TICKET_KEY", KEY);
    expect((await call("nope")).status).toBe(404);
    loadAdminAccess.mockResolvedValue({ isStaff: true, rank: 60, permissions: ["users.verify"], roles: [] });
    expect((await call()).status).toBe(404);
    expect(rpc).not.toHaveBeenCalledWith("admin_view_as_begin", expect.anything());
    expect(issueViewAsSession).not.toHaveBeenCalled();
  });

  it("404s whatever the database refuses (ineligible / unknown / lower-ranked subject: same answer) and issues no session", async () => {
    rpc.mockImplementation(async (name: string) =>
      name === "admin_view_as_begin" ? { data: null, error: { code: "42501", message: "not permitted" } } : { data: 0, error: null },
    );
    expect((await call()).status).toBe(404);
    expect(issueViewAsSession).not.toHaveBeenCalled();
  });

  it("closes the audited view and the issued Auth session when binding fails (nothing reaches the browser)", async () => {
    rpc.mockImplementation(async (name: string) => {
      if (name === "admin_view_as_begin") return { data: session(), error: null };
      if (name === "admin_view_as_attach_session") return { data: false, error: null };
      return { data: 0, error: null };
    });
    const res = await call();
    expect(res.status).toBe(404);
    expect(endViewAsAuthSession).toHaveBeenCalledWith("ACCESS-TOKEN-X");
    expect(rpc).toHaveBeenCalledWith("admin_view_as_end", { p_subject: ID, p_kind: "craftsman" });
  });
});
