import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LandingBrandMobileHeader } from "./landing-brand-mobile-header";
import { brandContent } from "./landing-brand-content";

describe("LandingBrandMobileHeader menu", () => {
  it("keeps real routes and maps section anchors to the mobile ids", () => {
    render(<LandingBrandMobileHeader />);
    fireEvent.click(screen.getByRole("button", { name: brandContent.nav.menu }));
    const hrefs = (name: string) => screen.getByRole("link", { name }).getAttribute("href");
    expect(hrefs("المتجر")).toBe("/market");
    expect(hrefs("الشركات والمعارض")).toBe("#m-roles");
    expect(hrefs("عن علاء الدين")).toBe("#m-why");
    expect(hrefs("تواصل معنا")).toBe("#m-footer");
    expect(hrefs("الرئيسية")).toBe("#top");
  });
});
