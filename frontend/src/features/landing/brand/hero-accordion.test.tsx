import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HeroAccordion } from "./hero-accordion";
import { HERO_ACCORDION, type HeroAccordionContent } from "./landing-sections";

vi.mock("next/image", () => ({ default: (props: { alt: string; src: string; unoptimized?: boolean }) => <span role="img" aria-label={props.alt} data-src={props.src} data-unoptimized={props.unoptimized ? "yes" : "no"} /> }));

const still: HeroAccordionContent = { ...HERO_ACCORDION, autoplay: false };
const headers = () => screen.getAllByRole("button").filter((b) => b.hasAttribute("aria-expanded"));

afterEach(() => vi.useRealTimers());

describe("hero accordion", () => {
  it("keeps exactly one panel open and switches on click", () => {
    render(<HeroAccordion content={still} />);
    expect(headers()).toHaveLength(5);
    expect(headers().filter((h) => h.getAttribute("aria-expanded") === "true")).toHaveLength(1);
    fireEvent.click(headers()[3]!);
    expect(headers()[3]).toHaveAttribute("aria-expanded", "true");
    expect(headers().filter((h) => h.getAttribute("aria-expanded") === "true")).toHaveLength(1);
  });

  it("opens the configured start panel", () => {
    render(<HeroAccordion content={{ ...still, startIndex: 2 }} />);
    expect(headers()[2]).toHaveAttribute("aria-expanded", "true");
  });

  it("moves between panels with the arrow keys", () => {
    render(<HeroAccordion content={still} />);
    fireEvent.keyDown(headers()[0]!, { key: "ArrowDown" });
    expect(headers()[1]).toHaveAttribute("aria-expanded", "true");
    fireEvent.keyDown(headers()[1]!, { key: "End" });
    expect(headers()[4]).toHaveAttribute("aria-expanded", "true");
  });

  it("closes the open panel on click only when collapsible", () => {
    const a = render(<HeroAccordion content={still} />);
    fireEvent.click(headers()[0]!);
    expect(headers()[0]).toHaveAttribute("aria-expanded", "true");
    a.unmount();
    render(<HeroAccordion content={{ ...still, collapsible: true }} />);
    fireEvent.click(headers()[0]!);
    expect(headers().filter((h) => h.getAttribute("aria-expanded") === "true")).toHaveLength(0);
  });

  it("opens when the mouse is anywhere on a panel, after the delay, and never on touch", () => {
    vi.useFakeTimers();
    render(<HeroAccordion content={{ ...still, hoverDelayMs: 200 }} />);
    const panel = headers()[2]!.closest("li")!;
    fireEvent.pointerEnter(panel, { pointerType: "touch" });
    act(() => { vi.advanceTimersByTime(500); });
    expect(headers()[2]).toHaveAttribute("aria-expanded", "false");
    fireEvent.pointerEnter(panel, { pointerType: "mouse" });
    act(() => { vi.advanceTimersByTime(100); });
    expect(headers()[2]).toHaveAttribute("aria-expanded", "false");
    act(() => { vi.advanceTimersByTime(150); });
    expect(headers()[2]).toHaveAttribute("aria-expanded", "true");
  });

  it("autoplays to the next panel with a pause control that stops it", () => {
    vi.useFakeTimers();
    render(<HeroAccordion content={{ ...HERO_ACCORDION, autoplayMs: 3000 }} />);
    act(() => { vi.advanceTimersByTime(3100); });
    expect(headers()[1]).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(screen.getAllByRole("button", { name: HERO_ACCORDION.pause })[0]!);
    act(() => { vi.advanceTimersByTime(10000); });
    expect(headers()[1]).toHaveAttribute("aria-expanded", "true");
    expect(screen.getAllByRole("button", { name: HERO_ACCORDION.play })).toHaveLength(5);
  });

  it("keeps counting after the pointer leaves the open panel, and holds while it is on it", () => {
    vi.useFakeTimers();
    render(<HeroAccordion content={{ ...HERO_ACCORDION, autoplayMs: 3000 }} />);
    const open = headers()[0]!.closest("li")!;
    fireEvent.pointerEnter(open, { pointerType: "mouse" });
    act(() => { vi.advanceTimersByTime(9000); });
    expect(headers()[0]).toHaveAttribute("aria-expanded", "true");
    fireEvent.pointerLeave(open, { pointerType: "mouse" });
    act(() => { vi.advanceTimersByTime(3100); });
    expect(headers()[1]).toHaveAttribute("aria-expanded", "true");
  });

  it("shows a timer control on every panel", () => {
    render(<HeroAccordion content={HERO_ACCORDION} />);
    expect(screen.getAllByRole("button", { name: HERO_ACCORDION.pause })).toHaveLength(5);
  });

  it("forces the vertical layout through its data attribute", () => {
    const { container } = render(<HeroAccordion content={{ ...still, layout: "vertical" }} />);
    expect(container.firstElementChild).toHaveAttribute("data-layout", "vertical");
  });

  it("renders an uploaded picture without the image optimizer, and a bundled one with it", () => {
    const panels = still.panels.map((p, i) => i === 0 ? { ...p, image: { src: "/site-media/0f3c9a52-1b7e-4d1a-9c3e-5a6b7c8d9e0f.webp", alt: "uploaded" } } : p);
    const { container } = render(<HeroAccordion content={{ ...still, panels, startIndex: 0 }} />);
    expect(container.querySelector('[data-src="/site-media/0f3c9a52-1b7e-4d1a-9c3e-5a6b7c8d9e0f.webp"]')).toHaveAttribute("data-unoptimized", "yes");
    expect(container.querySelector('[data-src="/landing-brand/role_company.jpg"]')).toHaveAttribute("data-unoptimized", "no");
  });
});
