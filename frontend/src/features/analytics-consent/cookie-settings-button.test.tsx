import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { renderWithI18n } from "@/test/render";
import { CookieSettingsButton } from "./cookie-settings-button";

function clearCookie() {
  document.cookie = "aladdin_analytics_consent=; Path=/; Max-Age=0";
}

describe("CookieSettingsButton", () => {
  let hook: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    clearCookie();
    hook = vi.fn((value: string) => {
      document.cookie = `aladdin_analytics_consent=${value}; Path=/`;
    });
    window.__aladdinAnalyticsConsent = hook;
  });
  afterEach(() => {
    cleanup();
    delete window.__aladdinAnalyticsConsent;
    clearCookie();
  });

  it("renders nothing when the loader is not on the page", () => {
    delete window.__aladdinAnalyticsConsent;
    renderWithI18n(<CookieSettingsButton />, "en");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("says no choice was made yet and offers to turn it on", () => {
    renderWithI18n(<CookieSettingsButton />, "en");
    expect(screen.getByText(/Not chosen yet/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Turn on" }));
    expect(hook).toHaveBeenCalledWith("granted");
    expect(screen.getByText(/On$/)).toBeInTheDocument();
  });

  it("shows on and switches it off", () => {
    document.cookie = "aladdin_analytics_consent=granted; Path=/";
    renderWithI18n(<CookieSettingsButton />, "en");
    fireEvent.click(screen.getByRole("button", { name: "Turn off" }));
    expect(hook).toHaveBeenCalledWith("denied");
    expect(screen.getByText(/Off$/)).toBeInTheDocument();
  });

  it("is available in Arabic", () => {
    document.cookie = "aladdin_analytics_consent=denied; Path=/";
    renderWithI18n(<CookieSettingsButton />, "ar");
    expect(screen.getByRole("button", { name: "تفعيل" })).toBeInTheDocument();
  });
});
