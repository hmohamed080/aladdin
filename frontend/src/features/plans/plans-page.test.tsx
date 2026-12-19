import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LandingBrand } from "@/features/landing/brand/landing-brand";
import { LandingBrandFooter } from "@/features/landing/brand/landing-brand-footer";
import { LandingBrandHeader } from "@/features/landing/brand/landing-brand-header";
import { LandingBrandMobileHeader } from "@/features/landing/brand/landing-brand-mobile-header";
import { MobileFooter } from "@/features/landing/brand/landing-brand-mobile";
import { brandContent } from "@/features/landing/brand/landing-brand-content";
import { landingMessages } from "@/features/landing/preview/landing-messages";
import { I18nMessagesProvider } from "@/lib/i18n/context";
import { plansFixture as doc } from "@/lib/plans/fixture";
import { PlansPage } from "./plans-page";

vi.mock("next/font/local", () => ({ default: () => ({ variable: "" }) }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }), usePathname: () => "/plans" }));

const page = (props: Partial<Parameters<typeof PlansPage>[0]> = {}) =>
  render(<PlansPage doc={doc} locale="ar" signedIn={false} {...props} />);
const row = (name: string) => screen.getByRole("rowheader", { name }).closest("tr")!;

describe("PlansPage", () => {
  it("says coming soon before the first publish", () => {
    page({ doc: null });
    expect(screen.getByText("قريبًا")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("opens sign-up from the available plan and disables a coming one", () => {
    page();
    const cards = screen.getByRole("list", { name: "الباقات" });
    expect(within(cards).getByRole("link", { name: "ابدأ الآن" })).toHaveAttribute("href", "/auth/sign-up");
    expect(within(cards).getByRole("button", { name: "قريبًا" })).toBeDisabled();
  });

  it("sends a signed-in visitor home", () => {
    page({ signedIn: true });
    expect(screen.getByRole("link", { name: "ابدأ الآن" })).toHaveAttribute("href", "/home");
    expect(screen.getByRole("link", { name: doc.page.cta.primary.ar })).toHaveAttribute("href", "/home");
  });

  it("leaves a hidden plan out of the cards and the columns", () => {
    page();
    expect(screen.queryByText("Aladdin Old")).not.toBeInTheDocument();
    expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["الميزة", "Aladdin Free", "Aladdin Plus"]);
    expect(row("عدد المنتجات المعروضة").querySelectorAll("td")).toHaveLength(2);
  });

  it("shows limits, unlimited and included or not, each with a name", () => {
    page();
    const count = row("عدد المنتجات المعروضة");
    expect(within(count).getByText("حتى 10")).toBeInTheDocument();
    expect(within(count).getByText("غير محدود")).toBeInTheDocument();
    const images = row("صور متعددة لكل منتج");
    expect(within(images).getByRole("img", { name: "غير متاحة" })).toHaveTextContent("—");
    expect(within(images).getByRole("img", { name: "متاحة" })).toBeInTheDocument();
    // a plan with no stored value does not include the feature
    expect(within(row("تقارير المبيعات")).getByRole("img", { name: "غير متاحة" })).toBeInTheDocument();
  });

  it("filters features by the search, keeping the group heading", () => {
    page();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "صور" } });
    expect(screen.getByRole("rowheader", { name: "صور متعددة لكل منتج" })).toBeInTheDocument();
    expect(screen.getByText("المنتجات")).toBeInTheDocument();
    expect(screen.queryByRole("rowheader", { name: "عدد المنتجات المعروضة" })).not.toBeInTheDocument();
    expect(screen.queryByText("التقارير")).not.toBeInTheDocument();
  });

  it("shows no table section when no feature is published", () => {
    page({ doc: { ...doc, groups: [] } });
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(screen.queryByText("لا توجد ميزة بهذا الاسم")).not.toBeInTheDocument();
  });

  it("says so when the search matches nothing", () => {
    page();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
    expect(screen.getByText("لا توجد ميزة بهذا الاسم")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("falls back to Arabic when a text has no English", () => {
    page({ locale: "en" });
    expect(screen.getByRole("heading", { level: 1, name: "Choose your plan" })).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: "تقارير المبيعات" })).toBeInTheDocument();
  });
});

describe("plans links in the landing chrome", () => {
  const inArabic = (node: React.ReactNode) =>
    render(<I18nMessagesProvider locale="ar" dir="rtl" messages={landingMessages("ar")}>{node}</I18nMessagesProvider>);
  const href = (name: string) => screen.getByRole("link", { name }).getAttribute("href");

  it("links the plans page from both footers of the landing page", () => {
    inArabic(<LandingBrand />);
    const links = screen.getAllByRole("link", { name: "الباقات والاشتراكات" });
    expect(links).toHaveLength(2);
    links.forEach((link) => expect(link).toHaveAttribute("href", "/plans"));
  });

  it("points section anchors back at the home page from /plans", () => {
    inArabic(<LandingBrandHeader homeHref="/" />);
    expect(href("المتجر")).toBe("/market");
    expect(href("عن علاء الدين")).toBe("/#why");
    expect(screen.getByRole("link", { name: "الرئيسية" })).not.toHaveAttribute("aria-current");
  });

  it("does the same in the mobile menu and both footers", () => {
    inArabic(
      <>
        <LandingBrandMobileHeader homeHref="/" />
        <LandingBrandFooter homeHref="/" />
        <MobileFooter homeHref="/" />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: brandContent.nav.menu }));
    const anchors = [...document.querySelectorAll("a")].map((a) => a.getAttribute("href")!).filter((h) => h.includes("#"));
    expect(anchors.length).toBeGreaterThan(5);
    expect(anchors.filter((h) => !h.startsWith("/#"))).toEqual([]);
  });
});
