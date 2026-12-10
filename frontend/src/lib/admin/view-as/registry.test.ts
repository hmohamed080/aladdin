import { describe, expect, it } from "vitest";
import { ACCOUNT_VIEWS, viewAsBasePath, viewKindForAccountType } from "./registry";

describe("account view registry", () => {
  it("registers craftsman, engineer and showroom (each a registry entry, not a framework change)", () => {
    expect(Object.keys(ACCOUNT_VIEWS)).toEqual(["craftsman", "engineer", "showroom"]);
  });
  it("maps each registered account type to its view and nothing else", () => {
    expect(viewKindForAccountType("installer_technician")).toBe("craftsman");
    expect(viewKindForAccountType("engineer")).toBe("engineer");
    expect(viewKindForAccountType("showroom_dealer")).toBe("showroom");
    for (const t of ["end_consumer", "contractor", "sales", "supplier", "", null, undefined]) {
      expect(viewKindForAccountType(t)).toBeNull();
    }
  });
  it("builds one base path under the admin user route", () => {
    expect(viewAsBasePath("abc")).toBe("/admin/users/abc/view");
  });
});
