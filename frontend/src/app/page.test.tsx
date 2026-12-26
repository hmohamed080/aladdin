import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AUDIENCE_CARDS, HERO_ACCORDION } from "@/features/landing/brand/landing-sections";
import RootPage from "./page";

const state = vi.hoisted(() => ({ site: { hero: null, cards: null } as { hero: unknown; cards: unknown }, open: false, ordering: false, signedIn: false, items: [] as unknown[], locale: undefined as string | undefined, device: null as string | null }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (state.locale ? { value: state.locale } : undefined) }), headers: async () => ({ get: (name: string) => (name === "x-aladdin-device" ? state.device : null) }) }));
vi.mock("@/lib/preferences/client", () => ({ setLocale: vi.fn(), setTheme: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/server/auth/session", () => ({ getSessionIdentity: async () => (state.signedIn ? { id: "u1" } : null) }));
vi.mock("@/lib/env", () => ({ isMarketplacePreviewEnabled: () => state.open, isMarketplaceDemoEnabled: () => false, isMarketplaceOrderingEnabled: () => state.ordering }));
// client components read the flags from this zod-free module (it keeps zod out of the Landing bundle)
vi.mock("@/lib/env/public-flags", () => ({ isMarketplacePreviewEnabled: () => state.open, isMarketplaceDemoEnabled: () => false, isMarketplaceOrderingEnabled: () => state.ordering }));
vi.mock("@/server/queries/marketplace-public", () => ({ loadPublicCatalogPage: async () => ({ items: state.items }), loadPublicFacets: async () => ({ categories: [] }) }));
vi.mock("@/server/queries/marketplace-home", () => ({ headerCategories: () => [] }));
// the Marketplace's cart and viewer providers read the session and the database; the page only needs their children
vi.mock("@/app/market/layout", () => ({ default: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }), usePathname: () => "/" }));
vi.mock("@/server/queries/site-pages", () => ({ loadLandingSite: async () => state.site }));
vi.mock("@/server/media/marketplace-public-images", () => ({ marketplacePublicImageUrls: async () => ({}) }));
vi.mock("@/lib/supabase/server", () => ({ getServerSupabase: async () => ({}) }));
vi.mock("next/font/local", () => ({ default: () => ({ variable: "font-var", className: "font-cls" }) }));

describe("homepage: one canonical Landing", () => {
  it("renders the brand Landing sections in Arabic by default, with a switch to English", async () => {
    const { container } = render(await RootPage({ searchParams: Promise.resolve({}) }));
    for (const id of ["top", "roles", "services", "market", "how", "why", "experience", "faq", "footer"]) {
      expect(container.querySelector(`#${id}`), id).not.toBeNull();
    }
    expect(screen.getAllByRole("heading", { level: 1 })[0]).toHaveTextContent("علاء الدين");
    expect(container.querySelector("#top")).toHaveAttribute("dir", "rtl");
    expect(screen.getAllByRole("button", { name: "Switch to English" }).length).toBeGreaterThan(0);
  });

  it("renders the page in English, left to right, when the visitor chose English", async () => {
    state.locale = "en";
    const { container } = render(await RootPage({ searchParams: Promise.resolve({}) }));
    expect(container.querySelector("#top")).toHaveAttribute("dir", "ltr");
    expect(screen.getAllByRole("link", { name: "Market" })[0]).toHaveAttribute("href", "/market");
    expect(screen.getAllByRole("link", { name: "Data deletion" })[0]).toHaveAttribute("href", "/legal/data-deletion");
    // No Arabic is left on the page, apart from the switch back to Arabic and the Arabic half of the logo's name.
    const copy = container.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('[data-testid="landing-language"]').forEach((el) => el.remove());
    expect(copy.textContent).not.toMatch(/[\u0600-\u06FF]/);
    state.locale = undefined;
  });

  it("renders only the phone layout for a phone, with nothing hiding it", async () => {
    state.device = "mobile";
    const { container } = render(await RootPage({ searchParams: Promise.resolve({}) }));
    state.device = null;
    expect(container.querySelector("#m-top")).not.toBeNull();
    expect(container.querySelector("#roles")).toBeNull();
    expect(container.querySelector("footer#footer")).toBeNull();
    expect(container.querySelector("#m-footer")).not.toBeNull();
    expect(container.querySelector("main")).not.toBeNull();
    expect(container.innerHTML).not.toMatch(/onlyDesktop|onlyMobile/);
  });

  it("renders only the desktop layout for a computer, with one accordion", async () => {
    state.device = "desktop";
    const { container } = render(await RootPage({ searchParams: Promise.resolve({}) }));
    state.device = null;
    expect(container.querySelector("#roles")).not.toBeNull();
    expect(container.querySelector("#m-top")).toBeNull();
    expect(container.querySelector("#m-footer")).toBeNull();
    const headers = [...container.querySelectorAll("button[aria-expanded][aria-controls]")].filter((el) => el.id.includes("-h"));
    expect(headers.length).toBe(5);
  });

  it("ignores a device value it does not know and renders both layouts", async () => {
    state.device = "tablet";
    const { container } = render(await RootPage({ searchParams: Promise.resolve({}) }));
    state.device = null;
    expect(container.querySelector("#roles")).not.toBeNull();
    expect(container.querySelector("#m-top")).not.toBeNull();
  });

  it("hero is a five-panel accordion with exactly one panel open", async () => {
    const { container } = render(await RootPage({ searchParams: Promise.resolve({}) }));
    const headers = [...container.querySelectorAll('button[aria-expanded][aria-controls]')].filter((el) => el.id.includes("-h"));
    // Desktop and mobile trees each render one accordion of five panels.
    expect(headers.length).toBe(10);
    expect(headers.filter((el) => el.getAttribute("aria-expanded") === "true").length).toBe(2);
  });

  it("shows the published hero and audience cards in Arabic, and keeps the English copy as shipped", async () => {
    state.site = {
      hero: { ...HERO_ACCORDION, panels: HERO_ACCORDION.panels.map((p, i) => (i === 0 ? { ...p, title: "عنوان منشور" } : p)) },
      cards: AUDIENCE_CARDS.map((c, i) => (i === 0 ? { ...c, title: "كارت منشور" } : c)),
    };
    const ar = render(await RootPage({ searchParams: Promise.resolve({}) }));
    expect(ar.container.textContent).toContain("عنوان منشور");
    expect(ar.container.textContent).toContain("كارت منشور");
    ar.unmount();
    state.locale = "en";
    const en = render(await RootPage({ searchParams: Promise.resolve({}) }));
    expect(en.container.textContent).not.toContain("عنوان منشور");
    state.locale = undefined;
    state.site = { hero: null, cards: null };
  });

  it("shows five audience cards that open their own pages, not registration", async () => {
    const { container } = render(await RootPage({ searchParams: Promise.resolve({}) }));
    const hrefs = [...container.querySelectorAll("#roles a[href^='/for/']")].map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual(["/for/companies", "/for/showrooms", "/for/designers-engineers", "/for/professionals", "/for/individuals"]);
  });

  it("Marketplace closed: sample cards, no cart, and the store link points at /market", async () => {
    state.open = false;
    const { container } = render(await RootPage({ searchParams: Promise.resolve({}) }));
    expect(container.querySelector('a[href="/market/cart"]')).toBeNull();
    expect(screen.getAllByRole("link", { name: "المتجر" })[0]).toHaveAttribute("href", "/market");
    expect(container.querySelector('a[href="/marketplace"]')).toBeNull();
  });

  it("Marketplace open but browse-only: real products, no cart link", async () => {
    state.open = true;
    state.items = [{ slug: "oak-panel", name_ar: "لوح بلوط", name_en: "Oak panel", seller_name: "معرض النيل", image_id: null, from_price_egp: "1200", variant_count: 1, in_stock: true, cart_sku: "OAK-1", product_type_key: "panels" }];
    const { container } = render(await RootPage({ searchParams: Promise.resolve({}) }));
    expect(container.querySelector('a[href="/market/cart"]')).toBeNull();
    expect(container.querySelector('a[href="/market/panels/oak-panel/p"]')).not.toBeNull();
    state.open = false;
    state.items = [];
  });

  it("Marketplace open with ordering on: the header shows the cart and real products replace the samples", async () => {
    state.open = true;
    state.ordering = true;
    state.items = [{ slug: "oak-panel", name_ar: "لوح بلوط", name_en: "Oak panel", seller_name: "معرض النيل", image_id: null, from_price_egp: "1200", variant_count: 1, in_stock: true, cart_sku: "OAK-1", product_type_key: "panels" }];
    const { container } = render(await RootPage({ searchParams: Promise.resolve({}) }));
    expect(container.querySelector('a[href="/market/cart"]')).not.toBeNull();
    expect(container.querySelector('a[href="/market/panels/oak-panel/p"]')).not.toBeNull();
    expect(container.textContent).toContain("لوح بلوط");
    state.open = false;
    state.ordering = false;
    state.items = [];
  });

  it("offers sign-in and sign-up in the header to a guest only", async () => {
    const guest = render(await RootPage({ searchParams: Promise.resolve({}) }));
    expect(guest.container.querySelector('header a[href="/auth/sign-in"]')).not.toBeNull();
    expect(guest.container.querySelector('header a[href="/home"]')).toBeNull();
    guest.unmount();
    state.signedIn = true;
    const { container } = render(await RootPage({ searchParams: Promise.resolve({}) }));
    expect(container.querySelector('header a[href="/auth/sign-in"]')).toBeNull();
    await vi.waitFor(() => expect(container.querySelector('header a[href="/home/profile"]')).not.toBeNull());
    expect(container.querySelector('a[href="/market/orders"]')).toBeNull();
    state.signedIn = false;
  });

  it("offers a signed-in visitor their account instead of creating one, anywhere on the page", async () => {
    const guest = render(await RootPage({ searchParams: Promise.resolve({}) }));
    expect(guest.container.querySelector('a[href^="/auth/sign-up"]')).not.toBeNull();
    guest.unmount();
    state.signedIn = true;
    const { container } = render(await RootPage({ searchParams: Promise.resolve({}) }));
    expect(container.querySelector('a[href^="/auth/sign-up"]')).toBeNull();
    // The "how it works" steps still describe signing up; no link or button may offer it.
    expect([...container.querySelectorAll("a, button")].filter((el) => el.textContent?.includes("أنشئ حساب"))).toEqual([]);
    state.signedIn = false;
  });
});
