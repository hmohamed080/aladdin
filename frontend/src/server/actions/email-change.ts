"use server";

import { revalidatePath } from "next/cache";
import { getServerSupabase } from "@/lib/supabase/server";
import { isCraftsmanLoginAlias } from "@/lib/auth/craftsman-login-alias";
import { confirmPasswordAsUser } from "@/server/auth/installer-security";

/**
 * Changing the sign-in email, in two steps:
 *   1. the caller enters the new address and the account PASSWORD. The database
 *      checks the password (`account_password_confirm`, no CAPTCHA grant) and
 *      issues a single-use receipt for exactly that address; Supabase Auth then
 *      mails a 6-digit code to the NEW address;
 *   2. the code is verified. Only then does the email change, and every OTHER
 *      session of the account is signed out. The old address then gets Auth's
 *      "email changed" notice.
 * The protection is NOT this action: a signed-in caller can call Auth directly.
 * It is the `email_change_password_guard` trigger (20261128160008), which refuses
 * to start a change without spending that receipt. It must be applied before
 * Auth's "secure email change" is turned off (this flow takes one code only).
 * Phone-registered accounts have no real email (an internal login key stands in)
 * and cannot use this.
 */

export type EmailChangeState = {
  step: "start" | "code" | "done";
  email?: string;
  code?: "invalid" | "same" | "password" | "no_password" | "unavailable" | "throttled" | "phone_account" | "token" | "error";
};

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const CODE = /^\d{6}$/;

export async function startEmailChangeAction(_prev: EmailChangeState, fd: FormData): Promise<EmailChangeState> {
  // Not named "email": browsers autofill that name with the CURRENT address.
  const email = String(fd.get("newEmail") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!EMAIL.test(email) || email.length > 254 || !password) return { step: "start", email, code: "invalid" };

  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return { step: "start", code: "error" };
  if (isCraftsmanLoginAlias(user.email)) return { step: "start", email, code: "phone_account" };
  if (user.email.toLowerCase() === email) return { step: "start", email, code: "same" };

  // Step-up: a fresh password check, not trust in the existing session. The receipt it
  // issues is what the database guard spends when Auth stores the pending address.
  const confirmation = await confirmPasswordAsUser(supabase, "email.change", email, password);
  if (!confirmation.ok) {
    const codes = { wrong_password: "password", locked: "throttled", no_password: "no_password", unavailable: "error" } as const;
    return { step: "start", email, code: codes[confirmation.reason] };
  }

  const { error } = await supabase.auth.updateUser({ email });
  if (error) {
    if (error.status === 429) return { step: "start", email, code: "throttled" };
    // An address another account already holds is refused; the wording never names whose it is.
    return { step: "start", email, code: error.status === 422 ? "unavailable" : "error" };
  }
  return { step: "code", email };
}

export async function confirmEmailChangeAction(_prev: EmailChangeState, fd: FormData): Promise<EmailChangeState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const token = String(fd.get("token") ?? "").trim();
  if (!EMAIL.test(email)) return { step: "start", code: "error" };
  if (!CODE.test(token)) return { step: "code", email, code: "token" };

  const supabase = await getServerSupabase();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email_change" });
  if (error) return { step: "code", email, code: error.status === 429 ? "throttled" : "token" };

  // Auth is the authority on whether the change happened.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user?.email?.toLowerCase() !== email) return { step: "start", email, code: "error" };
  await supabase.auth.signOut({ scope: "others" });
  revalidatePath("/home/settings");
  revalidatePath("/home/settings/email");
  return { step: "done", email };
}
