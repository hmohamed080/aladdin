import { beforeEach, describe, expect, it, vi } from "vitest";
import { plansFixture } from "@/lib/plans/fixture";

vi.mock("server-only", () => ({}));
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/server", () => ({ getServerSupabase: async () => ({ rpc }) }));

import { loadPublishedPlans } from "./plans";

beforeEach(() => rpc.mockReset());

describe("loadPublishedPlans", () => {
  it("returns the published document", async () => {
    rpc.mockResolvedValue({ data: { number: 1, content: plansFixture }, error: null });
    expect(await loadPublishedPlans()).toEqual(plansFixture);
    expect(rpc).toHaveBeenCalledWith("plans_published");
  });

  it.each([
    ["nothing is published", { data: null, error: null }],
    ["the read fails", { data: null, error: { message: "down" } }],
    ["the stored content is invalid", { data: { content: { schema: 1 } }, error: null }],
  ])("returns null when %s", async (_, result) => {
    rpc.mockResolvedValue(result);
    expect(await loadPublishedPlans()).toBeNull();
  });
});
