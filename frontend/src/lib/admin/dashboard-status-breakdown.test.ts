import { describe, expect, it } from "vitest";
import { dashboardStatusBreakdown } from "./dashboard-status-breakdown";

describe("dashboardStatusBreakdown", () => {
  it("repeats the directory tab counts and puts the rest under other", () => {
    const rows = dashboardStatusBreakdown({ all: 36, verified: 4, pending: 1, suspended: 0, rejected: 0 });
    expect(rows).toEqual([
      { key: "verified", value: 4 },
      { key: "pending", value: 1 },
      { key: "suspended", value: 0 },
      { key: "rejected", value: 0 },
      { key: "other", value: 31 },
    ]);
  });

  it("adds up to the All total when every record has a tab", () => {
    const rows = dashboardStatusBreakdown({ all: 9, verified: 5, pending: 2, suspended: 0, rejected: 2 });
    expect(rows.at(-1)).toEqual({ key: "other", value: 0 });
    expect(rows.reduce((n, r) => n + r.value, 0)).toBe(9);
  });
});
