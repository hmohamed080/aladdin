import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { previewUserPointsLedger } = await import("./admin-preview");

/** A ledger of `total` rows served the way PostgREST serves it: never more than 1,000 per request. */
function client(total: number) {
  const rows = Array.from({ length: total }, (_, i) => ({ id: `e${i}`, points_delta: 1, created_at: "2026-01-01" }));
  const query = {
    select: () => query,
    eq: () => query,
    order: () => query,
    range: async (from: number, to: number) => ({ data: rows.slice(from, Math.min(to + 1, from + 1000)), error: null }),
  };
  return { from: () => query, rpc: async () => ({ data: total, error: null }) } as never;
}

describe("previewUserPointsLedger", () => {
  it.each([0, 51, 1000, 2400])("returns all %i entries, so the page totals are the real totals", async (total) => {
    const { entries, balance } = await previewUserPointsLedger(client(total), "u-1");
    expect(entries).toHaveLength(total);
    expect(balance).toBe(total);
  });
});
