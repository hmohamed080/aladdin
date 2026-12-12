import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { I18nProvider } from "@/lib/i18n/provider";

vi.mock("@/server/actions/auth-password-preview", () => ({ changePassword: vi.fn() }));
vi.mock("./turnstile-widget", () => ({ TurnstileWidget: () => null }));

const { ChangePasswordForm } = await import("./change-password-form");

afterEach(cleanup);

describe("ChangePasswordForm typing", () => {
  it.each([true, false])("keeps the same fields, focus and values while typing (embedded: %s)", (embedded) => {
    const { container } = render(
      <I18nProvider locale="en" dir="ltr">
        <ChangePasswordForm email="person@example.test" embedded={embedded} />
      </I18nProvider>,
    );
    const field = (id: string) => container.querySelector<HTMLInputElement>(`#${id}`)!;
    const current = field("currentPassword");
    const next = field("newPassword");
    fireEvent.change(current, { target: { value: "old secret words" } });
    next.focus();
    fireEvent.change(next, { target: { value: "a" } });
    fireEvent.change(next, { target: { value: "ab" } });

    expect(field("newPassword")).toBe(next);
    expect(document.activeElement).toBe(next);
    expect(field("currentPassword").value).toBe("old secret words");
  });
});
