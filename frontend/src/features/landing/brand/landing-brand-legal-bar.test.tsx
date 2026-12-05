import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LandingBrandLegalBar } from "./landing-brand-legal-bar";

describe("LandingBrandLegalBar", () => {
  it("links the three legal pages", () => {
    render(<LandingBrandLegalBar />);
    const href = (name: string) => screen.getByRole("link", { name }).getAttribute("href");
    expect(href("سياسة الخصوصية")).toBe("/legal/privacy");
    expect(href("شروط الاستخدام")).toBe("/legal/terms");
    expect(href("حذف البيانات")).toBe("/legal/data-deletion");
  });
});
