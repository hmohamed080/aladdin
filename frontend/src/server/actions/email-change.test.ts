import { beforeEach, describe, expect, it, vi } from "vitest";

const getUser = vi.fn();
const rpc = vi.fn();
const signInWithPassword = vi.fn();
const updateUser = vi.fn();
const verifyOtp = vi.fn();
const signOut = vi.fn();
const getUserIdentities = vi.fn();
const unlinkIdentity = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  getServerSupabase: async () => ({
    rpc,
    auth: { getUser, signInWithPassword, updateUser, verifyOtp, signOut, getUserIdentities, unlinkIdentity },
  }),
}));

import { confirmEmailChangeAction, startEmailChangeAction } from "./email-change";
import { unlinkProviderAction } from "./sign-in-methods";

const fd = (values: Record<string, string>) => {
  const form = new FormData();
  for (const [key, value] of Object.entries(values)) form.set(key, value);
  return form;
};
const START = { step: "start" } as const;

const RECEIPT = "6f1c2a34-5b6d-4e7f-8a90-1b2c3d4e5f60";
const answers = (data: unknown) => rpc.mockResolvedValueOnce({ data, error: null });

beforeEach(() => {
  vi.clearAllMocks();
  getUser.mockResolvedValue({ data: { user: { email: "b-owner@example.test" } } });
  rpc.mockResolvedValue({ data: { ok: true, receipt: RECEIPT }, error: null });
  updateUser.mockResolvedValue({ error: null });
  verifyOtp.mockResolvedValue({ error: null });
  signOut.mockResolvedValue({ error: null });
});

describe("startEmailChangeAction", () => {
  const send = (password = "pw", newEmail = "new@example.test") => startEmailChangeAction(START, fd({ newEmail, password }));

  it("confirms the password for exactly the new address, then asks Auth to mail the code", async () => {
    const res = await send("pw", "New@Example.test");
    expect(rpc.mock.calls).toEqual([
      ["account_password_confirm", { p_password: "pw", p_operation: "email.change", p_target: "new@example.test" }],
    ]);
    expect(updateUser).toHaveBeenCalledWith({ email: "new@example.test" });
    expect(rpc.mock.invocationCallOrder[0]).toBeLessThan(updateUser.mock.invocationCallOrder[0]!);
    expect(res).toEqual({ step: "code", email: "new@example.test" });
  });

  it("never signs in again to check the password: hosted Auth would refuse a grant without a CAPTCHA", async () => {
    await send();
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it.each([
    ["wrong_password", "password"],
    ["locked", "throttled"],
    ["no_password", "no_password"],
    ["something else", "error"],
  ])("changes nothing when the confirmation answers %s", async (reason, code) => {
    answers({ ok: false, reason });
    expect(await send()).toMatchObject({ step: "start", code });
    expect(updateUser).not.toHaveBeenCalled();
  });

  it("changes nothing when the password cannot be checked", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { code: "22023" } });
    expect(await send()).toMatchObject({ step: "start", code: "error" });
    expect(updateUser).not.toHaveBeenCalled();
  });

  it("refuses the current address, a missing password and a malformed email without checking anything", async () => {
    expect(await send("pw", "b-owner@example.test")).toMatchObject({ code: "same" });
    expect(await send("")).toMatchObject({ code: "invalid" });
    expect(await send("pw", "nope")).toMatchObject({ code: "invalid" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("does not offer an email change to a phone-registered account", async () => {
    getUser.mockResolvedValueOnce({ data: { user: { email: "p201012345678@craftsman-login.aladdin.invalid" } } });
    expect(await send()).toMatchObject({ code: "phone_account" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("answers an address another account holds with a generic 'unavailable'", async () => {
    updateUser.mockResolvedValueOnce({ error: { status: 422 } });
    expect(await send("pw", "taken@example.test")).toMatchObject({ code: "unavailable" });
  });

  it("reports a refusal by the database guard as a plain failure", async () => {
    updateUser.mockResolvedValueOnce({ error: { status: 500 } });
    expect(await send()).toMatchObject({ step: "start", code: "error" });
  });
});

describe("confirmEmailChangeAction", () => {
  const CODE = { email: "new@example.test", token: "222222" };
  const nowHolds = (email: string) => getUser.mockResolvedValueOnce({ data: { user: { email } } });

  it("verifies the new address's code only, then signs out every other session", async () => {
    nowHolds("new@example.test");
    const res = await confirmEmailChangeAction(START, fd(CODE));
    expect(verifyOtp.mock.calls).toEqual([[{ email: "new@example.test", token: "222222", type: "email_change" }]]);
    expect(signOut).toHaveBeenCalledWith({ scope: "others" });
    expect(res).toEqual({ step: "done", email: "new@example.test" });
  });

  it("keeps the code step open when the code is refused", async () => {
    verifyOtp.mockResolvedValueOnce({ error: { status: 403 } });
    expect(await confirmEmailChangeAction(START, fd(CODE))).toEqual({ step: "code", email: "new@example.test", code: "token" });
    expect(signOut).not.toHaveBeenCalled();
  });

  it("does not report success while Auth still holds the old email", async () => {
    expect(await confirmEmailChangeAction(START, fd(CODE))).toMatchObject({ step: "start", code: "error" });
    expect(signOut).not.toHaveBeenCalled();
  });

  it("rejects a missing or short code before calling Auth", async () => {
    expect(await confirmEmailChangeAction(START, fd({ ...CODE, token: "12" }))).toMatchObject({ code: "token" });
    expect(await confirmEmailChangeAction(START, fd({ email: "new@example.test" }))).toMatchObject({ code: "token" });
    expect(verifyOtp).not.toHaveBeenCalled();
  });
});

describe("unlinkProviderAction", () => {
  const identity = (provider: string) => ({ provider, identity_id: provider });

  it("disconnects a provider when another sign-in method remains", async () => {
    getUserIdentities.mockResolvedValueOnce({ data: { identities: [identity("email"), identity("google")] }, error: null });
    unlinkIdentity.mockResolvedValueOnce({ error: null });
    expect(await unlinkProviderAction({ ok: false }, fd({ provider: "google" }))).toEqual({ ok: true });
    expect(unlinkIdentity).toHaveBeenCalledWith(identity("google"));
  });

  it("never removes the only way to sign in", async () => {
    getUserIdentities.mockResolvedValueOnce({ data: { identities: [identity("google")] }, error: null });
    expect(await unlinkProviderAction({ ok: false }, fd({ provider: "google" }))).toEqual({ ok: false, code: "last" });
    expect(unlinkIdentity).not.toHaveBeenCalled();
  });

  it("ignores an unknown provider name", async () => {
    expect(await unlinkProviderAction({ ok: false }, fd({ provider: "email" }))).toEqual({ ok: false, code: "error" });
    expect(getUserIdentities).not.toHaveBeenCalled();
  });
});
