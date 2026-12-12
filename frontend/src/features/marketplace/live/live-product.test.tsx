import type { VideoPlayback } from "@/server/video/playback";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/lib/i18n/provider";
import { LiveProduct } from "./live-product";
import type { DeliveryTerms, PublicAttribute, PublicProduct } from "./public-contract";

const length = (value: number): PublicAttribute => ({
  key: "length", name_ar: "الطول", name_en: "Length", data_type: "measurement", unit_kind: "length", unit_ar: null, unit_en: null, value,
});

// A product-level `length` AND a variant-level `length` (e.g. demo-corner-trim-1) used to share one React key.
const product: PublicProduct = {
  slug: "demo-corner-trim-1", name_ar: "كورنيش", name_en: "Corner trim", description_ar: null, description_en: null, brand: null,
  product_type_key: "trim", product_type_name_ar: "كرانيش", product_type_name_en: "Trim",
  category_key: "c", category_name_ar: "قسم", category_name_en: "Category", seller_name: "Nile Interiors", cover_image_id: null,
  attributes: [length(2900)],
  variants: [{ sku: "T-1", selling_unit: "piece", price_egp: 100, purchasable: true, attributes: [length(600)] }],
  images: [],
};

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }), usePathname: () => "/market/demo-corner-trim-1/p" }));

afterEach(() => vi.restoreAllMocks());

describe("LiveProduct specifications", () => {
  it("renders two attributes sharing a key without a duplicate-key warning", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <I18nProvider locale="en" dir="ltr">
        <LiveProduct product={product} />
      </I18nProvider>,
    );
    expect(screen.getAllByText("Length")).toHaveLength(2);
    expect(screen.getByText("290 cm")).toBeInTheDocument();
    expect(screen.getByText("60 cm")).toBeInTheDocument();
    const duplicateKey = error.mock.calls.filter((c) => String(c[0]).includes("same key"));
    expect(duplicateKey).toEqual([]);
  });
});

describe("LiveProduct gallery layout", () => {
  const one: PublicProduct = { ...product, images: [{ image_id: "i1", is_primary: true, alt_text_ar: null, alt_text_en: null, variant_sku: null }] };
  const two: PublicProduct = { ...one, images: [...one.images, { image_id: "i2", is_primary: false, alt_text_ar: null, alt_text_en: null, variant_sku: null }] };

  it("a product with one image (or none) uses the single-column gallery so the preview is not squeezed into the 76px strip column", () => {
    for (const p of [one, product]) {
      const { container, unmount } = render(<I18nProvider locale="en" dir="ltr"><LiveProduct product={p} /></I18nProvider>);
      expect(container.querySelector("[data-gallery]")?.getAttribute("data-gallery")).toBe("single");
      unmount();
    }
  });

  it("with several images the thumbnail strip stays beside the preview", () => {
    const { container } = render(<I18nProvider locale="en" dir="ltr"><LiveProduct product={two} /></I18nProvider>);
    expect(container.querySelector("[data-gallery]")?.getAttribute("data-gallery")).toBe("strip");
  });

  it("puts the product video last in the strip and plays it inside the gallery frame", () => {
    const video = { id: "v1", title: "Demo", width: 1280, height: 720, src: "https://media.test/v/master.m3u8", poster: null, access: "public" } as unknown as VideoPlayback;
    const { container } = render(<I18nProvider locale="en" dir="ltr"><LiveProduct product={one} video={video} /></I18nProvider>);
    expect(container.querySelector("[data-gallery]")?.getAttribute("data-gallery")).toBe("strip");
    expect(screen.queryByTestId("product-video")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Product video" }));
    expect(container.querySelector("[data-gallery]")?.contains(screen.getByTestId("product-video"))).toBe(true);
    expect(screen.queryByRole("button", { name: "Enlarge image" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "1 / 2" }));
    expect(screen.queryByTestId("product-video")).toBeNull();
  });

  it("keeps the enlarged viewer on the pictures when the product has a video", () => {
    const video = { id: "v1", title: "Demo", width: 1280, height: 720, src: "https://media.test/v/master.m3u8", poster: null, access: "public" } as unknown as VideoPlayback;
    const { container } = render(<I18nProvider locale="en" dir="ltr"><LiveProduct product={two} video={video} /></I18nProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Enlarge image" }));
    const viewer = container.querySelector("dialog")!;
    const next = within(viewer).getByRole("button", { name: "Next image", hidden: true });
    fireEvent.click(next);
    fireEvent.click(next); // past the last picture: back to the first, not onto the video
    expect(container.querySelector("dialog")).not.toBeNull();
    expect(screen.queryByTestId("product-video")).toBeNull();
    expect(screen.getByRole("button", { name: "1 / 3" })).toHaveAttribute("aria-pressed", "true");
  });

  it("never advances on its own; the thumbnails and the arrows change the image", () => {
    vi.useFakeTimers();
    try {
      render(<I18nProvider locale="en" dir="ltr"><LiveProduct product={two} /></I18nProvider>);
      vi.advanceTimersByTime(30_000);
      expect(screen.getByRole("button", { name: "1 / 2" })).toHaveAttribute("aria-pressed", "true");
      expect(screen.queryByRole("button", { name: /pause|play/i })).toBeNull();

      fireEvent.click(screen.getByRole("button", { name: "Next image" }));
      expect(screen.getByRole("button", { name: "2 / 2" })).toHaveAttribute("aria-pressed", "true");
      fireEvent.click(screen.getByRole("button", { name: "Previous image" }));
      expect(screen.getByRole("button", { name: "1 / 2" })).toHaveAttribute("aria-pressed", "true");
      fireEvent.click(screen.getByRole("button", { name: "2 / 2" }));
      expect(screen.getByRole("button", { name: "2 / 2" })).toHaveAttribute("aria-pressed", "true");
    } finally {
      vi.useRealTimers();
    }
  });

  it("zooms the shown image while a mouse is over it, around the pointer, and never for touch", () => {
    const { container } = render(<I18nProvider locale="en" dir="ltr"><LiveProduct product={two} /></I18nProvider>);
    const el = container.querySelector<HTMLElement>("[data-gallery=\"strip\"] > div")!;
    el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 400, right: 400, bottom: 400, x: 0, y: 0, toJSON: () => ({}) });
    const move = (pointerType: string, x: number, y: number) => {
      const e = new Event("pointermove", { bubbles: true });
      Object.assign(e, { pointerType, clientX: x, clientY: y });
      fireEvent(el, e);
    };

    move("touch", 100, 100);
    expect(el.dataset.zoomed).toBeUndefined();

    move("mouse", 100, 300);
    expect(el.dataset.zoomed).toBe("on");
    expect(el.style.getPropertyValue("--zoom-x")).toBe("25%");
    expect(el.style.getPropertyValue("--zoom-y")).toBe("75%");

    fireEvent.pointerLeave(el);
    expect(el.dataset.zoomed).toBeUndefined();
  });
});

describe("LiveProduct v2 header", () => {
  const official: PublicProduct = {
    ...product, seller_slug: "nile", seller_official: true, stock_left: 2,
    variants: [{ sku: "T-1", selling_unit: "piece", price_egp: 100, purchasable: true, stock_left: 2, attributes: [] }],
    images: [
      { image_id: "i1", is_primary: true, alt_text_ar: null, alt_text_en: null, variant_sku: null },
      { image_id: "i2", is_primary: false, alt_text_ar: null, alt_text_en: null, variant_sku: null },
    ],
  };

  it("links the showroom above the name, marks the Official Store, and shows 'Only N left'", () => {
    render(
      <I18nProvider locale="en" dir="ltr">
        <LiveProduct product={official} />
      </I18nProvider>,
    );
    const links = screen.getAllByRole("link", { name: /Nile Interiors|Official Store/ });
    expect(links.every((l) => l.getAttribute("href") === "/market/nile")).toBe(true);
    expect(screen.getByText("Official Store")).toBeInTheDocument();
    expect(screen.getByText("Only 2 left in stock – order soon")).toBeInTheDocument();
    expect(screen.queryByText(/call|whatsapp|contact/i)).toBeNull();
  });

  it("is browse-only: no add-to-cart button unless the ordering flag is on", () => {
    const { unmount } = render(
      <I18nProvider locale="en" dir="ltr">
        <LiveProduct product={official} />
      </I18nProvider>,
    );
    expect(screen.queryByRole("button", { name: /add to cart/i })).toBeNull();
    unmount();
    vi.stubEnv("NEXT_PUBLIC_MARKETPLACE_ORDERING", "true");
    render(
      <I18nProvider locale="en" dir="ltr">
        <LiveProduct product={official} />
      </I18nProvider>,
    );
    expect(screen.getByRole("button", { name: /add to cart/i })).toBeInTheDocument();
    vi.unstubAllEnvs();
  });

  it("shows a thumbnail strip beside the large image when there are several images", () => {
    render(
      <I18nProvider locale="en" dir="ltr">
        <LiveProduct product={official} />
      </I18nProvider>,
    );
    expect(screen.getByRole("button", { name: "1 / 2" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "2 / 2" })).toBeInTheDocument();
  });
});


describe("LiveProduct brand line", () => {
  const view = (brand: string | null) =>
    render(
      <I18nProvider locale="en" dir="ltr">
        <LiveProduct product={{ ...product, brand, seller_slug: "nile" }} />
      </I18nProvider>,
    );

  it("shows the brand above the name and leads to its page", () => {
    view("Mark Pro");
    expect(screen.getByRole("link", { name: "Mark Pro" })).toHaveAttribute("href", "/market/mark-pro");
  });

  it("shows an Arabic-only brand as plain text and says nothing when there is no brand", () => {
    const { unmount } = view("الشركة");
    expect(screen.getAllByText("الشركة").length).toBeGreaterThan(0);
    expect(screen.queryByRole("link", { name: "الشركة" })).toBeNull();
    unmount();
    const { container } = view(null);
    expect(container.querySelector('[class*="brandLink"]')).toBeNull();
  });
});

describe("LiveProduct information order", () => {
  it("lists name, the free delivery, the showroom, then the description and specifications", () => {
    const full: PublicProduct = { ...product, description_en: "A fine trim", ships_free: true };
    render(
      <I18nProvider locale="en" dir="ltr">
        <LiveProduct product={full} />
      </I18nProvider>,
    );
    const inOrder = [
      screen.getByRole("heading", { level: 1, name: "Corner trim" }),
      screen.getByText("Free delivery"),
      screen.getByText("Sold by"),
      screen.getByRole("heading", { name: "Product overview" }),
      screen.getByText("A fine trim"),
      screen.getByRole("heading", { name: "Specifications" }),
    ];
    inOrder.slice(1).forEach((node, i) => {
      expect(inOrder[i]!.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
  });
});

describe("LiveProduct specification table", () => {
  it("lists every row at once, with no show-all toggle", () => {
    const many: PublicProduct = { ...product, attributes: [1, 2, 3, 4, 5, 6].map((n) => length(n * 100)) };
    const { container } = render(
      <I18nProvider locale="en" dir="ltr">
        <LiveProduct product={many} />
      </I18nProvider>,
    );
    expect(container.querySelectorAll("#pdp-spec-rows > div").length).toBeGreaterThan(6);
    expect(container.querySelectorAll("#pdp-spec-rows > div[hidden]").length).toBe(0);
    expect(screen.queryByRole("button", { name: "Show all specifications" })).toBeNull();
  });
});

describe("LiveProduct free delivery row", () => {
  const show = (p: PublicProduct) =>
    render(
      <I18nProvider locale="en" dir="ltr">
        <LiveProduct product={p} />
      </I18nProvider>,
    );

  it("appears only on a product that ships free", () => {
    const { unmount } = show({ ...product, ships_free: true });
    expect(screen.getByText("Free delivery")).toBeInTheDocument();
    unmount();
    show(product);
    expect(screen.queryByText(/Free delivery/)).toBeNull();
  });
});

describe("LiveProduct pickup row", () => {
  const terms: DeliveryTerms = {
    configured: true, status: "needs_area", fee_egp: null, fee_min_egp: 50, fee_max_egp: 50, prep_days: 1, min_days: 3, max_days: 4,
    earliest: null, latest: null, free_min_egp: null, next_day: null, pickup_available: true, pickup_instructions: "Ask at the front desk",
    pickup_address: "12 Ninety Street, New Cairo", free_shipping: false, free_reason: null, product_free: false,
  };
  const show = (t: DeliveryTerms) =>
    render(
      <I18nProvider locale="en" dir="ltr">
        <LiveProduct product={product} terms={t} />
      </I18nProvider>,
    );

  it("opens the address, one row at a time", () => {
    show(terms);
    const returns = screen.getByRole("button", { name: "Easy returns within 14 days" });
    fireEvent.click(returns);
    expect(screen.getByText("12 Ninety Street, New Cairo")).not.toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Pickup from the showroom" }));
    expect(screen.getByText("12 Ninety Street, New Cairo")).toBeVisible();
    expect(screen.getByText("Ask at the front desk")).toBeVisible();
    expect(returns).toHaveAttribute("aria-expanded", "false");
  });

  it("says when the showroom has no address, and offers no row without pickup", () => {
    const { unmount } = show({ ...terms, pickup_address: null });
    fireEvent.click(screen.getByRole("button", { name: "Pickup from the showroom" }));
    expect(screen.getByText("The showroom has not added its address yet.")).toBeVisible();
    unmount();
    show({ ...terms, pickup_available: false });
    expect(screen.queryByRole("button", { name: "Pickup from the showroom" })).toBeNull();
  });
});

describe("LiveProduct returns row", () => {
  const show = (p: PublicProduct) =>
    render(
      <I18nProvider locale="en" dir="ltr">
        <LiveProduct product={p} />
      </I18nProvider>,
    );

  it("promises 14 days, and never on a made-to-order product", () => {
    const { unmount } = show(product);
    expect(screen.getByRole("button", { name: "Easy returns within 14 days" })).toBeInTheDocument();
    unmount();
    show({ ...product, non_returnable: true });
    expect(screen.queryByText(/14 days/)).toBeNull();
    expect(screen.getByRole("button", { name: "Made to order: cannot be returned" })).toBeInTheDocument();
  });
});

describe("LiveProduct warranty row", () => {
  const show = (months: number | null, locale: "en" | "ar" = "en") =>
    render(
      <I18nProvider locale={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
        <LiveProduct product={product} warrantyMonths={months} />
      </I18nProvider>,
    );

  it("says what the showroom states, and nothing when it states nothing", () => {
    for (const [months, text] of [[24, "2-year warranty"], [6, "6-month warranty"], [0, "No warranty"]] as const) {
      const { unmount } = show(months);
      expect(screen.getByText(text)).toBeInTheDocument();
      unmount();
    }
    show(null);
    expect(screen.queryByText(/warranty/i)).toBeNull();
  });

  it("counts months and years in Arabic", () => {
    show(36, "ar");
    expect(screen.getByText(/ضمان .* سنوات/)).toBeInTheDocument();
  });
});
