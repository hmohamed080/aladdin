import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { directionFor } from "@/lib/i18n/config";
import { I18nProvider } from "@/lib/i18n/provider";
import { createTranslator } from "@/lib/i18n/translate";
const actions = vi.hoisted(() => ({ list: vi.fn(), remove: vi.fn() }));
vi.mock("@/server/actions/site-media", () => ({ listSiteMediaAction: actions.list, deleteSiteMediaAction: actions.remove }));
import { MediaLibrary, searchMedia, searchUploaded } from "./media-library";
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

const ID = "0f3c9a52-1b7e-4d1a-9c3e-5a6b7c8d9e0f";
const ID2 = "1a3c9a52-1b7e-4d1a-9c3e-5a6b7c8d9e0f";
const item = (id: string, label: string | null, inUse = false) => ({ id, src: `/site-media/${id}.webp`, contentType: "image/webp", sizeBytes: 10, label, createdAt: "2030-01-01T00:00:00Z", inUse });
beforeEach(() => {
  vi.clearAllMocks();
  actions.list.mockResolvedValue({ ok: true, items: [], uploadEnabled: false });
});

describe("searchUploaded", () => {
  it("matches the name as well as the path", () => {
    const items = [item(ID, "Summer sale"), item(ID2, null)];
    expect(searchUploaded("summer", items)).toEqual([items[0]]);
    expect(searchUploaded("site-media", items)).toEqual(items);
  });
});

describe("MediaLibrary uploads", () => {
  it("lists uploaded pictures first, next to the bundled ones, and hands one back when clicked", async () => {
    actions.list.mockResolvedValue({ ok: true, items: [item(ID, "Summer sale")], uploadEnabled: true });
    const onPick = vi.fn();
    wrap(<MediaLibrary onPick={onPick} />);
    fireEvent.click(await screen.findByRole("button", { name: "Use this picture: Summer sale" }));
    expect(onPick).toHaveBeenCalledWith(`/site-media/${ID}.webp`);
    expect(screen.getByRole("button", { name: "Upload a picture" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /^Use this picture: aladdin-logo/ }).length).toBeGreaterThan(0);
  });

  it("offers no upload or delete to an admin who may only view, but still lists and copies the pictures", async () => {
    actions.list.mockResolvedValue({ ok: true, items: [item(ID, "Summer sale"), item(ID2, "Used one", true)], uploadEnabled: true });
    wrap(<MediaLibrary canManage={false} />);
    expect(await screen.findByRole("button", { name: "Copy path: Summer sale" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Upload a picture" })).toBeNull();
    expect(screen.queryByTestId("site-media-upload")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Delete: / })).toBeNull();
    expect(screen.queryByText("Uploading is not switched on in this environment yet.")).toBeNull();
  });

  it("says uploading is off when the environment does not have it", async () => {
    wrap(<MediaLibrary />);
    await waitFor(() => expect(actions.list).toHaveBeenCalled());
    expect(screen.getByText("Uploading is not switched on in this environment yet.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Upload a picture" })).toBeNull();
  });

  it("refuses a wrong type or an oversized file in the browser, without sending anything", async () => {
    actions.list.mockResolvedValue({ ok: true, items: [], uploadEnabled: true });
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    wrap(<MediaLibrary />);
    const input = (await screen.findByLabelText("Upload a picture", { selector: "input" })) as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(["x"], "a.gif", { type: "image/gif" })] } });
    expect((await screen.findByRole("alert")).textContent).toBe("Only PNG, JPG and WebP pictures are accepted.");
    fireEvent.change(input, { target: { files: [new File([new Uint8Array(5 * 1024 * 1024 + 1)], "a.png", { type: "image/png" })] } });
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("The picture is larger than 5 MB."));
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("uploads a picture and shows it at the top of the library", async () => {
    actions.list.mockResolvedValue({ ok: true, items: [], uploadEnabled: true });
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ ok: true, item: item(ID, "Hero") }), { status: 200 }));
    wrap(<MediaLibrary />);
    const input = (await screen.findByLabelText("Upload a picture", { selector: "input" })) as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(["x"], "a.png", { type: "image/png" })] } });
    await screen.findByText("Picture uploaded.");
    expect(fetchSpy).toHaveBeenCalledWith("/api/admin/site-media", expect.objectContaining({ method: "POST" }));
    expect(screen.getByTestId("site-media-uploaded").textContent).toContain("Hero");
    fetchSpy.mockRestore();
  });

  it("shows the server's refusal in the language of the page", async () => {
    actions.list.mockResolvedValue({ ok: true, items: [], uploadEnabled: true });
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ ok: false, code: "siteContent.media.errors.invalid" }), { status: 422 }));
    wrap(<MediaLibrary />, "ar");
    const input = (await screen.findByLabelText("ارفع صورة", { selector: "input" })) as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(["x"], "a.png", { type: "image/png" })] } });
    expect((await screen.findByRole("alert")).textContent).toBe("الملف ده مش صورة سليمة.");
    fetchSpy.mockRestore();
  });

  it("offers delete only for a picture no page uses, and asks for a reason", async () => {
    actions.list.mockResolvedValue({ ok: true, items: [item(ID, "Used", true), item(ID2, "Spare")], uploadEnabled: true });
    actions.remove.mockResolvedValue({ ok: true, code: "siteContent.media.deleted" });
    wrap(<MediaLibrary />);
    await screen.findByText("Used");
    expect(screen.getAllByText("Used by a page")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Delete: Used" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Delete: Spare" }));
    const confirm = screen.getByRole("button", { name: "Delete this picture" }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Reason for deleting"), { target: { value: "not needed" } });
    fireEvent.click(confirm);
    await screen.findByText("Picture deleted.");
    expect(actions.remove).toHaveBeenCalledWith(ID2, "not needed");
    expect(screen.queryByText("Spare")).toBeNull();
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
