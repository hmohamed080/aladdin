import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen, fireEvent, waitFor } from "@testing-library/react";
import { renderWithI18n } from "@/test/render";
import type { ManagedVideo } from "@/server/queries/videos";

const mocks = vi.hoisted(() => ({
  set: vi.fn(async () => ({ ok: true })),
  clear: vi.fn(async () => ({ ok: true })),
  refresh: vi.fn(),
}));
vi.mock("@/server/actions/marketplace-seller", () => ({ setProductVideoAction: mocks.set, clearProductVideoAction: mocks.clear }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));
vi.mock("@/features/video/video-manager", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/video/video-manager")>();
  return { ...actual, VideoUploader: () => <div data-testid="uploader" /> };
});

import { ProductVideoSection } from "./product-video-section";

const base = { scope: "marketplace" as const, isPublic: false, failureCode: null, createdAt: "2026-12-09T00:00:00Z", playback: null,
  durationSeconds: null, width: null, height: null, hasPoster: false, position: null, productIds: [] };
const video = (id: string, over: Partial<ManagedVideo> = {}): ManagedVideo =>
  ({ ...base, id, title: `Video ${id}`, state: "processing", review: { status: "pending", messageAr: null, messageEn: null }, ...over }) as ManagedVideo;
const PRODUCT = "11111111-1111-4111-8111-111111111111";

function show(current: ManagedVideo | null, gallery: ManagedVideo[]) {
  return renderWithI18n(<ProductVideoSection productId={PRODUCT} current={current} gallery={gallery} />, "en");
}

describe("ProductVideoSection", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lets a product use a gallery video, and offers an upload while it has none", async () => {
    show(null, [video("a"), video("b")]);
    expect(screen.getByTestId("uploader")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Use on this product" })[0]!);
    await waitFor(() => expect(mocks.set).toHaveBeenCalledWith(PRODUCT, "a"));
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("never offers a failed or rejected video, nor the one already on the product", () => {
    show(video("cur"), [video("cur"), video("bad", { state: "failed" }), video("no", { review: { status: "rejected", messageAr: null, messageEn: "x" } }), video("ok")]);
    expect(screen.queryByText("Video bad")).toBeNull();
    expect(screen.queryByText("Video no")).toBeNull();
    expect(screen.getAllByText("Video ok").length).toBe(1);
    // one video per product: no uploader while one is on the product
    expect(screen.queryByTestId("uploader")).toBeNull();
  });

  it("removing it from the product keeps it in the gallery (clear, not delete)", async () => {
    show(video("cur"), []);
    fireEvent.click(screen.getByRole("button", { name: "Remove from this product" }));
    await waitFor(() => expect(mocks.clear).toHaveBeenCalledWith(PRODUCT));
  });

  it("shows the refusal when the video cannot be used", async () => {
    mocks.set.mockResolvedValueOnce({ ok: false, code: "video_unusable" } as never);
    show(null, [video("a")]);
    fireEvent.click(screen.getByRole("button", { name: "Use on this product" }));
    expect(await screen.findByText(/cannot be used/)).toBeTruthy();
  });
});
