import { describe, expect, it } from "vitest";
import { isAccountExistsError, isExistingConfirmedAccountResponse } from "./signup-guards";

describe("isExistingConfirmedAccountResponse (the two ways GoTrue says 'this email already has a confirmed account')", () => {
  it("recognises the ERROR shape (local stack): user_already_exists and email_exists", () => {
    expect(isExistingConfirmedAccountResponse({ code: "user_already_exists", status: 422 }, null)).toBe(true);
    expect(isExistingConfirmedAccountResponse({ code: "email_exists", status: 422 }, null)).toBe(true);
    expect(isAccountExistsError({ code: "email_exists" })).toBe(true);
  });

  it("recognises the SUCCESS shape (hosted Supabase): an obfuscated user with EMPTY identities", () => {
    expect(isExistingConfirmedAccountResponse(null, { identities: [] })).toBe(true);
    expect(isExistingConfirmedAccountResponse(undefined, { identities: [] })).toBe(true);
  });

  it("does not block a real sign-up: identity present, identities missing, no user", () => {
    expect(isExistingConfirmedAccountResponse(null, { identities: [{ provider: "email" }] })).toBe(false);
    expect(isExistingConfirmedAccountResponse(null, {})).toBe(false);
    expect(isExistingConfirmedAccountResponse(null, null)).toBe(false);
    expect(isExistingConfirmedAccountResponse(null, undefined)).toBe(false);
    expect(isExistingConfirmedAccountResponse(null, { identities: "not-an-array" })).toBe(false);
  });

  it("never treats any other error as 'existing' (captcha, rate limit, weak password, server failure)", () => {
    for (const error of [{ code: "captcha_failed", status: 400 }, { status: 429 }, { code: "weak_password", status: 422 }, { status: 500 }, { message: "network" }]) {
      expect(isExistingConfirmedAccountResponse(error, { identities: [] })).toBe(false);
      expect(isExistingConfirmedAccountResponse(error, null)).toBe(false);
    }
  });
});
