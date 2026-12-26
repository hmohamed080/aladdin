import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LandingBrandLegalBar } from "./landing-brand-legal-bar";

describe("LandingBrandLegalBar", () => {
  it("links the four legal pages", () => {
    render(<LandingBrandLegalBar />);
    const href = (name: string) => screen.getByRole("link", { name }).getAttribute("href");
    expect(href("سياسة الخصوصية")).toBe("/legal/privacy");
    expect(href("شروط الاستخدام")).toBe("/legal/terms");
    expect(href("حذف البيانات")).toBe("/legal/data-deletion");
    expect(href("سياسة الاسترجاع")).toBe("/legal/refund");
  });
});
