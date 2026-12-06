import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { demoHomeContent } from "@/features/marketplace/home/demo-content";
import { directionFor } from "@/lib/i18n/config";
import { I18nProvider } from "@/lib/i18n/provider";
import { fromMarketplaceHome } from "@/lib/site-content/marketplace-home";
import { fromAudience, fromLanding } from "@/lib/site-content/landing-content";
import { sitePageByKey } from "@/lib/site-content/pages";
import { saveSiteDraftAction } from "@/server/actions/site-content";
import { SiteContentEditor, type SitePageState } from "./editor";
import { blockList } from "./sections";

vi.mock("@/server/actions/site-content", () => ({
  saveSiteDraftAction: vi.fn(),
  publishSiteDraftAction: vi.fn(),
  discardSiteDraftAction: vi.fn(),
  restoreSiteVersionAction: vi.fn(),
  unpublishSitePageAction: vi.fn(),
}));

vi.mock("@/server/actions/site-media", () => ({
  listSiteMediaAction: vi.fn(async () => ({ ok: true, items: [], uploadEnabled: false })),
  deleteSiteMediaAction: vi.fn(),
}));

// the preview frame must not fetch a page inside the test DOM
(window as unknown as { happyDOM?: { settings: { disableIframePageLoading: boolean } } }).happyDOM!.settings.disableIframePageLoading = true;

const current = fromMarketplaceHome(demoHomeContent(new Date("2030-01-10T12:00:00Z")));
const empty: SitePageState = { draftVersion: 0, draft: null, published: null, versions: [], events: [], current };

const show = (state: SitePageState, canManage: boolean, locale: "ar" | "en", pageKey = "marketplace_home") =>
  render(
    <I18nProvider locale={locale} dir={directionFor(locale)}>
      <SiteContentEditor page={sitePageByKey(pageKey)!} state={state} canManage={canManage} categories={[{ key: "walls", name: "Walls" }]} />
    </I18nProvider>,
  );

describe("site content editor", () => {
  it("offers to start from the current design while nothing is published", () => {
    show(empty, true, "en");
    expect(screen.getByRole("button", { name: "Start editing from the current design" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Publish" })).toBeNull();
  });

  it.each(["ar", "en"] as const)("names every block, field and design control of a draft (%s)", (locale) => {
    const { container } = show({ ...empty, draftVersion: 1, draft: current }, true, locale);
    const list = screen.getByTestId("site-block-list");
    expect(list.children).toHaveLength(blockList(current).length);
    for (const id of blockList(current)) {
      fireEvent.click(within(screen.getByTestId(`site-block-${id}`)).getAllByRole("button")[0]!);
      const tabs = within(within(screen.getByTestId("site-inspector")).getAllByRole("group")[0]!).getAllByRole("button");
      expect(container.textContent).not.toContain("siteContent.");
      fireEvent.click(tabs[1]!);
      expect(container.textContent).not.toContain("siteContent.");
      fireEvent.click(tabs[0]!);
    }
  });

  it("fills an image path from the media library", () => {
    show({ ...empty, draftVersion: 1, draft: current }, true, "en");
    fireEvent.click(within(screen.getByTestId("site-block-campaign-hero")).getByRole("button", { name: "Main banner" }));
    const inspector = within(screen.getByTestId("site-inspector"));
    fireEvent.click(inspector.getAllByRole("button", { name: "Choose from the media library" })[0]!);
    const picture = inspector.getAllByRole("button", { name: /^Use this picture:/ })[0]!;
    fireEvent.click(picture);
    expect(inspector.queryByTestId("site-media-library")).toBeNull();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Save draft" }).disabled).toBe(false);
  });

  it("applies a page layout and a ready-made section, each as one undo step", () => {
    show({ ...empty, draftVersion: 1, draft: current }, true, "en");
    const save = () => screen.getByRole<HTMLButtonElement>("button", { name: "Save draft" });
    fireEvent.click(screen.getByRole("button", { name: "Minimal" }));
    expect(save().disabled).toBe(false);
    expect(within(screen.getByTestId("site-block-newsletter")).getByRole("button", { name: "Newsletter" }).className).toContain("line-through");
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(save().disabled).toBe(true);
    const before = screen.getByTestId("site-block-list").children.length;
    fireEvent.click(screen.getByRole("button", { name: "Discount banner, sand" }));
    expect(screen.getByTestId("site-block-list").children).toHaveLength(before + 1);
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getByTestId("site-block-list").children).toHaveLength(before);
  });

  it.each([["landing", fromLanding()], ["audience:companies", fromAudience("companies")]] as const)("edits %s as forms, named in both languages", (key, page) => {
    for (const locale of ["ar", "en"] as const) {
      const { container, unmount } = show({ ...empty, draftVersion: 1, draft: page, current: page }, true, locale, key);
      expect(screen.getByTestId("site-section-forms")).toBeTruthy();
      expect(screen.queryByTestId("site-block-list")).toBeNull();
      expect(container.textContent).not.toContain("siteContent.");
      unmount();
    }
  });

  it("changes a landing text, saves only then, and keeps the audience of a card fixed", () => {
    show({ ...empty, draftVersion: 1, draft: fromLanding(), current: fromLanding() }, true, "en", "landing");
    const save = () => screen.getByRole<HTMLButtonElement>("button", { name: "Save draft" });
    expect(save().disabled).toBe(true);
    const label = screen.getAllByRole<HTMLInputElement>("textbox").find((input) => input.value === "أقسام منصة علاء الدين")!;
    fireEvent.change(label, { target: { value: "أقسام المنصة" } });
    expect(save().disabled).toBe(false);
    const slug = screen.getAllByRole<HTMLInputElement>("textbox").find((input) => input.value === "individuals")!;
    expect(slug.disabled).toBe(true);
    // the five cards are one per audience: no adding or removing them
    const cards = screen.getAllByRole("group").find((g) => within(g).queryByText("Cards"))!;
    expect(within(cards).queryByRole("button", { name: "Add item" })).toBeNull();
    expect(within(cards).queryByRole("button", { name: "Remove item" })).toBeNull();
  });

  it("saves only after a change, and undo takes the change back", () => {
    show({ ...empty, draftVersion: 1, draft: current }, true, "en");
    const save = () => screen.getByRole<HTMLButtonElement>("button", { name: "Save draft" });
    expect(save().disabled).toBe(true);
    fireEvent.click(within(screen.getByTestId("site-block-shortcuts")).getByRole("button", { name: "Shortcuts" }));
    fireEvent.click(screen.getByRole("button", { name: "Hide: Shortcuts" }));
    expect(save().disabled).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(save().disabled).toBe(true);
  });

  it("keeps what was typed while a draft save was in flight when the saved copy comes back", async () => {
    const view = (state: SitePageState) => (
      <I18nProvider locale="en" dir={directionFor("en")}>
        <SiteContentEditor page={sitePageByKey("marketplace_home")!} state={state} canManage categories={[{ key: "walls", name: "Walls" }]} />
      </I18nProvider>
    );
    const { rerender } = render(view({ ...empty, draftVersion: 1, draft: current }));
    const hide = (name: string) => {
      fireEvent.click(within(screen.getByTestId(`site-block-${name}`)).getAllByRole("button")[0]!);
      fireEvent.click(screen.getByRole("button", { name: new RegExp(`^Hide: `) }));
    };
    let answer!: (r: { ok: boolean; code: string }) => void;
    vi.mocked(saveSiteDraftAction).mockReturnValueOnce(new Promise((resolve) => { answer = resolve as typeof answer; }) as never);
    hide("shortcuts");
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    const sent = vi.mocked(saveSiteDraftAction).mock.calls.at(-1)![1] as typeof current;
    hide("flash");
    // the server answers with the copy that was sent, while a newer edit is on screen
    rerender(view({ ...empty, draftVersion: 2, draft: sent }));
    await act(async () => answer({ ok: true, code: "siteContent.saved" }));
    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>("button", { name: "Save draft" }).disabled).toBe(false));
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Undo" }).disabled).toBe(false);
  });

  it("tells the admin that flash products refresh after the draft is saved", () => {
    show({ ...empty, draftVersion: 1, draft: current }, true, "en");
    fireEvent.click(within(screen.getByTestId("site-block-shortcuts")).getAllByRole("button")[0]!);
    expect(screen.queryByTestId("flash-hint")).toBeNull();
    fireEvent.click(within(screen.getByTestId("site-block-flash")).getAllByRole("button")[0]!);
    expect(screen.getByTestId("flash-hint").textContent).toContain("Save the draft");
  });

  it("gives a viewer no way to change anything", () => {
    show({ ...empty, draftVersion: 1, draft: current }, false, "en");
    expect(screen.queryByRole("button", { name: "Save draft" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Publish" })).toBeNull();
  });
});
