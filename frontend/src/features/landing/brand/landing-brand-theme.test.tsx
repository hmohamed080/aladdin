import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const setTheme = vi.fn<(theme: string) => Promise<void>>(async () => {});
vi.mock("@/server/actions/preferences", () => ({ setTheme: (theme: string) => setTheme(theme), setLocale: vi.fn() }));

const { LandingBrandTheme } = await import("./landing-brand-theme");

beforeEach(() => {
  setTheme.mockClear();
  document.documentElement.className = "";
  document.documentElement.removeAttribute("data-theme-pref");
  vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});
afterEach(() => vi.unstubAllGlobals());

describe("LandingBrandTheme", () => {
  it("starts light without a choice, even on a dark device, and toggles between the two", async () => {
    render(<LandingBrandTheme />);
    const control = screen.getByRole("switch", { name: "الوضع الداكن" });
    expect(control).toHaveAttribute("aria-checked", "false");

    fireEvent.click(control);
    expect(setTheme).toHaveBeenLastCalledWith("dark");
    await vi.waitFor(() => expect(control).toHaveAttribute("aria-checked", "true"));

    fireEvent.click(control);
    expect(setTheme).toHaveBeenLastCalledWith("light");
    await vi.waitFor(() => expect(control).toHaveAttribute("aria-checked", "false"));
  });
});
