// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { readAnalyticsConsent, setAnalyticsConsent } from "./consent";

describe("readAnalyticsConsent", () => {
  it.each([
    ["", null],
    ["theme=dark", null],
    ["aladdin_analytics_consent=granted", "granted"],
    ["theme=dark; aladdin_analytics_consent=denied; x=1", "denied"],
    ["aladdin_analytics_consent=maybe", null],
  ])("%j -> %s", (header, expected) => {
    expect(readAnalyticsConsent(header)).toBe(expected);
  });
});

describe("setAnalyticsConsent", () => {
  afterEach(() => {
    delete (window as { __aladdinAnalyticsConsent?: unknown }).__aladdinAnalyticsConsent;
  });

  it("returns false when the loader is not on the page", () => {
    expect(setAnalyticsConsent("granted")).toBe(false);
  });

  it("forwards the value to the loader hook", () => {
    const hook = vi.fn();
    window.__aladdinAnalyticsConsent = hook;
    expect(setAnalyticsConsent("denied")).toBe(true);
    expect(hook).toHaveBeenCalledWith("denied");
  });
});
