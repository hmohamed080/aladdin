import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { renderWithI18n } from "@/test/render";

vi.mock("next/navigation", () => ({ usePathname: () => "/legal/privacy" }));

import { AnalyticsConsentBanner } from "./analytics-consent-banner";
import { CookieSettingsButton } from "./cookie-settings-button";

const LABELS = { regionLabel: "Cookie preferences", message: "We use Google Analytics.", accept: "Accept", reject: "Reject", policy: "Privacy Policy" };
const clearCookie = () => {
  document.cookie = "aladdin_analytics_consent=; Path=/; Max-Age=0";
};

describe("banner and policy-page control share one state", () => {
  beforeEach(() => {
    clearCookie();
    window.__aladdinAnalyticsConsent = (value) => {
      document.cookie = `aladdin_analytics_consent=${value}; Path=/`;
    };
  });
  afterEach(() => {
    cleanup();
    delete window.__aladdinAnalyticsConsent;
    clearCookie();
  });

  function both() {
    renderWithI18n(
      <>
        <AnalyticsConsentBanner labels={LABELS} />
        <CookieSettingsButton />
      </>,
      "en",
    );
  }

  it("accepting in the banner turns the policy control to the withdrawal state", () => {
    both();
    expect(screen.getByText(/Not chosen yet/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(screen.getByRole("button", { name: "Turn off" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Cookie preferences" })).not.toBeInTheDocument();
  });

  it("choosing in the policy control closes the banner", () => {
    both();
    fireEvent.click(screen.getByRole("button", { name: "Turn on" }));
    expect(screen.queryByRole("region", { name: "Cookie preferences" })).not.toBeInTheDocument();
  });
});
