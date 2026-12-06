import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HomeProductCard } from "./home-card";

describe("home product card", () => {
  it("marks itself as a card, so a block's colour control leaves its text alone", () => {
    const { container } = render(<HomeProductCard card={{ key: "tile", href: "/market/products/tile", title: { ar: "بلاط", en: "Tile" }, priceEgp: 120 }} locale="en" />);
    const card = container.querySelector("article");
    expect(card?.hasAttribute("data-card")).toBe(true);
    expect(card?.querySelectorAll("p").length).toBeGreaterThan(0);
  });
});
