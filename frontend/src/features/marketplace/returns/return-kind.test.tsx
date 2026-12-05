import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderWithI18n } from "@/test/render";
import type { ReturnDocument, ReturnSummary } from "./contract";
import { ReturnDetail, ReturnList } from "./return-view";

vi.mock("./return-actions", () => ({ ReturnActions: () => null }));
vi.mock("./evidence-list", () => ({ EvidenceList: () => null }));

// F39: both sides see from the first step whether a request is an exchange or a return
const doc = (remedy: "refund" | "exchange") => ({
  id: "r1", request_number: "RT-000007", order_id: "o1", order_number: "MP-000021", status: "requested", remedy, kind: remedy === "exchange" ? "exchange" : "return",
  reason: { label_ar: "غيرت رأيي", label_en: "I changed my mind" }, seller: { name: "ffff" }, buyer: { name: "Phone Test" },
  timestamps: { created_at: "2026-11-29T15:07:00Z", seller_due_at: "2026-12-02T15:07:00Z" }, items: [], events: [], evidence: [], decision: null, partial_refund_egp: null,
}) as unknown as ReturnDocument;

describe("request type on the return pages", () => {
  it.each(["buyer", "seller", "admin"] as const)("names an exchange for the %s", (role) => {
    renderWithI18n(<ReturnDetail doc={doc("exchange")} role={role} locale="en" />, "en");
    expect(screen.getByText("Request type")).toBeInTheDocument();
    expect(screen.getByText("Exchange for a replacement")).toBeInTheDocument();
  });

  it("names a refund return, in Arabic too", () => {
    renderWithI18n(<ReturnDetail doc={doc("refund")} role="seller" locale="ar" />, "ar");
    expect(screen.getByText("نوع الطلب")).toBeInTheDocument();
    expect(screen.getByText("إرجاع واسترداد المبلغ")).toBeInTheDocument();
  });

  it("names it on every list row", () => {
    const row = (id: string, remedy: "refund" | "exchange") => ({ ...doc(remedy), id, created_at: "2026-11-29T15:07:00Z", value_egp: 150, action_needed: false, in_admin_queue: false }) as unknown as ReturnSummary;
    renderWithI18n(<ReturnList items={[row("a", "exchange"), row("b", "refund")]} locale="en" base="/showroom/marketplace/returns" />, "en");
    expect(screen.getByText(/Exchange for a replacement/)).toBeInTheDocument();
    expect(screen.getByText(/Return for a refund/)).toBeInTheDocument();
  });
});
