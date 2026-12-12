import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const items = vi.hoisted(() => vi.fn());
vi.mock("@/server/actions/marketplace-wishlist", () => ({ wishlistItemsAction: items }));
const nav = vi.hoisted(() => ({ replace: vi.fn(), path: "/market/wishlist" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: nav.replace }), usePathname: () => nav.path }));
vi.mock("@/features/auth/password-preview/sign-up-form", () => ({ PasswordSignUpForm: ({ defaultContact }: { defaultContact?: string }) => <p>sign-up form for {defaultContact}</p> }));
const auth = vi.hoisted(() => ({ send: vi.fn(), verify: vi.fn(), password: vi.fn() }));
vi.mock("@/server/actions/auth", () => ({ requestEmailOtp: auth.send, verifyEmailOtp: auth.verify }));
vi.mock("@/server/actions/auth-password-preview", () => ({ passwordSignIn: auth.password }));
vi.mock("@/features/auth/password-preview/turnstile-widget", () => ({ TurnstileWidget: () => null }));
vi.mock("@/features/auth/password-preview/password-input", () => ({ PasswordInput: (props: Record<string, unknown>) => <input type="password" {...props} /> }));
vi.mock("@/components/ui/otp-input", () => ({ OtpInput: ({ name }: { name: string }) => <input aria-label="code" name={name} /> }));
vi.mock("./product-card", () => ({ ProductCard: ({ item }: { item: { slug: string } }) => <span>card:{item.slug}</span> }));

import { WishlistButton } from "./wishlist-button";
import { WishlistPage } from "./wishlist-page";
import { RETURN_PLACE_KEY, ResumeAfterSignUp, ReturnToPlace, forgetPlace, markSignUp, rememberPlace } from "./return-to-place";
import { ViewerContext } from "./viewer-context";
import { WISHLIST_MAX, WISHLIST_PENDING_KEY, parseWishlist, toggleWishlist, wishlistKey } from "./wishlist-store";

vi.mock("@/lib/i18n/context", () => ({ useI18n: () => ({ locale: "en", t: (key: string) => key }) }));

const stored = () => JSON.parse(window.localStorage.getItem(wishlistKey("acc")) ?? "[]") as string[];
const member = (ui: React.ReactNode) => <ViewerContext.Provider value={{ signedIn: true, ownSellers: [], account: "acc" }}>{ui}</ViewerContext.Provider>;

describe("wishlist", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    items.mockReset();
  });

  it("keeps only well-formed slugs, newest first, up to the limit", () => {
    expect(parseWishlist('["a","a",1,"Bad Slug","b"]')).toEqual(["a", "b"]);
    expect(parseWishlist("not json")).toEqual([]);
    for (let i = 0; i < WISHLIST_MAX; i += 1) expect(toggleWishlist("acc", `p-${i}`)).toBe("added");
    expect(toggleWishlist("acc", "one-more")).toBe("full");
    expect(stored()[0]).toBe(`p-${WISHLIST_MAX - 1}`);
  });

  it("a guest cannot save: the heart asks to sign in and stores nothing", async () => {
    render(<WishlistButton slug="oak" title="Oak" locale="en" />);
    fireEvent.click(screen.getByRole("button", { name: "Add Oak to wishlist" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("Hello! Let's get started");
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "a@b.test" } });
    expect(screen.getByRole("button", { name: "Continue" })).toBeEnabled();
    fireEvent.click(screen.getByRole("tab", { name: "Create account" }));
    expect(dialog).toHaveTextContent("sign-up form for a@b.test");
    expect(stored()).toEqual([]);
    expect(window.sessionStorage.getItem(WISHLIST_PENDING_KEY)).toBe("oak");
  });

  it("signs in from the dialog with a password, or with a code sent to the email", async () => {
    auth.send.mockResolvedValue({ ok: true, code: "auth.info.codeSent", email: "somebody@b.test" });
    render(<WishlistButton slug="oak" title="Oak" locale="en" />);
    fireEvent.click(screen.getByRole("button", { name: "Add Oak to wishlist" }));
    await screen.findByRole("dialog");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "somebody@b.test" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByPlaceholderText("Password")).toBeInTheDocument();
    expect(screen.getByRole("dialog").querySelector('input[name="identifier"]')).toHaveValue("somebody@b.test");
    fireEvent.click(screen.getByRole("button", { name: "Sign in with OTP" }));
    expect(await screen.findByLabelText("code")).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toHaveTextContent("some…dy@b.test");
    expect(screen.getByRole("button", { name: /Resend in/ })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Sign in with password" }));
    expect(screen.getByPlaceholderText("Password")).toBeInTheDocument();
  });

  it("offers a mobile number the password only", async () => {
    render(<WishlistButton slug="oak" title="Oak" locale="en" />);
    fireEvent.click(screen.getByRole("button", { name: "Add Oak to wishlist" }));
    await screen.findByRole("dialog");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "01012345678" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByPlaceholderText("Password")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sign in with OTP" })).toBeNull();
  });

  it("comes back to the same place in the same page after signing in", async () => {
    window.history.replaceState(null, "", "/market/corner_trim?page=2");
    const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    window.scrollY = 640;
    expect(rememberPlace()).toBe("/market/corner_trim?page=2");
    render(member(<ReturnToPlace />));
    await waitFor(() => expect(scroll).toHaveBeenCalledWith({ top: 640, behavior: "instant" }));
    expect(window.sessionStorage.getItem(RETURN_PLACE_KEY)).toBeNull();
    scroll.mockRestore();
    window.scrollY = 0;
    window.history.replaceState(null, "", "/");
  });

  it("brings a new registrant back once their extra steps end, and only then", () => {
    window.history.replaceState(null, "", "/market/corner_trim");
    rememberPlace();
    nav.path = "/home";
    nav.replace.mockReset();
    // signing in (not registering) never moves anyone
    render(<ResumeAfterSignUp />).unmount();
    expect(nav.replace).not.toHaveBeenCalled();
    markSignUp(true);
    render(<ResumeAfterSignUp />).unmount();
    expect(nav.replace).toHaveBeenCalledWith("/market/corner_trim");
    render(<ResumeAfterSignUp />).unmount();
    expect(nav.replace).toHaveBeenCalledTimes(1);
    forgetPlace();
    expect(window.sessionStorage.getItem(RETURN_PLACE_KEY)).toBeNull();
    nav.path = "/market/wishlist";
    window.history.replaceState(null, "", "/");
  });

  it("adds the product a guest wanted once they are signed in", () => {
    window.sessionStorage.setItem(WISHLIST_PENDING_KEY, "oak");
    render(member(<WishlistButton slug="oak" title="Oak" locale="en" />));
    expect(stored()).toEqual(["oak"]);
    expect(window.sessionStorage.getItem(WISHLIST_PENDING_KEY)).toBeNull();
  });

  it("the heart saves and removes a product for an account", () => {
    render(member(<WishlistButton slug="oak" title="Oak" locale="en" />));
    fireEvent.click(screen.getByRole("button", { name: "Add Oak to wishlist" }));
    expect(stored()).toEqual(["oak"]);
    fireEvent.click(screen.getByRole("button", { name: "Remove Oak from wishlist" }));
    expect(stored()).toEqual([]);
  });

  it("sends a guest on the wishlist page to sign in, without asking the server", async () => {
    render(<WishlistPage locale="en" />);
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("Hello! Let's get started");
    expect(items).not.toHaveBeenCalled();
  });

  it("shows the saved products, offers to drop the unavailable ones, and does not ask again after a removal", async () => {
    window.localStorage.setItem(wishlistKey("acc"), '["oak","gone"]');
    items.mockResolvedValue({ items: [{ slug: "oak" }], missing: ["gone"], images: {} });
    render(member(<WishlistPage locale="en" />));
    expect(await screen.findByText("card:oak")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove them" }));
    await waitFor(() => expect(stored()).toEqual(["oak"]));
    act(() => void toggleWishlist("acc", "oak"));
    expect(screen.getByText("Your wishlist is empty")).toBeInTheDocument();
    expect(items).toHaveBeenCalledTimes(1);
  });
});
