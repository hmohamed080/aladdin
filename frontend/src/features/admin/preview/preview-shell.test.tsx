import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup, screen } from "@testing-library/react";
import { I18nProvider } from "@/lib/i18n/provider";

/**
 * Every Admin page is real: none carries a Preview banner.
 */
const pathname = { value: "/admin" };
vi.mock("next/navigation", () => ({ usePathname: () => pathname.value, useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("@/features/admin/preview/command-palette", () => ({ CommandPalette: () => null }));

const { PreviewShell } = await import("./preview-shell");

function titleAt(path: string, locale: "en" | "ar" = "en"): string {
  pathname.value = path;
  render(
    <I18nProvider locale={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
      <PreviewShell paletteItems={[]}>
        <p>content</p>
      </PreviewShell>
    </I18nProvider>,
  );
  const note = screen.queryByRole("note");
  const text = note?.querySelector("p")?.textContent ?? "";
  cleanup();
  return text;
}
afterEach(cleanup);

describe("PreviewShell", () => {
  it.each([
    "/admin",
    "/admin/analytics",
    "/admin/settings",
    "/admin/review",
    "/admin/users",
    "/admin/organizations/abc",
    "/admin/staff",
    "/admin/business-verification/abc",
    "/admin/marketplace",
    "/admin/marketplace/media",
    "/admin/verifications",
  ])("%s carries no Preview banner", (path) => {
    expect(titleAt(path)).toBe("");
  });
});
