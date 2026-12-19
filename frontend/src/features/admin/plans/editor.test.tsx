import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { directionFor } from "@/lib/i18n/config";
import { I18nProvider } from "@/lib/i18n/provider";
import { plansFixture } from "@/lib/plans/fixture";
import { publishPlansAction, savePlansDraftAction } from "@/server/actions/plans";
import { PlansEditor, type PlansState } from "./editor";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("next/font/local", () => ({ default: () => ({ variable: "" }) }));
vi.mock("@/server/actions/plans", () => ({
  savePlansDraftAction: vi.fn(),
  publishPlansAction: vi.fn(),
  restorePlansAction: vi.fn(),
  unpublishPlansAction: vi.fn(),
}));

const state: PlansState = {
  draftVersion: 4,
  draft: plansFixture,
  published: { number: 1, publishedAt: "2026-12-19T10:00:00Z" },
  versions: [{ number: 1, publishedAt: "2026-12-19T10:00:00Z" }],
  events: [{ at: "2026-12-19T10:00:00Z", action: "publish", number: 1, reason: "first" }],
};
const ui = (props: { canManage?: boolean; state?: PlansState } = {}) => (
  <I18nProvider locale="en" dir={directionFor("en")}>
    <PlansEditor state={props.state ?? state} canManage={props.canManage ?? true} />
  </I18nProvider>
);
const button = (name: string) => screen.getByRole("button", { name });
const tab = (name: string) => fireEvent.click(screen.getByRole("tab", { name }));
const click = async (element: Element) => act(async () => void fireEvent.click(element));
const planName = () => screen.getByDisplayValue("Aladdin Free");
const limit = () => screen.getByRole("textbox", { name: /^Limit · عدد المنتجات المعروضة · Aladdin Free$/ });

beforeEach(() => {
  vi.mocked(savePlansDraftAction).mockReset().mockResolvedValue({ ok: true, code: "plans.saved" });
  vi.mocked(publishPlansAction).mockReset().mockResolvedValue({ ok: true, code: "plans.published" });
});

describe("PlansEditor", () => {
  it("says why a blank plan name cannot be saved, and lets the name set its own direction", () => {
    render(ui());
    expect(planName()).toHaveAttribute("dir", "auto");
    const input = planName();
    fireEvent.change(input, { target: { value: "  " } });
    expect(screen.getByRole("alert")).toHaveTextContent("Enter the plan name.");
    expect(button("Save draft")).toBeDisabled();
  });

  it("is read only without plans.manage", () => {
    render(ui({ canManage: false }));
    expect(planName()).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Save draft" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Publish" })).not.toBeInTheDocument();
    tab("Features");
    for (const field of [...screen.getAllByRole("textbox"), ...screen.getAllByRole("checkbox")]) expect(field).toBeDisabled();
    tab("History");
    expect(screen.queryByRole("button", { name: "Restore to draft" })).not.toBeInTheDocument();
  });

  it("saves the edited document with the version it came from, and blocks publish until then", async () => {
    render(ui());
    expect(button("Save draft")).toBeDisabled();
    expect(button("Publish")).toBeEnabled();
    fireEvent.change(planName(), { target: { value: "Aladdin Basic" } });
    expect(button("Publish")).toBeDisabled();
    await click(button("Save draft"));
    const [sent, version] = vi.mocked(savePlansDraftAction).mock.calls[0]!;
    expect(version).toBe(4);
    expect((sent as typeof plansFixture).plans[0]!.name).toBe("Aladdin Basic");
  });

  it("shows a wrong limit at its field and blocks saving", () => {
    render(ui());
    tab("Features");
    fireEvent.change(limit(), { target: { value: "-1" } });
    expect(limit()).toHaveValue("-1");
    expect(screen.getByRole("alert")).toHaveTextContent("whole number");
    expect(button("Save draft")).toBeDisabled();
    fireEvent.change(limit(), { target: { value: "٢٥" } });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(button("Save draft")).toBeEnabled();
  });

  it("blocks saving a blank Arabic text", () => {
    render(ui());
    tab("Texts");
    fireEvent.change(screen.getByRole("textbox", { name: "Page title · Arabic" }), { target: { value: " " } });
    expect(screen.getByRole("alert")).toHaveTextContent("Arabic text is required");
    expect(button("Save draft")).toBeDisabled();
  });

  it("keeps the typed edits when someone else saved first", async () => {
    vi.mocked(savePlansDraftAction).mockResolvedValue({ ok: false, code: "plans.errors.stale" });
    render(ui());
    fireEvent.change(planName(), { target: { value: "Mine" } });
    await click(button("Save draft"));
    expect(screen.getByDisplayValue("Mine")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("then reload");
  });

  it("shows the server's draft when it changes, as after a restore", () => {
    const view = render(ui());
    const restored = { ...plansFixture, plans: plansFixture.plans.map((p, i) => (i ? p : { ...p, name: "Restored" })) };
    view.rerender(ui({ state: { ...state, draftVersion: 5, draft: restored } }));
    expect(screen.getByDisplayValue("Restored")).toBeInTheDocument();
  });

  it("keeps unsaved edits when the server sends the same draft again", () => {
    const view = render(ui());
    fireEvent.change(planName(), { target: { value: "Mine" } });
    view.rerender(ui({ state: { ...state, draft: structuredClone(plansFixture) } }));
    expect(screen.getByDisplayValue("Mine")).toBeInTheDocument();
  });

  it("publishes with a reason from the dialog", async () => {
    render(ui());
    fireEvent.click(button("Publish"));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Reason for the change" }), { target: { value: "new plans" } });
    await click(within(dialog).getByRole("button", { name: "Confirm" }));
    expect(publishPlansAction).toHaveBeenCalledWith(4, "new plans");
  });

  it("asks before deleting a plan", async () => {
    render(ui());
    await click(screen.getByRole("button", { name: "Delete Aladdin Plus" }));
    const dialog = screen.getByRole("dialog");
    expect(screen.getByDisplayValue("Aladdin Plus")).toBeInTheDocument();
    await click(within(dialog).getByRole("button", { name: "Confirm" }));
    expect(screen.queryByDisplayValue("Aladdin Plus")).not.toBeInTheDocument();
    expect(button("Save draft")).toBeEnabled();
  });

  it("previews the page as it is on screen", () => {
    render(ui());
    fireEvent.change(planName(), { target: { value: "Preview me" } });
    fireEvent.click(button("Preview"));
    expect(within(screen.getByRole("dialog")).getByRole("heading", { name: "Preview me" })).toBeInTheDocument();
  });
});
