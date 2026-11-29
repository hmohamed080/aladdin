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

import { confirmEmailChangeAction, startEmailChangeAction, type EmailChangeState } from "./email-change";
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

  it("confirms the password for exactly the new address, then asks Auth to mail the codes", async () => {
    const res = await send("pw", "New@Example.test");
    expect(rpc.mock.calls).toEqual([
      ["account_password_confirm", { p_password: "pw", p_operation: "email.change", p_target: "new@example.test" }],
    ]);
    expect(updateUser).toHaveBeenCalledWith({ email: "new@example.test" });
    expect(rpc.mock.invocationCallOrder[0]).toBeLessThan(updateUser.mock.invocationCallOrder[0]!);
    expect(res).toEqual({ step: "codes", email: "new@example.test", confirmed: { current: false, next: false } });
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
  const OLD = "b-owner@example.test";
  const NEW = "new@example.test";
  const pending = (confirmed = { current: false, next: false }): EmailChangeState => ({ step: "codes", email: NEW, confirmed });
  const HELD = { email: OLD, new_email: NEW };
  beforeEach(() => getUser.mockResolvedValue({ data: { user: HELD } }));
  const confirm = (which: string, prev: EmailChangeState = pending(), token = "123456") =>
    confirmEmailChangeAction(prev, fd({ email: NEW, which, token }));

  it("verifies the current-address code against the address Auth holds, never one from the form", async () => {
    const res = await confirm("current");
    expect(verifyOtp.mock.calls).toEqual([[{ email: OLD, token: "123456", type: "email_change" }]]);
    expect(res).toEqual({ step: "codes", email: NEW, confirmed: { current: true, next: false } });
    expect(signOut).not.toHaveBeenCalled();
  });

  it("verifies the new-address code against the new address and keeps waiting for the other", async () => {
    const res = await confirm("next");
    expect(verifyOtp.mock.calls).toEqual([[{ email: NEW, token: "123456", type: "email_change" }]]);
    expect(res).toEqual({ step: "codes", email: NEW, confirmed: { current: false, next: true } });
  });

  it("keeps the first confirmation when the second code is wrong", async () => {
    verifyOtp.mockResolvedValueOnce({ error: { status: 403 } });
    expect(await confirm("next", pending({ current: true, next: false }))).toEqual({
      step: "codes", email: NEW, confirmed: { current: true, next: false }, code: "token", failed: "next",
    });
    expect(signOut).not.toHaveBeenCalled();
  });

  it("reports a rate-limited code check as throttled", async () => {
    verifyOtp.mockResolvedValueOnce({ error: { status: 429 } });
    expect(await confirm("current")).toMatchObject({ code: "throttled", failed: "current" });
  });

  it.each(["current", "next"])("is done only when Auth reports the new address (last code: %s)", async (which) => {
    getUser
      .mockResolvedValueOnce({ data: { user: HELD } })
      .mockResolvedValueOnce({ data: { user: { email: NEW } } });
    expect(await confirm(which)).toEqual({ step: "done", email: NEW });
    expect(signOut).toHaveBeenCalledWith({ scope: "others" });
  });

  it("is not done while Auth still holds the old email, whatever the earlier state claimed", async () => {
    expect(await confirm("next", pending({ current: true, next: false }))).toMatchObject({ step: "codes" });
    expect(signOut).not.toHaveBeenCalled();
  });

  it.each([
    ["the current email", OLD, HELD],
    ["the current email in other letters", OLD.toUpperCase(), HELD],
    ["an address that is not the pending one", "other@example.test", HELD],
    ["any address when no change is pending", NEW, { email: OLD }],
  ])("refuses %s from the form: no code check, no 'done', no sign-out", async (_label, email, user) => {
    getUser.mockResolvedValue({ data: { user } });
    const res = await confirmEmailChangeAction(pending(), fd({ email, which: "current", token: "123456" }));
    expect(res).toEqual({ step: "start", code: "error" });
    expect(verifyOtp).not.toHaveBeenCalled();
    expect(signOut).not.toHaveBeenCalled();
  });

  it.each(["", "old", "CURRENT"])("rejects an unknown box %j without calling Auth", async (which) => {
    expect(await confirm(which)).toMatchObject({ step: "codes", code: "error" });
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it("rejects a missing or short code before calling Auth, under the box it belongs to", async () => {
    expect(await confirm("current", pending(), "12")).toMatchObject({ code: "token", failed: "current" });
    expect(await confirmEmailChangeAction(pending(), fd({ email: NEW, which: "next" }))).toMatchObject({ code: "token", failed: "next" });
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it("never returns the current address", async () => {
    expect(JSON.stringify(await confirm("current"))).not.toContain(OLD);
  });

  it("does nothing for a visitor without a session", async () => {
    getUser.mockResolvedValueOnce({ data: { user: null } });
    expect(await confirm("current")).toMatchObject({ step: "start", code: "error" });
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
