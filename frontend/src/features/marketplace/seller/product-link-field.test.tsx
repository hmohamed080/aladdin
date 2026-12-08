import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderWithI18n } from "@/test/render";
import { ProductLinkField } from "./product-link-field";

describe("product link field", () => {
  it("shows the full link ending with the code and copies it", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    renderWithI18n(<ProductLinkField path={["wallpaper"]} code="AL-7K3Q9" />, "en");
    const field = screen.getByLabelText("Product link") as HTMLInputElement;
    await waitFor(() => expect(field.value).toBe(`${window.location.origin}/market/products/wallpaper/AL-7K3Q9`));
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(field.value));
    expect(await screen.findByRole("button", { name: "Link copied" })).toBeInTheDocument();
  });
});
