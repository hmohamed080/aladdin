import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/lib/i18n/provider";
import { CartAddButton } from "./cart-add-button";
import { LIVE_CART_KEY } from "./live-cart-store";
import { ViewerContext, type Viewer } from "./viewer-context";

const wrap = (viewer: Viewer, node: ReactNode) => (
  <ViewerContext.Provider value={viewer}>
    <I18nProvider locale="en" dir="ltr">{node}</I18nProvider>
  </ViewerContext.Provider>
);

beforeEach(() => window.localStorage.clear());

describe("a showroom's own people cannot buy from it", () => {
  it("hides the add-to-cart button on a product of a showroom the viewer works for", () => {
    render(wrap({ signedIn: true, ownSellers: ["decore-store"] }, <CartAddButton slug="p-a" sku="A" inStock sellerSlug="decore-store" />));
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("hides it even when the product is out of stock or has several variants (no button of any kind)", () => {
    const viewer = { signedIn: true, ownSellers: ["decore-store"] };
    const { container, rerender } = render(wrap(viewer, <CartAddButton slug="p-a" sku="A" inStock={false} sellerSlug="decore-store" />));
    expect(container).toBeEmptyDOMElement();
    rerender(wrap(viewer, <CartAddButton slug="p-a" sku={null} inStock sellerSlug="decore-store" />));
    expect(container).toBeEmptyDOMElement();
  });

  it("shows it for another showroom's product, for a guest and when no showroom is known", () => {
    const own = { signedIn: true, ownSellers: ["decore-store"] };
    const { rerender } = render(wrap(own, <CartAddButton slug="p-a" sku="A" inStock sellerSlug="other-store" />));
    expect(screen.getByRole("button", { name: /Add to cart/ })).toBeInTheDocument();
    rerender(wrap({ signedIn: false, ownSellers: [] }, <CartAddButton slug="p-a" sku="A" inStock sellerSlug="decore-store" />));
    expect(screen.getByRole("button", { name: /Add to cart/ })).toBeInTheDocument();
    rerender(wrap(own, <CartAddButton slug="p-a" sku="A" inStock />));
    expect(screen.getByRole("button", { name: /Add to cart/ })).toBeInTheDocument();
  });
});

describe("the quick add (+) on a compact card", () => {
  const guest = { signedIn: false, ownSellers: [] };

  it("is an icon-only button that still has the words for screen readers, and adds the product", () => {
    render(wrap(guest, <CartAddButton slug="p-a" sku="A" inStock quick />));
    const button = screen.getByRole("button", { name: /Add to cart/ });
    expect(button.textContent?.trim()).toBe("Add to cart");
    expect(button.querySelector("svg")).not.toBeNull();
    fireEvent.click(button);
    expect(window.localStorage.getItem(LIVE_CART_KEY)).toContain('"p-a"');
  });

  // jsdom does not apply the style sheet, so the three faces are all in the DOM; `data-face` says which one is showing
  const face = (container: HTMLElement) => container.querySelector<HTMLElement>("[data-face]")?.dataset.face;

  it("turns into a stepper after the add, changes the count, removes at one, then folds into a cart mark", () => {
    vi.useFakeTimers();
    try {
      const { container } = render(wrap(guest, <CartAddButton slug="p-a" sku="A" inStock quick />));
      expect(face(container)).toBe("plus");
      fireEvent.click(screen.getByRole("button", { name: /Add to cart/ }));
      expect(face(container)).toBe("steps");
      expect(container.querySelector("[aria-live]")?.textContent).toBe("1");
      fireEvent.click(screen.getByRole("button", { name: "Increase quantity" }));
      expect(container.querySelector("[aria-live]")?.textContent).toBe("2");
      fireEvent.click(screen.getByRole("button", { name: "Decrease quantity" }));
      expect(container.querySelector("[aria-live]")?.textContent).toBe("1");
      // at one the left control removes the product and the plus comes back
      fireEvent.click(screen.getByRole("button", { name: "Remove from cart" }));
      expect(face(container)).toBe("plus");
      expect(window.localStorage.getItem(LIVE_CART_KEY) ?? "[]").not.toContain('"p-a"');

      fireEvent.click(screen.getByRole("button", { name: /Add to cart/ }));
      act(() => { vi.advanceTimersByTime(3000); });
      expect(face(container)).toBe("mark");
      expect(screen.getByRole("link", { name: /View cart \(1\)/ }).getAttribute("href")).toBe("/market/cart");
    } finally {
      vi.useRealTimers();
    }
  });

  it("opens the stepper again when the pointer rests on the cart mark, and folds back soon after it leaves", () => {
    vi.useFakeTimers();
    try {
      const { container } = render(wrap(guest, <CartAddButton slug="p-a" sku="A" inStock quick />));
      fireEvent.click(screen.getByRole("button", { name: /Add to cart/ }));
      act(() => { vi.advanceTimersByTime(3000); });
      expect(face(container)).toBe("mark");
      fireEvent.mouseEnter(screen.getByRole("link", { name: /View cart \(1\)/ }));
      expect(face(container)).toBe("steps");
      act(() => { vi.advanceTimersByTime(5000); });
      expect(face(container)).toBe("steps");
      fireEvent.mouseLeave(container.querySelector("[data-face]") as HTMLElement);
      act(() => { vi.advanceTimersByTime(1000); });
      expect(face(container)).toBe("mark");
    } finally {
      vi.useRealTimers();
    }
  });

  it("opens the product page when there are several variants, and is disabled when out of stock", () => {
    const { rerender } = render(wrap(guest, <CartAddButton slug="p-a" sku={null} inStock quick />));
    expect(screen.getByRole("link").getAttribute("href")).toBe("/market/products/p-a");
    rerender(wrap(guest, <CartAddButton slug="p-a" sku="A" inStock={false} quick />));
    expect(screen.getByRole("button")).toBeDisabled();
  });
});
