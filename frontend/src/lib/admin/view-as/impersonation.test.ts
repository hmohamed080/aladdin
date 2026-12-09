import { describe, expect, it } from "vitest";
import { isViewablePath, viewAsDecision, VIEW_AS_END_PATH, VIEW_AS_ENTER_PATH } from "./impersonation";

describe("view address rules", () => {
  it("shows only the profile and settings pages (and what is below them)", () => {
    expect(isViewablePath("/home/profile")).toBe(true);
    expect(isViewablePath("/home/settings/email")).toBe(true);
    for (const p of ["/home", "/home/work", "/home/points", "/home/profile-x", "/home/settingsx", "/b2b", "/admin/users", "/"]) {
      expect(isViewablePath(p)).toBe(false);
    }
  });

  it("decides each request", () => {
    expect(viewAsDecision("POST", VIEW_AS_ENTER_PATH)).toBe("control");
    expect(viewAsDecision("POST", VIEW_AS_END_PATH)).toBe("control");
    expect(viewAsDecision("GET", "/home/profile")).toBe("allow");
    expect(viewAsDecision("GET", "/home/work")).toBe("redirect");
    expect(viewAsDecision("GET", "/api/media/avatars/x")).toBe("allow");
    for (const p of ["/p/media/a", "/p/cover/a", "/market/media/a", "/site-media/a"]) expect(viewAsDecision("GET", p)).toBe("allow");
    expect(viewAsDecision("POST", "/api/media/portfolio/x")).toBe("blocked");
    for (const m of ["POST", "PUT", "PATCH", "DELETE"]) expect(viewAsDecision(m, "/home/settings")).toBe("blocked");
  });
});
