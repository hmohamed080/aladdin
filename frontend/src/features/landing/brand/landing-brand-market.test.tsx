import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/lib/i18n/provider";
import type { PublicCard } from "../../marketplace/live/public-contract";
import { LandingBrandMarket } from "./landing-brand-market";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }), usePathname: () => "/" }));

const item: PublicCard = {
  slug: "p", name_ar: "تسلا", name_en: "Tesla", brand: null, product_type_key: "wallpaper", product_type_name_ar: "ورق حائط", product_type_name_en: "Wallpaper",
  category_key: "c", category_name_ar: "قسم", category_name_en: "Category", seller_name: "Nile Interiors", seller_slug: "nile", seller_official: true,
  from_price_egp: 1400, in_stock: true, stock_left: null, free_shipping: false, variant_count: 1, cart_sku: "S-1", image_id: null, colors: [],
  delivery: { status: "needs_area", configured: true, min_days: 2, max_days: 6, fee_egp: null, pickup_available: false },
};

describe("LandingBrandMarket with live products", () => {
  it("shows the store's own product card: official mark, rating line, type, estimate and the wishlist heart", () => {
    render(<I18nProvider locale="ar" dir="rtl"><LandingBrandMarket live={[item]} categories={[{ key: "wallpaper", label: { ar: "ورق حائط", en: "Wallpaper" }, href: "/market/wallpaper", image: "" }]} locale="ar" /></I18nProvider>);
    expect(screen.getByRole("article")).toBeInTheDocument();
    expect(screen.getByText("المتجر الرسمي")).toBeInTheDocument();
    expect(screen.getByText("لا توجد تقييمات بعد")).toBeInTheDocument();
    expect(screen.getByText("ورق حائط", { selector: "p" })).toBeInTheDocument();
    expect(screen.getByText(/يصلك خلال/)).toBeInTheDocument();
    // the store row's own arrows
    expect(screen.getByRole("button", { name: "السابق" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "التالي" })).toBeInTheDocument();
    // the Marketplace category strip instead of the old filter chips
    expect(screen.getByRole("link", { name: "ورق حائط" })).toHaveAttribute("href", "/market/wallpaper");
    expect(screen.queryByRole("button", { name: "الكل" })).toBeNull();
    expect(screen.queryByText("Nile Interiors", { exact: false })).toBeNull();
  });
});
