import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithI18n } from "@/test/render";

const mocks = vi.hoisted(() => ({ save: vi.fn(async () => ({ ok: true, saved: 1 })), refresh: vi.fn() }));
vi.mock("@/server/actions/marketplace-seller", () => ({ saveSellerTypeAreasAction: mocks.save }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));

import { TypeAreasEditor } from "./type-areas-editor";

const ORG = "9c000000-cccc-4ccc-8ccc-000000000001";
const rates = [
  { governorate_key: "cairo", area_key: null, fee_egp: 80 },
  { governorate_key: "giza", area_key: null, fee_egp: 120 },
];
const types = [{ key: "wallpaper", nameAr: "ورق حائط", nameEn: "Wallpaper" }, { key: "tiles", nameAr: "سيراميك", nameEn: "Tiles" }];

function show(initial: { product_type_key: string; places: { governorate_key: string; area_key: string | null }[] }[] = []) {
  return renderWithI18n(<TypeAreasEditor organizationId={ORG} rates={rates} types={types} initial={initial} />, "en");
}

describe("TypeAreasEditor", () => {
  beforeEach(() => vi.clearAllMocks());

  it("narrows one type to some of the showroom's places", async () => {
    show();
    fireEvent.click(screen.getAllByRole("checkbox", { name: "Only to these places" })[1]!);
    fireEvent.click(screen.getByRole("checkbox", { name: "Cairo" }));
    fireEvent.click(screen.getAllByRole("button", { name: "Save" })[1]!);
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith(ORG, "tiles", [{ governorate_key: "cairo", area_key: null }]));
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("refuses a narrowed type with no place chosen, and clears it when switched back to all places", async () => {
    show([{ product_type_key: "wallpaper", places: [{ governorate_key: "giza", area_key: null }] }]);
    const wallpaperOnly = screen.getAllByRole("checkbox", { name: "Only to these places" })[0]!;
    expect((screen.getByRole("checkbox", { name: "Giza" }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole("checkbox", { name: "Giza" }));
    fireEvent.click(screen.getAllByRole("button", { name: "Save" })[0]!);
    expect(await screen.findByText(/Choose at least one place/)).toBeTruthy();
    expect(mocks.save).not.toHaveBeenCalled();
    fireEvent.click(wallpaperOnly);
    fireEvent.click(screen.getAllByRole("button", { name: "Save" })[0]!);
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith(ORG, "wallpaper", null));
  });

  it("does not save a restriction whose places the showroom no longer covers as 'no restriction'", async () => {
    renderWithI18n(<TypeAreasEditor organizationId={ORG} rates={[{ governorate_key: "giza", area_key: null, fee_egp: 120 }]} types={types}
      initial={[{ product_type_key: "wallpaper", places: [{ governorate_key: "cairo", area_key: null }] }]} />, "en");
    fireEvent.click(screen.getAllByRole("button", { name: "Save" })[0]!);
    expect(await screen.findByText(/Choose at least one place/)).toBeTruthy();
    expect(mocks.save).not.toHaveBeenCalled();
  });

  it("asks for delivery places first when the showroom has none", () => {
    renderWithI18n(<TypeAreasEditor organizationId={ORG} rates={[]} types={types} initial={[]} />, "en");
    expect(screen.getByText(/Add your delivery places above first/)).toBeTruthy();
  });

  it("shows the refusal of the database", async () => {
    mocks.save.mockResolvedValueOnce({ ok: false, code: "delivery_area_unknown", detail: "cairo/" } as never);
    show();
    fireEvent.click(screen.getAllByRole("checkbox", { name: "Only to these places" })[0]!);
    fireEvent.click(screen.getByRole("checkbox", { name: "Cairo" }));
    fireEvent.click(screen.getAllByRole("button", { name: "Save" })[0]!);
    await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
  });
});
