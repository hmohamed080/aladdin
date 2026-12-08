import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { adminSummary } from "./admin";

/**
 * A fake PostgREST client whose plain SELECTs are capped at 1000 rows (like the real `max_rows`) but whose
 * `head: true` counts are exact. `adminSummary` must report the exact figure, not the capped one.
 */
function fakeClient(users: { status: string; primary_account_type: string | null }[]) {
  const builder = (table: string, head: boolean) => {
    const filters: [string, "eq" | "is", unknown][] = [];
    const run = () => {
      const rows = table === "users" ? users : [];
      const matched = rows.filter((r) => filters.every(([c, op, v]) => (op === "is" ? (r as Record<string, unknown>)[c] === v : (r as Record<string, unknown>)[c] === v)));
      return head ? { count: matched.length, error: null, data: null } : { count: null, error: null, data: matched.slice(0, 1000) };
    };
    const b: Record<string, unknown> = {
      eq: (c: string, v: unknown) => (filters.push([c, "eq", v]), b),
      is: (c: string, v: unknown) => (filters.push([c, "is", v]), b),
      order: () => b,
      limit: () => b,
      in: () => b,
      neq: () => b,
      then: (res: (v: unknown) => unknown) => Promise.resolve(run()).then(res),
    };
    return b;
  };
  return {
    from: (table: string) => ({ select: (_cols: string, opts?: { head?: boolean }) => builder(table, Boolean(opts?.head)) }),
  };
}

describe("adminSummary", () => {
  it("counts every user, not just the first 1000 rows PostgREST returns", async () => {
    const users = [
      ...Array.from({ length: 1092 }, () => ({ status: "active", primary_account_type: "installer_technician" })),
      ...Array.from({ length: 39 }, () => ({ status: "pending_verification", primary_account_type: null })),
    ];
    const s = await adminSummary(fakeClient(users) as never);
    expect(Object.values(s.usersByStatus).reduce((a, b) => a + b, 0)).toBe(1131);
    expect(s.usersByType.installer_technician).toBe(1092);
    expect(s.usersByType.unknown).toBe(39);
  });
});
