import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithI18n } from "@/test/render";

const start = vi.fn();
const confirm = vi.fn();
vi.mock("@/server/actions/email-change", () => ({
  startEmailChangeAction: (...args: unknown[]) => start(...args),
  confirmEmailChangeAction: (...args: unknown[]) => confirm(...args),
}));

import { EmailChange } from "./email-change";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const CODES = { step: "codes", email: "new@example.test", confirmed: { current: false, next: false } };

const submit = () => {
  fireEvent.change(screen.getByLabelText("New email"), { target: { value: "new@example.test" } });
  fireEvent.change(screen.getByLabelText("Current password"), { target: { value: "pw" } });
  fireEvent.submit(screen.getByRole("button", { name: "Send code" }).closest("form")!);
};
const openCodes = async () => {
  start.mockResolvedValue(CODES);
  const view = renderWithI18n(<EmailChange ar={false} />);
  submit();
  await screen.findByLabelText("Code from your current email");
  return view;
};
const formOf = (label: string) => screen.getByLabelText(label).closest("form")!;

describe("EmailChange", () => {
  it("says before anything is sent that both mailboxes are needed, and what to do without the current one", () => {
    renderWithI18n(<EmailChange ar={false} />);
    expect(screen.getByText("You need access to both your current and your new email. Lost the current one? Contact support.")).toBeTruthy();
  });

  it("asks for a code from each mailbox, each in its own form that names its box", async () => {
    await openCodes();
    const current = formOf("Code from your current email");
    const next = formOf("Code from your new email");
    expect(current).not.toBe(next);
    expect(current.querySelector<HTMLInputElement>('[name="which"]')!.value).toBe("current");
    expect(next.querySelector<HTMLInputElement>('[name="which"]')!.value).toBe("next");
    expect(screen.getByText(/new@example\.test/).textContent).toMatch(/until both codes are confirmed/i);
  });

  it("marks a confirmed box and leaves only the other one to fill", async () => {
    await openCodes();
    confirm.mockResolvedValue({ ...CODES, confirmed: { current: true, next: false } });
    fireEvent.submit(formOf("Code from your current email"));

    expect(await screen.findByText("Current email confirmed")).toBeTruthy();
    expect(screen.queryByLabelText("Code from your current email")).toBeNull();
    expect(screen.getByLabelText("Code from your new email")).toBeTruthy();
    expect(screen.queryByText(/your email is now/i)).toBeNull();
  });

  it("shows a wrong-code error only under the box that failed", async () => {
    await openCodes();
    confirm.mockResolvedValue({ ...CODES, code: "token", failed: "next" });
    fireEvent.submit(formOf("Code from your new email"));

    const error = await screen.findByText("That code is wrong or has expired.");
    expect(formOf("Code from your new email").contains(error)).toBe(true);
    expect(formOf("Code from your current email").contains(error)).toBe(false);
  });

  it("reports success only for the done step", async () => {
    await openCodes();
    confirm.mockResolvedValue({ step: "done", email: "new@example.test" });
    fireEvent.submit(formOf("Code from your new email"));
    expect(await screen.findByText(/your email is now new@example\.test/i)).toBeTruthy();
  });

  it("lets the user start again from the codes step", async () => {
    await openCodes();
    fireEvent.click(screen.getByRole("button", { name: "Start again" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Send code" })).toBeTruthy());
    expect(screen.queryByLabelText("Code from your current email")).toBeNull();
  });

  it("tells an account without a password why it cannot change its email here", async () => {
    start.mockResolvedValue({ step: "start", email: "new@example.test", code: "no_password" });
    renderWithI18n(<EmailChange ar={false} />);
    submit();

    expect(await screen.findByText(/has no password/i)).toBeTruthy();
  });
});
