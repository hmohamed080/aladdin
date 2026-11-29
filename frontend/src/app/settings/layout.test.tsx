import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: "en" }) }) }));
vi.mock("@/server/auth/session", () => ({ getSessionIdentity: vi.fn() }));
vi.mock("@/components/layout/app-shell", () => ({
  AppShell: ({ header, children }: { header: ReactNode; children: ReactNode }) => (
    <>
      {header}
      {children}
    </>
  ),
}));
// The real header reads the caller's notifications and chats; reaching it at all is what runs those reads.
const header = vi.fn();
vi.mock("@/components/layout/app-header", () => ({
  AppHeader: () => {
    header();
    return <div data-testid="header-stub" />;
  },
}));

import SettingsLayout from "./layout";
import { getSessionIdentity } from "@/server/auth/session";

const show = async () => render(await SettingsLayout({ children: <p>page</p> }));

beforeEach(() => header.mockClear());

describe("settings layout", () => {
  it("runs no header read for a visitor without a session", async () => {
    vi.mocked(getSessionIdentity).mockResolvedValue(null);
    await show();
    expect(header).not.toHaveBeenCalled();
    expect(screen.getByText("page")).toBeInTheDocument();
  });

  it("draws the header for a signed-in person", async () => {
    vi.mocked(getSessionIdentity).mockResolvedValue({ id: "u1", email: null, phone: null, sessionId: null, expiresAt: 0 });
    await show();
    expect(screen.getByTestId("header-stub")).toBeInTheDocument();
  });
});
