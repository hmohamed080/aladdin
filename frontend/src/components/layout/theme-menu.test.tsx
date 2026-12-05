import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithI18n } from "@/test/render";

const setTheme = vi.fn<(theme: string) => Promise<void>>();

vi.mock("@/server/actions/preferences", () => ({
  setTheme: (theme: string) => setTheme(theme),
  setLocale: vi.fn(),
}));

const { ThemeMenu } = await import("./theme-menu");

const trigger = () => screen.getByTestId("theme-menu-trigger") as HTMLButtonElement;

beforeEach(() => {
  setTheme.mockReset();
  setTheme.mockResolvedValue(undefined);
  document.documentElement.className = "";
  document.documentElement.removeAttribute("data-theme-pref");
  vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ThemeMenu", () => {
  it("offers the three choices, applies the picked one and stores it", async () => {
    renderWithI18n(<ThemeMenu current="light" />);
    fireEvent.click(trigger());
    expect(screen.getAllByRole("menuitemradio")).toHaveLength(3);

    fireEvent.click(screen.getByTestId("header-theme-dark"));
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(setTheme).toHaveBeenCalledWith("dark");
    expect(screen.queryByTestId("theme-menu")).toBeNull();
    await waitFor(() => expect(trigger().disabled).toBe(false));

    fireEvent.click(trigger());
    expect(screen.getByTestId("header-theme-dark").getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByTestId("header-theme-system"));
    expect(setTheme).toHaveBeenLastCalledWith("system");
  });
});
