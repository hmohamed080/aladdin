import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("server-only", () => ({}));
const redirectError = (to: string) => Object.assign(new Error(`REDIRECT ${to}`), { to });
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw redirectError(to);
  },
  notFound: () => {
    throw redirectError("404");
  },
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: "en" }) }) }));
const flags = { preview: true, ordering: true };
vi.mock("@/lib/env", () => ({
  isMarketplacePreviewEnabled: () => flags.preview,
  isMarketplaceOrderingEnabled: () => flags.ordering,
}));
vi.mock("@/lib/env/maps", () => ({ readMapsConfig: () => ({ provider: "none" }) }));
vi.mock("@/server/queries/registration", () => ({
  getRegistrationState: vi.fn(),
  hasAppAccess: (s: string) => s === "active_personal" || s === "access_ready",
}));
vi.mock("@/server/queries/marketplace-addresses", () => ({ loadBuyerAddresses: vi.fn() }));
vi.mock("@/features/marketplace/addresses/addresses-view", () => ({ AddressesView: () => <div data-testid="view-stub" /> }));

import AddressesSettingsPage from "./page";
import { loadBuyerAddresses } from "@/server/queries/marketplace-addresses";
import { getRegistrationState } from "@/server/queries/registration";

const show = async (query: { from?: string | string[] } = {}) => render(await AddressesSettingsPage({ searchParams: Promise.resolve(query) }));
const back = () => screen.queryByRole("link", { name: "Back to checkout" });

beforeEach(() => {
  flags.preview = true;
  flags.ordering = true;
  vi.mocked(getRegistrationState).mockReset().mockResolvedValue("access_ready");
  vi.mocked(loadBuyerAddresses).mockReset().mockResolvedValue({ addresses: [], accountPhone: null, accountPhoneVerified: false });
});

describe("/settings/addresses", () => {
  it("offers a way back to checkout to a buyer who came from it", async () => {
    await show({ from: "checkout" });
    expect(back()).toHaveAttribute("href", "/market/checkout");
    expect(screen.getByRole("link", { name: "Back to settings" })).toBeInTheDocument();
  });

  it.each([{}, { from: "https://evil.example" }, { from: ["checkout", "x"] }])("shows no checkout link for %o", async (query) => {
    await show(query);
    expect(back()).toBeNull();
  });

  it("shows no checkout link while ordering is closed", async () => {
    flags.ordering = false;
    await show({ from: "checkout" });
    expect(back()).toBeNull();
  });

  it("sends a visitor to sign in without loading any address", async () => {
    vi.mocked(getRegistrationState).mockResolvedValue("unverified");
    await expect(show()).rejects.toMatchObject({ to: "/auth/sign-in" });
    expect(loadBuyerAddresses).not.toHaveBeenCalled();
  });
});
