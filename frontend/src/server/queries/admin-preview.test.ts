import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { previewUserPointsLedger } = await import("./admin-preview");

type Row = { id: string; points_delta: number; created_at: string };
const row = (i: number): Row => ({ id: `e${String(i).padStart(5, "0")}`, points_delta: 1, created_at: new Date(Date.UTC(2026, 0, 1) + i * 1000).toISOString() });

/** A ledger served newest first, never more than 1,000 rows per request. `afterFirstRead` mimics a concurrent award. */
function client(total: number, afterFirstRead?: (rows: Row[]) => void) {
  const rows = Array.from({ length: total }, (_, i) => row(i));
  let reads = 0;
  const from = () => {
    let before: { createdAt: string; id: string } | null = null;
    let size = 1000;
    const query = {
      select: () => query,
      eq: () => query,
      order: () => query,
      limit: (n: number) => ((size = Math.min(n, 1000)), query),
      or: (filter: string) => {
        const [, createdAt, id] = /created_at\.lt\."([^"]+)".*id\.lt\."([^"]+)"/.exec(filter)!;
        before = { createdAt: createdAt!, id: id! };
        return query;
      },
      then: (resolve: (v: { data: Row[]; error: null }) => void) => {
        const data = [...rows]
          .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id))
          .filter((r) => !before || r.created_at < before.createdAt || (r.created_at === before.createdAt && r.id < before.id))
          .slice(0, size);
        if (reads++ === 0) afterFirstRead?.(rows);
        resolve({ data, error: null });
      },
    };
    return query;
  };
  return { from } as never;
}

describe("previewUserPointsLedger", () => {
  it.each([0, 51, 1000, 2400])("returns all %i entries and their sum as the balance", async (total) => {
    const { entries, balance } = await previewUserPointsLedger(client(total), "u-1");
    expect(entries).toHaveLength(total);
    expect(balance).toBe(total);
  });

  it("neither repeats nor skips an entry when an award lands between two pages", async () => {
    const { entries, balance } = await previewUserPointsLedger(client(1500, (rows) => rows.push(row(9000))), "u-1");
    expect(new Set(entries.map((e) => e.id)).size).toBe(entries.length);
    expect(entries).toHaveLength(1500);
    expect(balance).toBe(1500);
  });
});
