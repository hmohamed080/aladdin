import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderWithI18n } from "@/test/render";
import { SellerPresetEditor } from "./seller-preset-editor";

vi.mock("@/server/actions/notification-templates", () => ({ saveSellerPresetAction: vi.fn() }));

// F42: an action missing from the editor's list was shown as the first one, so saving silently moved the preset
describe("SellerPresetEditor", () => {
  it.each([
    "approve", "reject", "suspend", "reinstate", "revoke", "image_reject", "order_cancel_seller", "order_cancel_buyer",
    "payment_issue", "return_reason", "return_reject", "return_admin_approve", "return_admin_reject",
  ])("keeps the %s preset on its own action, with a readable name", (action) => {
    const { container } = renderWithI18n(
      <SellerPresetEditor preset={{ id: "p1", action, labelAr: "أ", labelEn: "A", textAr: "نص", textEn: "Text", isActive: true, sortOrder: 1 }} />,
      "en",
    );
    const select = container.querySelector<HTMLSelectElement>('select[name="action"]')!;
    expect(select.value).toBe(action);
    expect(select.selectedOptions[0]?.textContent).not.toContain("adminMarketplace.");
    expect(screen.getByRole("button", { name: /Save/ })).toBeInTheDocument();
  });
});
