import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithI18n } from "@/test/render";
import type { ReturnDocument } from "./contract";
import { ReturnActions } from "./return-actions";

const calls = { admin: vi.fn(), decide: vi.fn(), cancel: vi.fn(), presets: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }) }));
vi.mock("@/server/actions/marketplace-returns", () => ({
  adminDecideReturnAction: (...a: unknown[]) => calls.admin(...a),
  decideReturnAction: (...a: unknown[]) => calls.decide(...a),
  cancelReturnAction: (...a: unknown[]) => calls.cancel(...a),
}));
vi.mock("@/server/actions/marketplace-order-pages", () => ({ reasonPresetsAction: (...a: unknown[]) => calls.presets(...a) }));
vi.mock("@/features/marketplace-orders/reason-panel", () => ({ ReasonPanel: () => null }));

const doc = (actions: string[]) => ({ id: "r1", actions, items: [], partial_refund_egp: null }) as unknown as ReturnDocument;

beforeEach(() => {
  Object.values(calls).forEach((f) => f.mockReset().mockResolvedValue({ ok: true }));
  calls.presets.mockImplementation(async (action: string) => ({
    ok: true,
    presets: [{ id: `${action}-1`, label_ar: "جاهزة", label_en: `Ready ${action}`, text_ar: "نص جاهز", text_en: "Ready text" }],
  }));
});

// F30: the admin may tell both sides why, from a ready message or in their own words
describe("admin decision message", () => {
  const ask = (button: "Approve" | "Reject") => {
    renderWithI18n(<ReturnActions doc={doc(["approve", "reject"])} role="admin" locale="en" />, "en");
    fireEvent.change(screen.getByLabelText(/Internal note/), { target: { value: "Checked the photos" } });
    fireEvent.click(screen.getByRole("button", { name: button }));
  };

  it.each([
    ["Approve", "approve", "return_admin_approve", "Confirm approval"],
    ["Reject", "reject", "return_admin_reject", "Confirm rejection"],
  ] as const)("%s offers its own ready messages and sends the chosen one", async (button, decision, action, confirm) => {
    ask(button);
    const ready = await screen.findByRole("radio", { name: `Ready ${action}` });
    expect(calls.presets).toHaveBeenCalledWith(action);
    fireEvent.click(ready);
    expect(screen.getByLabelText("Message in English")).toHaveValue("Ready text");
    fireEvent.click(screen.getByRole("button", { name: confirm }));
    await waitFor(() => expect(calls.admin).toHaveBeenCalledWith("r1", decision, "Checked the photos", "نص جاهز", "Ready text"));
  });

  it("sends a typed message, copying one language to the other", async () => {
    ask("Reject");
    fireEvent.change(screen.getByLabelText("Message in English"), { target: { value: "The seal was broken" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm rejection" }));
    await waitFor(() => expect(calls.admin).toHaveBeenCalledWith("r1", "reject", "Checked the photos", "The seal was broken", "The seal was broken"));
  });

  it("refuses a message shorter than 3 characters", () => {
    ask("Reject");
    fireEvent.change(screen.getByLabelText("Message in Arabic"), { target: { value: "لا" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm rejection" }));
    expect(calls.admin).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("at least 3 characters");
  });

  it("does not carry a rejection message into an approval", async () => {
    ask("Reject");
    fireEvent.change(screen.getByLabelText("Message in English"), { target: { value: "The seal was broken" } });
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm approval" }));
    await waitFor(() => expect(calls.admin).toHaveBeenCalledWith("r1", "approve", "Checked the photos", "", ""));
  });
});

// F32: the showroom approves in two presses; F33: so does the buyer's cancellation
describe.each([
  ["F32 showroom approval", "seller", "approve", "Approve", /Approve this request\?/, "Confirm approval", () => calls.decide, ["r1", { decision: "approve" }]],
  ["F33 buyer cancellation", "buyer", "cancel", "Cancel request", /Cancel this request\?/, "Confirm cancellation", () => calls.cancel, ["r1"]],
] as const)("%s", (_name, role, action, button, question, confirm, spy, args) => {
  const view = () => {
    renderWithI18n(<ReturnActions doc={doc([action])} role={role} locale="en" />, "en");
    fireEvent.click(screen.getByRole("button", { name: button }));
  };

  it("asks first and acts only on the confirmation", async () => {
    view();
    expect(spy()).not.toHaveBeenCalled();
    expect(screen.getByText(question)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: confirm }));
    await waitFor(() => expect(spy()).toHaveBeenCalledWith(...args));
  });

  it("Back sends nothing", () => {
    view();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.queryByText(question)).not.toBeInTheDocument();
    expect(spy()).not.toHaveBeenCalled();
  });
});
