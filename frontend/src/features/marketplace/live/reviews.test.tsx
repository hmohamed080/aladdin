import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/lib/i18n/provider";
import { ReviewPrompt } from "../orders/review-prompt";
import { ProductCard } from "./product-card";
import type { PendingReview, PublicCard, PublicReviews } from "./public-contract";
import { compactCount } from "./rating";
import { ReviewsSection } from "./reviews-section";

const submit = vi.fn();
vi.mock("@/server/actions/marketplace-reviews", () => ({ submitReviewAction: (...a: unknown[]) => submit(...a) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }), usePathname: () => "/market" }));

const en = (node: React.ReactNode) => render(<I18nProvider locale="en" dir="ltr">{node}</I18nProvider>);
const ar = (node: React.ReactNode) => render(<I18nProvider locale="ar" dir="rtl">{node}</I18nProvider>);

const card = (patch: Partial<PublicCard> = {}): PublicCard => ({
  slug: "p", name_ar: "ورق حائط", name_en: "Wallpaper", brand: null, product_type_key: "w", product_type_name_ar: "ورق", product_type_name_en: "Wallpaper type",
  category_key: "c", category_name_ar: "قسم", category_name_en: "Category", seller_name: "Nile", seller_slug: "nile", seller_official: false,
  from_price_egp: 450, in_stock: true, stock_left: null, free_shipping: false, variant_count: 1, cart_sku: "S-1", image_id: null, colors: [], ...patch,
});

const reviews: PublicReviews = {
  average: 4.5, count: 4, distribution: { "1": 0, "2": 0, "3": 1, "4": 0, "5": 3 },
  items: [{ id: "r1", rating: 5, title: "Great", body: "Looks lovely", created_at: "2026-12-01T10:00:00Z", buyer: "Mona", verified: true }],
};

describe("ratings on cards", () => {
  it("shows ★ average (count) once somebody rated, and nothing before", () => {
    const { unmount } = en(<ProductCard item={card({ rating_avg: 4.7, rating_count: 20600 })} locale="en" />);
    expect(screen.getByRole("img", { name: "Rated 4.7 out of 5 (20.6K ratings)" })).toBeInTheDocument();
    unmount();
    en(<ProductCard item={card({ rating_avg: null, rating_count: 0 })} locale="en" />);
    expect(screen.queryByRole("img", { name: /Rated/ })).toBeNull();
  });
  it("keeps counts short", () => {
    expect(compactCount(950, "en")).toBe("950");
    expect(compactCount(1200, "en")).toBe("1.2K");
    expect(compactCount(1200, "ar")).toBe("1.2 ألف");
  });
});

describe("ReviewsSection", () => {
  it("shows the average, the distribution and each review with its verified mark", () => {
    en(<ReviewsSection id="x" reviews={reviews} locale="en" />);
    expect(screen.getByText("Based on 4 ratings")).toBeInTheDocument();
    expect(screen.getByText("Mona")).toBeInTheDocument();
    expect(screen.getByText("Verified purchase")).toBeInTheDocument();
    expect(screen.getByText("Looks lovely")).toBeInTheDocument();
  });
  it("says there are no reviews yet, in Arabic too", () => {
    ar(<ReviewsSection id="x" reviews={null} locale="ar" />);
    expect(screen.getByText(/لا توجد تقييمات بعد/)).toBeInTheDocument();
  });
});

describe("ReviewPrompt", () => {
  const items: PendingReview[] = [{ order_id: "o1", order_number: "MP-1", slug: "p", name_ar: "ورق", name_en: "Wallpaper", image_id: null }];
  beforeEach(() => { submit.mockReset(); window.localStorage.clear(); });

  it("asks for stars first, then sends the rating with the comment", async () => {
    submit.mockResolvedValue({ ok: true });
    en(<ReviewPrompt orderId="o1" items={items} />);
    fireEvent.click(await screen.findByRole("button", { name: "Submit rating" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Choose the number of stars first.");
    fireEvent.click(screen.getByRole("radio", { name: "4 out of 5" }));
    fireEvent.change(screen.getByPlaceholderText(/What did you think/), { target: { value: "Nice" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit rating" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Thank you"));
    expect(submit).toHaveBeenCalledWith({ slug: "p", rating: 4, body: "Nice" });
  });

  it("can be skipped, and stays hidden for that order afterwards", async () => {
    const { unmount } = en(<ReviewPrompt orderId="o1" items={items} />);
    fireEvent.click(await screen.findByRole("button", { name: "Skip" }));
    expect(screen.queryByTestId("review-prompt")).toBeNull();
    expect(submit).not.toHaveBeenCalled();
    unmount();
    en(<ReviewPrompt orderId="o1" items={items} />);
    await waitFor(() => expect(screen.queryByTestId("review-prompt")).toBeNull());
  });

  it("shows nothing when there is nothing to rate", () => {
    en(<ReviewPrompt orderId="o1" items={[]} />);
    expect(screen.queryByTestId("review-prompt")).toBeNull();
  });
});
