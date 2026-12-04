import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithI18n } from "@/test/render";
import { CheckoutPage } from "./checkout-page";
import type { CheckoutPrepared } from "./checkout-model";

const prepare = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }) }));
vi.mock("@/server/actions/marketplace-checkout", () => ({
  prepareCheckoutAction: (...a: unknown[]) => prepare(...a),
  confirmCheckoutAction: vi.fn(),
  confirmReceiptAction: vi.fn(),
  removeReceiptAction: vi.fn(),
  requestReceiptUploadAction: vi.fn(),
}));
vi.mock("@/server/actions/profile-identity", () => ({ setPhoneAction: vi.fn() }));
vi.mock("@/server/actions/phone-verification", () => ({ startPrimaryPhoneVerification: vi.fn(), verifyPrimaryPhone: vi.fn() }));
const cart = { ready: true, lines: [{ slug: "chair", sku: "C-1", qty: 1 }], clear: vi.fn() };
vi.mock("@/features/marketplace/live/live-cart-store", () => ({ useLiveCart: () => cart }));

/** A quote as `marketplace_checkout_prepare` returns it; without a deliverable address the fee is 0 and not free. */
function prepared(delivery: { status: string; free: boolean; fee: number }, missing: string[], instapay = false): CheckoutPrepared {
  const total = 450 + delivery.fee;
  return {
    session_id: "8e2fa447-ab36-450b-9055-5aa6b04d915f",
    quote_hash: "h",
    expires_at: "2026-11-30T00:00:00Z",
    ready: missing.length === 0,
    missing,
    quote: {
      lines: [{ slug: "chair", sku: "C-1", status: "ok", name_ar: "كرسي", name_en: "Chair", quantity: 1, line_total_egp: 450 }],
      seller: { name: "Showroom", pickup_available: true },
      fulfilment: "delivery",
      delivery_speed: "standard",
      subtotal_egp: 450,
      delivery_fee_egp: delivery.fee,
      total_egp: total,
      delivery: { status: delivery.status, free: delivery.free, fee_egp: delivery.fee },
      payment: {
        method: instapay ? "instapay_full" : "cod",
        pay_now_egp: instapay ? total : 0,
        balance_due_egp: instapay ? 0 : total,
        instapay: instapay ? { address: "shop@instapay", account_name: "Shop" } : null,
        methods_enabled: { cod: !instapay, instapay_full: instapay, instapay_deposit: false },
      },
      receipt_required: instapay,
      non_returnable_lines: [],
      warnings: [],
    },
  };
}

/** The value beside a label in the order summary. */
const summary = (label: string) => screen.getByText(label, { selector: "dt, dt strong" }).closest("div")!.querySelector("dd")!;

const show = async (p: CheckoutPrepared, locale: "en" | "ar" = "en") => {
  prepare.mockResolvedValue({ ok: true, prepared: p });
  renderWithI18n(<CheckoutPage addresses={[]} userName="" accountPhone={null} />, locale);
  await screen.findByRole("heading", { name: locale === "ar" ? "ملخص الطلب" : "Order summary" });
};

beforeEach(() => prepare.mockReset());

describe("checkout delivery fee", () => {
  it("is not shown as free, and the total not as final, before an address is chosen", async () => {
    await show(prepared({ status: "not_available", free: false, fee: 0 }, ["address_missing"]));
    expect(summary("Delivery")).toHaveTextContent("Known after you choose an address");
    expect(summary("Total")).toHaveTextContent("—");
    expect(screen.queryByText("Free")).toBeNull();
    expect(screen.getByRole("link", { name: "Add an address" })).toHaveAttribute("href", "/settings/addresses?from=checkout");
  });

  it("says so in Arabic", async () => {
    await show(prepared({ status: "not_available", free: false, fee: 0 }, ["address_missing"]), "ar");
    expect(summary("التوصيل")).toHaveTextContent("يتحدد بعد اختيار العنوان");
    expect(screen.queryByText("مجاني")).toBeNull();
  });

  it("shows no figure for an address the showroom does not deliver to", async () => {
    await show(prepared({ status: "not_available", free: false, fee: 0 }, ["delivery_not_available"]));
    expect(summary("Delivery")).toHaveTextContent("—");
    expect(summary("Total")).toHaveTextContent("—");
  });

  it("asks for no transfer while the amount is unknown", async () => {
    await show(prepared({ status: "not_available", free: false, fee: 0 }, ["address_missing", "receipt_required"], true));
    // The page starts on cash and switches to the offered InstaPay method one render after the summary appears.
    expect(await screen.findByText("The transfer details appear once the delivery fee is known.")).toBeInTheDocument();
    expect(screen.queryByText(/shop@instapay/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Upload receipt" })).toBeNull();
    expect(summary("Paid now")).toHaveTextContent("—");
    expect(summary("Due on receipt")).toHaveTextContent("—");
  });

  it("keeps a real free delivery and a real fee in the total", async () => {
    await show(prepared({ status: "available", free: true, fee: 0 }, []));
    expect(summary("Delivery")).toHaveTextContent("Free");
    expect(summary("Total")).toHaveTextContent("450");
  });

  it("adds a known fee to the total", async () => {
    await show(prepared({ status: "available", free: false, fee: 80 }, []));
    expect(summary("Delivery")).toHaveTextContent("80");
    expect(summary("Total")).toHaveTextContent("530");
  });
});
