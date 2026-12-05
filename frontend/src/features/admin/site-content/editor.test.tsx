import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { demoHomeContent } from "@/features/marketplace/home/demo-content";
import { directionFor } from "@/lib/i18n/config";
import { I18nProvider } from "@/lib/i18n/provider";
import { fromMarketplaceHome } from "@/lib/site-content/marketplace-home";
import { SiteContentEditor, type SitePageState } from "./editor";

vi.mock("@/server/actions/site-content", () => ({
  saveSiteDraftAction: vi.fn(),
  publishSiteDraftAction: vi.fn(),
  discardSiteDraftAction: vi.fn(),
  restoreSiteVersionAction: vi.fn(),
  unpublishSitePageAction: vi.fn(),
}));

// the preview frame must not fetch a page inside the test DOM
(window as unknown as { happyDOM?: { settings: { disableIframePageLoading: boolean } } }).happyDOM!.settings.disableIframePageLoading = true;

const current = fromMarketplaceHome(demoHomeContent(new Date("2030-01-10T12:00:00Z")));
const empty: SitePageState = { draftVersion: 0, draft: null, published: null, versions: [], events: [], current };

const show = (state: SitePageState, canManage: boolean, locale: "ar" | "en") =>
  render(
    <I18nProvider locale={locale} dir={directionFor(locale)}>
      <SiteContentEditor state={state} canManage={canManage} categories={[{ key: "walls", name: "Walls" }]} />
    </I18nProvider>,
  );

describe("site content editor", () => {
  it("offers to start from the current design while nothing is published", () => {
    show(empty, true, "en");
    expect(screen.getByRole("button", { name: "Start editing from the current design" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Publish" })).toBeNull();
  });

  it.each(["ar", "en"] as const)("names every section and field of a draft (%s)", (locale) => {
    const { container } = show({ ...empty, draftVersion: 1, draft: current }, true, locale);
    expect(container.querySelectorAll("details")).toHaveLength(current.sections.length);
    expect(container.textContent).not.toContain("siteContent.");
  });

  it("gives a viewer no way to change anything", () => {
    show({ ...empty, draftVersion: 1, draft: current }, false, "en");
    expect(screen.queryByRole("button", { name: "Save draft" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Publish" })).toBeNull();
  });
});
