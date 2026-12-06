import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { directionFor } from "@/lib/i18n/config";
import { I18nProvider } from "@/lib/i18n/provider";
import { createTranslator } from "@/lib/i18n/translate";
import { MediaLibrary, searchMedia } from "./media-library";
import { PagesList } from "./pages-list";

const wrap = (node: React.ReactNode, locale: "ar" | "en" = "en") => render(<I18nProvider locale={locale} dir={directionFor(locale)}>{node}</I18nProvider>);

describe("searchMedia", () => {
  const library = ["/preview/landing/marketplace/cornice-1.webp", "/demo/products/glass-panel.svg", "/brand/aladdin-logo.png"];
  it("matches every word, ignoring case", () => {
    expect(searchMedia("GLASS panel", library)).toEqual(["/demo/products/glass-panel.svg"]);
    expect(searchMedia("landing webp", library)).toEqual(["/preview/landing/marketplace/cornice-1.webp"]);
    expect(searchMedia("", library)).toEqual(library);
    expect(searchMedia("nothing here", library)).toEqual([]);
  });
});

describe("MediaLibrary", () => {
  it("hands back the picture that was clicked", () => {
    const onPick = vi.fn();
    wrap(<MediaLibrary onPick={onPick} />);
    fireEvent.change(screen.getByRole("searchbox", { name: "Search pictures" }), { target: { value: "aladdin-logo" } });
    fireEvent.click(screen.getAllByRole("button", { name: /^Use this picture: aladdin-logo/ })[0]!);
    expect(onPick).toHaveBeenCalledWith(expect.stringMatching(/aladdin-logo/));
  });

  it("says so when nothing matches, in both languages", () => {
    const { unmount } = wrap(<MediaLibrary />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzzz-no-such-picture" } });
    expect(screen.getByText("No picture matches.")).toBeTruthy();
    unmount();
    wrap(<MediaLibrary />, "ar");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzzz-no-such-picture" } });
    expect(screen.getByText("مفيش صورة مطابقة.")).toBeTruthy();
  });
});

describe("PagesList", () => {
  it("shows each page's status and opens every page in the builder", () => {
    const t = createTranslator("en");
    const { container } = render(
      <PagesList locale="en" t={t} statuses={{ marketplace_home: { hasDraft: true, publishedNumber: 3, publishedAt: "2030-01-10T12:00:00Z", draftUpdatedAt: null }, landing: { hasDraft: false, publishedNumber: null, publishedAt: null, draftUpdatedAt: null } }} />,
    );
    expect(container.textContent).not.toContain("siteContent.");
    const home = screen.getByTestId("site-page-marketplace_home");
    expect(home.textContent).toContain("Published · Version 3");
    expect(home.textContent).toContain("Unpublished draft");
    expect(screen.getByRole("link", { name: "Open in the builder: Marketplace home" }).getAttribute("href")).toBe("/admin/site-content/marketplace-home");
    expect(screen.getByTestId("site-page-landing").textContent).toContain("Built-in design");
    expect(screen.getByRole("link", { name: "Open in the builder: Landing page" }).getAttribute("href")).toBe("/admin/site-content/landing");
    expect(screen.getAllByRole("link", { name: /^Open in the builder/ })).toHaveLength(7);
  });
});
