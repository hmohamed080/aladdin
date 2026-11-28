import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { renderWithI18n } from "@/test/render";

const start = vi.fn();
vi.mock("@/server/actions/email-change", () => ({
  startEmailChangeAction: (...args: unknown[]) => start(...args),
  confirmEmailChangeAction: async () => ({ step: "start" }),
}));

import { EmailChange } from "./email-change";

afterEach(cleanup);

const submit = () => {
  fireEvent.change(screen.getByLabelText("New email"), { target: { value: "new@example.test" } });
  fireEvent.change(screen.getByLabelText("Current password"), { target: { value: "pw" } });
  fireEvent.submit(screen.getByRole("button", { name: "Send code" }).closest("form")!);
};

describe("EmailChange", () => {
  it("asks for one code, from the new address, and says the old one stays until then", async () => {
    start.mockResolvedValue({ step: "code", email: "new@example.test" });
    const { container } = renderWithI18n(<EmailChange ar={false} />);
    submit();

    expect(await screen.findByLabelText("Code from your new email")).toBeTruthy();
    expect(screen.getByText(/new@example\.test/).textContent).toMatch(/current email stays active until/i);
    expect(screen.queryByLabelText("Code from your current email")).toBeNull();
    expect(container.querySelector('[name="currentToken"]')).toBeNull();
  });

  it("tells an account without a password why it cannot change its email here", async () => {
    start.mockResolvedValue({ step: "start", email: "new@example.test", code: "no_password" });
    renderWithI18n(<EmailChange ar={false} />);
    submit();

    expect(await screen.findByText(/has no password/i)).toBeTruthy();
  });
});
