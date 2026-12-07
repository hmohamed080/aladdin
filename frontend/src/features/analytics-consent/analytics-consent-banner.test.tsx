import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const pathname = vi.hoisted(() => ({ value: "/market" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.value }));

import { AnalyticsConsentBanner } from "./analytics-consent-banner";

const LABELS = { regionLabel: "Cookie preferences", message: "We use Google Analytics.", accept: "Accept", reject: "Reject", policy: "Privacy Policy" };

function clearCookie() {
  document.cookie = "aladdin_analytics_consent=; Path=/; Max-Age=0";
}

describe("AnalyticsConsentBanner", () => {
  let hook: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    pathname.value = "/market";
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

  it("asks on a public page when no choice was made", () => {
    render(<AnalyticsConsentBanner labels={LABELS} />);
    expect(screen.getByRole("region", { name: "Cookie preferences" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/legal/privacy");
  });

  it.each(["/admin/users", "/auth/invite/secret", "/market/checkout"])("does not show on %s", (path) => {
    pathname.value = path;
    render(<AnalyticsConsentBanner labels={LABELS} />);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it.each(["granted", "denied"])("does not show when the choice is already %s", (value) => {
    document.cookie = `aladdin_analytics_consent=${value}; Path=/`;
    render(<AnalyticsConsentBanner labels={LABELS} />);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("does not show when the loader is not on the page", () => {
    delete window.__aladdinAnalyticsConsent;
    render(<AnalyticsConsentBanner labels={LABELS} />);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("accepting records granted and closes the banner", () => {
    render(<AnalyticsConsentBanner labels={LABELS} />);
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(hook).toHaveBeenCalledWith("granted");
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("rejecting records denied and closes the banner", () => {
    render(<AnalyticsConsentBanner labels={LABELS} />);
    fireEvent.click(screen.getByRole("button", { name: "Reject" }));
    expect(hook).toHaveBeenCalledWith("denied");
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("gives accept and reject exactly the same styling", () => {
    render(<AnalyticsConsentBanner labels={LABELS} />);
    expect(screen.getByRole("button", { name: "Accept" }).className).toBe(screen.getByRole("button", { name: "Reject" }).className);
  });
});
