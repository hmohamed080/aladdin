import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/lib/i18n/provider";
import { ClosedState } from "./closed-state";
import { termsForPrice } from "./delivery-model";
import { ProductCard } from "./product-card";
import { SellerStorefront } from "./seller-storefront";
import type { DeliveryTerms, PublicCard } from "./public-contract";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh }), usePathname: () => "/market/products/p" }));

const card = (patch: Partial<PublicCard> = {}): PublicCard => ({
  slug: "p", name_ar: "ورق حائط", name_en: "Wallpaper", brand: null, product_type_key: "wallpaper", product_type_name_ar: "ورق", product_type_name_en: "Wallpaper type",
  category_key: "c", category_name_ar: "قسم", category_name_en: "Category", seller_name: "Nile Interiors", seller_slug: "nile", seller_official: true,
  from_price_egp: 450, in_stock: true, stock_left: 2, free_shipping: true, variant_count: 1, cart_sku: "S-1", image_id: null, colors: [],
  delivery: { status: "needs_area", configured: true, min_days: 3, max_days: 7, fee_egp: null, pickup_available: true }, ...patch,
});

const terms = (patch: Partial<DeliveryTerms> = {}): DeliveryTerms => ({
  configured: true, status: "available", fee_egp: 80, fee_min_egp: null, fee_max_egp: null, prep_days: 2, min_days: 3, max_days: 4,
  earliest: "2026-11-26", latest: "2026-11-27", free_min_egp: 1000,
  next_day: { fee_egp: 60, arrival: "2026-11-24" }, pickup_available: true, pickup_instructions: "Ask for the front desk", free_shipping: false, free_reason: null,
  product_free: false, ...patch,
});

const en = (node: React.ReactNode) => render(<I18nProvider locale="en" dir="ltr">{node}</I18nProvider>);
const ar = (node: React.ReactNode) => render(<I18nProvider locale="ar" dir="rtl">{node}</I18nProvider>);

describe("ProductCard", () => {
  it("shows the Official Store mark but not the showroom name, plus free shipping and 'Only N left' in place of the estimate", () => {
    en(<ProductCard item={card()} locale="en" />);
    expect(screen.queryByText("Nile Interiors")).toBeNull();
    expect(screen.getByText("Official Store")).toBeInTheDocument();
    expect(screen.queryByText(/Arrives/)).toBeNull();
    expect(screen.getByText("Free shipping")).toBeInTheDocument();
    expect(screen.getByText("Only 2 left in stock – order soon")).toBeInTheDocument();
  });

  it("shows one status line: the estimate, and not pickup beside it", () => {
    en(<ProductCard item={card({ stock_left: null })} locale="en" />);
    expect(screen.getByText("Arrives in 3–7 days")).toBeInTheDocument();
    expect(screen.queryByText(/pickup/i)).toBeNull();
  });

  it("has no in-stock label, no 'sold by' sentence and no contact element", () => {
    en(<ProductCard item={card()} locale="en" />);
    expect(screen.queryByText(/^In stock$/i)).toBeNull();
    expect(screen.queryByText(/sold by/i)).toBeNull();
    expect(screen.queryByText(/call|whatsapp|phone|contact/i)).toBeNull();
  });

  it("is quiet when nothing is known: no estimate, no badge, no low-stock line, no official mark", () => {
    en(<ProductCard item={card({ seller_official: false, stock_left: null, free_shipping: false, delivery: { status: "needs_area", configured: false, min_days: null, max_days: null, fee_egp: null, pickup_available: false } })} locale="en" />);
    expect(screen.queryByText("Official Store")).toBeNull();
    expect(screen.queryByText(/Arrives/)).toBeNull();
    expect(screen.queryByText("Free shipping")).toBeNull();
    expect(screen.queryByText(/left in stock/)).toBeNull();
  });

  it("says the showroom does not deliver there, and links the product with the chosen place", () => {
    en(<ProductCard item={card({ stock_left: null, delivery: { status: "not_available", configured: true, min_days: null, max_days: null, fee_egp: null, pickup_available: false } })} locale="en" place={{ gov: "cairo", area: "nasr-city" }} />);
    expect(screen.getByText("This showroom does not deliver to your area")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Wallpaper" })[0]).toHaveAttribute("href", "/market/wallpaper/p?gov=cairo&area=nasr-city");
  });

  it("renders in Arabic", () => {
    ar(<ProductCard item={card()} locale="ar" />);
    expect(screen.getByText("المتجر الرسمي")).toBeInTheDocument();
    expect(screen.getByText("متبقي 2 فقط في المخزون، اطلب قريبًا")).toBeInTheDocument();
    expect(screen.getByText("شحن مجاني")).toBeInTheDocument();
  });
});

describe("termsForPrice", () => {
  it("ships free once one unit reaches the threshold", () => {
    expect(termsForPrice(terms(), 1200).free_shipping).toBe(true);
    expect(termsForPrice(terms(), 450).free_shipping).toBe(false);
  });
});

describe("SellerStorefront and ClosedState", () => {
  it("lists the showroom's products with the Official Store mark and no contact element", () => {
    en(<SellerStorefront locale="en" seller={{ slug: "nile", name: "Nile Interiors", official: true, product_count: 1 }} page={{ total: 1, limit: 24, offset: 0, items: [card()] }} pageNo={1} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Nile Interiors");
    const head = screen.getByRole("banner");
    expect(within(head).getByText("Official Store")).toBeInTheDocument();
    expect(screen.queryByText(/call|whatsapp|phone|contact/i)).toBeNull();
  });

  it("shows the closed and the missing-showroom states", () => {
    const { unmount } = en(<ClosedState locale="en" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("The store is temporarily closed");
    unmount();
    en(<ClosedState locale="en" kind="seller_missing" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("This showroom is not available");
  });
});

describe("ProductCard photo flip", () => {
  const A = "11111111-1111-4111-8111-111111111111";
  const B = "22222222-2222-4222-8222-222222222222";
  const C = "33333333-3333-4333-8333-333333333333";
  const on = (container: HTMLElement) => [...container.querySelectorAll("img")].map((img) => img.className.includes("flipOn"));
  afterEach(() => vi.useRealTimers());

  it("has no arrows and loads one photo when the product has a single photo", () => {
    const { container } = en(<ProductCard item={card({ image_id: A, image_ids: [A] })} locale="en" />);
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
    expect(container.querySelectorAll("img")).toHaveLength(1);
  });

  it("flips by the arrows and loads the other photos only after the first interaction", () => {
    const { container } = en(<ProductCard item={card({ image_id: A, image_ids: [A, B, C] })} locale="en" />);
    expect(container.querySelectorAll("img")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(container.querySelectorAll("img")).toHaveLength(3);
    expect(on(container)).toEqual([false, true, false]);
    fireEvent.click(screen.getByRole("button", { name: "Previous" }));
    fireEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(on(container)).toEqual([false, false, true]);
  });

  it("flips by itself while a mouse is over the card and shows the cover again when it leaves", () => {
    vi.useFakeTimers();
    window.matchMedia = ((query: string) => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia;
    const { container } = en(<ProductCard item={card({ image_id: A, image_ids: [A, B] })} locale="en" />);
    const stage = container.querySelector("img")!.closest("a")!.parentElement!;
    fireEvent.pointerEnter(stage, { pointerType: "mouse" });
    act(() => { vi.advanceTimersByTime(1300); });
    expect(on(container)).toEqual([false, true]);
    act(() => { vi.advanceTimersByTime(1200); });
    expect(on(container)).toEqual([true, false]);
    act(() => { vi.advanceTimersByTime(1200); });
    fireEvent.pointerLeave(stage, { pointerType: "mouse" });
    expect(on(container)).toEqual([true, false]);
  });

  it("does not flip by itself for a touch pointer", () => {
    vi.useFakeTimers();
    const { container } = en(<ProductCard item={card({ image_id: A, image_ids: [A, B] })} locale="en" />);
    const stage = container.querySelector("img")!.closest("a")!.parentElement!;
    fireEvent.pointerEnter(stage, { pointerType: "touch" });
    act(() => { vi.advanceTimersByTime(5000); });
    expect(on(container)).toEqual([true]);
  });
});
