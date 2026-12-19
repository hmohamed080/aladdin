import { beforeEach, describe, expect, it, vi } from "vitest";
import { plansFixture } from "@/lib/plans/fixture";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), revalidate: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
vi.mock("@/lib/supabase/server", () => ({ getServerSupabase: async () => ({ rpc: mocks.rpc }) }));

import { ar } from "@/lib/i18n/messages/ar";
import { en } from "@/lib/i18n/messages/en";
import { requirementFor } from "@/lib/permissions/admin";
import { publishPlansAction, restorePlansAction, savePlansDraftAction, unpublishPlansAction } from "./plans";

beforeEach(() => {
  mocks.rpc.mockReset();
  mocks.revalidate.mockReset();
  mocks.rpc.mockResolvedValue({ data: 1, error: null });
});

describe("plans actions", () => {
  it("saves a valid document and refreshes both pages", async () => {
    expect(await savePlansDraftAction(plansFixture, 3)).toEqual({ ok: true, code: "plans.saved" });
    expect(mocks.rpc).toHaveBeenCalledWith("admin_plans_save_draft", { p_content: plansFixture, p_expected_draft_version: 3 });
    expect(mocks.revalidate).toHaveBeenCalledWith("/admin/plans");
    expect(mocks.revalidate).toHaveBeenCalledWith("/plans");
  });

  it("never sends an invalid document to the database, and says where it is wrong", async () => {
    const bad = { ...plansFixture, page: { ...plansFixture.page, title: { ar: "", en: "" } } };
    const result = await savePlansDraftAction(bad, 0);
    expect(result).toMatchObject({ ok: false, code: "plans.errors.invalid" });
    expect(result.issues?.[0]?.path).toBe("page.title.ar");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("publishes, restores and unpublishes with the reason", async () => {
    await publishPlansAction(2, "new prices");
    await restorePlansAction(1, 2, "roll back");
    await unpublishPlansAction("take down");
    expect(mocks.rpc.mock.calls).toEqual([
      ["admin_plans_publish", { p_expected_draft_version: 2, p_reason: "new prices" }],
      ["admin_plans_restore", { p_number: 1, p_expected_draft_version: 2, p_reason: "roll back" }],
      ["admin_plans_unpublish", { p_reason: "take down" }],
    ]);
  });

  it.each([
    [{ code: "42501", message: "permission plans.manage is required" }, "plans.errors.forbidden"],
    [{ code: "22023", message: "stale draft" }, "plans.errors.stale"],
    [{ code: "22023", message: "a reason of 3-500 characters is required" }, "plans.errors.reason"],
    [{ code: "22023", message: "invalid plans content" }, "plans.errors.invalid"],
    [{ code: "57P01", message: "down" }, "plans.errors.unavailable"],
  ])("maps %o to %s and refreshes nothing", async (error, code) => {
    mocks.rpc.mockResolvedValue({ data: null, error });
    expect(await publishPlansAction(0, "why")).toEqual({ ok: false, code });
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });

  it("guards the admin page with plans.view", () => {
    expect(requirementFor("/admin/plans")).toBe("plans.view");
  });

  it("has every message the actions return, in both languages", () => {
    for (const catalog of [ar, en]) {
      const plans = (catalog as unknown as { plans: Record<string, unknown> & { errors: Record<string, string> } }).plans;
      for (const key of ["title", "saved", "published", "restored", "unpublished"]) expect(plans[key], key).toBeTruthy();
      for (const key of ["forbidden", "stale", "reason", "invalid", "unavailable"]) expect(plans.errors[key], key).toBeTruthy();
    }
  });
});
