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
 *      mails a 6-digit code to the current address AND one to the new address;
 *   2. both codes are entered, one at a time, in either order. The email changes
 *      only after both (Auth's "secure email change", which must stay ON), and
 *      every OTHER session of the account is then signed out.
 * Moving the account is NOT prevented by this action: a signed-in caller can
 * call Auth directly and start a change without the password. The two-address
 * confirmation is what stops a change nobody at the current mailbox agreed to.
 * The password step is this app's own requirement.
 * Phone-registered accounts have no real email (an internal login key stands in)
 * and cannot use this.
 */

/** The two mailboxes a code is sent to. The client names a box, never the current address. */
type Mailbox = "current" | "next";

export type EmailChangeState = {
  step: "start" | "codes" | "done";
  /** The NEW address only: the current one never reaches the client. */
  email?: string;
  confirmed?: { current: boolean; next: boolean };
  code?: "invalid" | "same" | "password" | "no_password" | "unavailable" | "throttled" | "phone_account" | "token" | "error";
  /** Which box a code error belongs to. */
  failed?: Mailbox;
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
  return { step: "codes", email, confirmed: { current: false, next: false } };
}

export async function confirmEmailChangeAction(prev: EmailChangeState, fd: FormData): Promise<EmailChangeState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const which = String(fd.get("which") ?? "");
  const token = String(fd.get("token") ?? "").trim();
  if (!EMAIL.test(email)) return { step: "start", code: "error" };
  // What was already confirmed is for display only: "done" is decided by Auth below, never by this.
  const confirmed = prev.confirmed ?? { current: false, next: false };
  const waiting: EmailChangeState = { step: "codes", email, confirmed };
  if (which !== "current" && which !== "next") return { ...waiting, code: "error" };
  if (!CODE.test(token)) return { ...waiting, code: "token", failed: which };

  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return { step: "start", code: "error" };
  // The form's address is the caller's to edit, so only the one Auth holds as pending is
  // accepted. Otherwise the current address, with its own code, would read as "done" and
  // sign the other sessions out although nothing changed.
  if (user.new_email?.toLowerCase() !== email) return { step: "start", code: "error" };

  const { error } = await supabase.auth.verifyOtp({
    email: which === "current" ? user.email : email,
    token,
    type: "email_change",
  });
  if (error) return { ...waiting, code: error.status === 429 ? "throttled" : "token", failed: which };

  // Auth is the authority on whether the change happened.
  const {
    data: { user: after },
  } = await supabase.auth.getUser();
  if (after?.email?.toLowerCase() !== email) return { ...waiting, confirmed: { ...confirmed, [which]: true } };
  await supabase.auth.signOut({ scope: "others" });
  revalidatePath("/home/settings");
  revalidatePath("/home/settings/email");
  return { step: "done", email };
}
