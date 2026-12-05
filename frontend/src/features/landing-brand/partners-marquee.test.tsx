import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PARTNER_BRANDS, type PartnerBrand } from "./landing-brand-content";
import { computeMarqueeMetrics, PartnersMarquee } from "./partners-marquee";

describe("computeMarqueeMetrics", () => {
  it("covers viewports from 360px to 2560px with zero gap while shifting one group width", () => {
    for (const viewport of [360, 768, 1280, 1920, 2560]) {
      for (const groupWidth of [260, 540, 960]) {
        const { repeatCount, durationSeconds } = computeMarqueeMetrics(viewport, groupWidth, 48);
        expect((repeatCount - 1) * groupWidth).toBeGreaterThanOrEqual(viewport);
        expect(durationSeconds).toBeGreaterThanOrEqual(6);
      }
    }
  });

  it("keeps speed proportional to group width regardless of viewport width", () => {
    const narrow = computeMarqueeMetrics(360, 480, 48);
    const ultrawide = computeMarqueeMetrics(2560, 480, 48);
    expect(narrow.durationSeconds).toBe(ultrawide.durationSeconds);
    expect(ultrawide.repeatCount).toBeGreaterThan(narrow.repeatCount);
  });
});

describe("PartnersMarquee", () => {
  const originalMatchMedia = window.matchMedia;
  const originalResizeObserver = window.ResizeObserver;

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    window.ResizeObserver = originalResizeObserver;
    vi.restoreAllMocks();
  });

  it("renders one accessible partner list and marks repeated copies aria-hidden", () => {
    const { container } = render(<PartnersMarquee partners={PARTNER_BRANDS} label="شركاؤنا في النجاح" dir="rtl" />);
    const region = screen.getByRole("region", { name: "شركاؤنا في النجاح" });
    const visibleLists = region.querySelectorAll("ul:not([aria-hidden='true'])");
    const cloneLists = region.querySelectorAll("ul[aria-hidden='true']");
    expect(visibleLists).toHaveLength(1);
    expect(visibleLists[0]?.querySelectorAll("li")).toHaveLength(PARTNER_BRANDS.length);
    expect(cloneLists.length).toBeGreaterThanOrEqual(1);
    expect(container.textContent).toContain("JOTUN");
    expect(container.textContent).toContain("PORCELANOSA");
  });

  it("measures widths, repeats enough copies for 2560px, and sets positive RTL / negative LTR shift", () => {
    let roCallback: ResizeObserverCallback | null = null;
    class MockResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        roCallback = cb;
      }
      observe() {}
      disconnect() {}
      unobserve() {}
    }
    window.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;

    const { container, rerender } = render(<PartnersMarquee partners={PARTNER_BRANDS} label="Partners" dir="rtl" />);
    const region = container.querySelector('[role="region"]') as HTMLElement;
    const firstGroup = region.querySelector("ul") as HTMLElement;

    vi.spyOn(region, "getBoundingClientRect").mockReturnValue({ width: 2560 } as DOMRect);
    vi.spyOn(firstGroup, "getBoundingClientRect").mockReturnValue({ width: 500 } as DOMRect);

    act(() => {
      roCallback?.([], {} as ResizeObserver);
    });

    expect(region.getAttribute("data-animated")).toBe("true");
    expect(region.style.getPropertyValue("--marquee-shift")).toBe("500px");
    expect(region.querySelectorAll("ul").length).toBeGreaterThanOrEqual(7);

    rerender(<PartnersMarquee partners={PARTNER_BRANDS} label="Partners" dir="ltr" />);
    act(() => {
      roCallback?.([], {} as ResizeObserver);
    });
    expect(region.style.getPropertyValue("--marquee-shift")).toBe("-500px");
  });

  it("switches to a static, non-duplicated responsive layout when prefers-reduced-motion matches", () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;

    const { container } = render(<PartnersMarquee partners={PARTNER_BRANDS} label="Partners" dir="rtl" />);
    const region = container.querySelector('[role="region"]') as HTMLElement;
    expect(region.getAttribute("data-reduced-motion")).toBe("true");
    expect(region.getAttribute("data-animated")).toBe("false");
    expect(region.querySelectorAll("ul")).toHaveLength(1);
  });

  it("falls back to partner text name when a logo image fails to load", () => {
    const withLogo: PartnerBrand[] = [
      { id: "jotun", name: "JOTUN", logoSrc: "/missing-logo.png", logoAlt: "JOTUN" },
    ];
    render(<PartnersMarquee partners={withLogo} label="Partners" dir="ltr" />);
    const imgs = screen.getAllByAltText("JOTUN");
    fireEvent.error(imgs[0]!);
    expect(screen.getAllByText("JOTUN").length).toBeGreaterThanOrEqual(1);
  });
});
