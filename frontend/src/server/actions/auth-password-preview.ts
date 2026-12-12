"use server";
import { authFormWithinLimit } from "@/lib/auth/form-limits";
import { loginPasswordSchema } from "@/features/auth/password-preview/password-policy";


import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getServerSupabase } from "@/lib/supabase/server";
import { markPasswordAttachedAuthoritatively, resolveSignInEmail, savePendingRegistration, PASSWORD_SET_FLAG } from "@/lib/supabase/admin-server";
import { classifySignInIdentifier } from "@/lib/auth/sign-in-identifier";
import { phoneAuthLimit } from "@/server/auth/phone-auth-limit";
import { CHOICES_BY_KEY } from "@/lib/onboarding/account-types";
import {
  createIsolatedAuthClient,
  encryptRecoveryGrant,
  decryptRecoveryGrant,
  RECOVERY_GRANT_TTL_SECONDS,
} from "@/lib/supabase/recovery-grant";
import { LOCALE_COOKIE, resolveLocale } from "@/lib/i18n/config";
import { sanitizeNext, postAuthDestination, isMarketplaceReturn } from "@/server/auth/next";
import { captchaTokenFrom, isCaptchaFailure } from "@/server/auth/captcha";
import { type GoTrueError, isAccountExistsError, isRateLimitError, padToRegistrationFloor } from "@/server/auth/signup-guards";
import { resolveActiveLanding } from "@/server/queries/landing";
import { accountBasicsPath, needsAccountBasics } from "@/server/queries/account-basics";
import { hasAppAccess, type RegistrationState } from "@/server/queries/registration";
import { isCraftsmanLoginAlias } from "@/lib/auth/craftsman-login-alias";
import type { Database } from "@/types/database.types";
import {
  displayNameSchema,
  emailSchema,
  registrationIssueCode,
  registrationSchema,
  passwordWithContextSchema,
} from "@/features/auth/password-preview/password-policy";

/**
 * Server actions for password-based registration/sign-in/recovery
 * (docs/frontend/auth-password-preview.md). Originally an isolated preview;
 * now PROMOTED to the canonical `/auth/*` routes (sign-up, sign-in,
 * forgot-password/*, finish-registration). The module keeps its historical
 * name; the old `/preview/auth-password/*` URLs are server-side redirects to
 * the canonical ones. The one-time-code actions in
 * `server/actions/auth.ts` still serve `/auth/verify` and `/auth/recovery`,
 * plus the shared `signOut` (see docs/frontend/auth-password-preview.md
 * §Legacy code audit). It deliberately reuses the
 * same primitives production auth already uses (`getServerSupabase`,
 * `sanitizeNext`, `resolveActiveLanding`, `my_registration_state`) rather than
 * inventing a parallel session/authorization model; only the credential
 * mechanism (password instead of a second OTP round-trip) is new.
 *
 * REGISTRATION ARCHITECTURE (revision 4 — promoted to Architecture B,
 * replacing revision 1-3's OTP-first Architecture A): `signUp({email,
 * password})` (`requestPasswordSignUp`) sets the password ATOMICALLY as part
 * of that one call, before any confirmation email is sent and before any
 * session exists (`enable_confirmations=true`, LOCAL ONLY — see
 * `supabase/config.toml`). The confirmation email carries a 6-digit
 * `{{.Token}}` (`[auth.email.template.confirmation]`, same code-based UX as
 * every other OTP in this app); `verifyPasswordSignUp` verifies it with
 * `verifyOtp({type:"signup"})` — the EmailOtpType the installed
 * `@supabase/auth-js` actually defines for this exact case, confirmed by
 * reading its shipped `.d.ts`, not assumed — and that call alone produces a
 * fully authenticated, fully password-usable session. The password is
 * therefore submitted exactly ONCE, to `signUp()`; the OTP step that follows
 * only ever handles the 6-digit code and NEVER re-collects, re-holds, or
 * re-submits the password (no hidden password field, no query/cookie/storage
 * persistence) — see `sign-up-form.tsx`. This has no equivalent of
 * Architecture A's interrupted "confirmed but no password" window, so the
 * `resumePasswordSignUpEmail`/`finishPasswordSignUp` resume machinery
 * revisions 1-3 needed for that gap is gone; `markPasswordAttachedAuthoritatively`
 * is still stamped after a successful verify, but now purely so
 * `migrationEligibility()` (the SEPARATE, unrelated existing-passwordless-user
 * migration flow below) correctly reports "already has a password" for an
 * account that registered through this path — see that function's doc
 * comment. Full investigation, the enumeration-normalization design
 * (`isAccountExistsError` below), and the `enable_confirmations` impact map
 * across every canonical call site: docs/frontend/auth-password-preview.md
 * §Registration architecture.
 *
 * Recovery follows the same OTP-native pattern: `resetPasswordForEmail`
 * sends a 6-digit code (not a magic link). REVISION 3: `verifyOtp({type:
 * "recovery"})` now runs on an ISOLATED, non-cookie-backed client
 * (`createIsolatedAuthClient`) — its resulting session is NEVER persisted
 * into the app's normal Supabase session cookies at all, closing the gap
 * revision 2 only partly closed (a plain marker cookie gated the UI, but a
 * fully-privileged session still existed in the real cookies the whole time).
 * The verified session's access AND refresh tokens are sealed into an
 * encrypted `pwr_grant` cookie (`lib/supabase/recovery-grant.ts`) instead —
 * both, because GoTrue SDK auth methods (`updateUser`, `signOut`) read the
 * CALLING CLIENT's own in-memory session via `setSession`/`_useSession`, not
 * a bare `Authorization` header. Screen 3's one `updateUser` call
 * authenticates by hydrating a FRESH, non-persisting isolated client with
 * `setSession({access_token, refresh_token})` from the grant (never the
 * cookie-backed client), then ends every session for that user on that same
 * hydrated client (global sign-out) and deletes the grant.
 * `features/auth/password-preview/recovery-session.ts`'s `amr` decoder
 * remains a documented negative result (GoTrue's `amr` does not distinguish
 * a recovery OTP from a normal one — empirically verified) — it was never a
 * viable gate, which is *why* isolation had to be architectural rather than
 * a check on the session.
 */

export type PasswordAuthState = { ok: boolean; code?: string; email?: string };

const otpSchema = /^\d{6}$/;
const CONSENT_TYPES = ["terms", "privacy", "pilot"] as const;

// PASSWORD_SET_FLAG imported from admin-server.ts below — it is the single source of truth for the flag name,
// shared with the ONLY code path allowed to write it (see that file's doc comment).

/** Recovery-flow UX cookies. NEVER the OTP or password — only routing state. See docs/frontend/auth-password-preview.md §Forgot password screens. */
const RECOVERY_EMAIL_COOKIE = "pwr_email";
const RECOVERY_SUCCESS_COOKIE = "pwr_success";
/**
 * The recovery-grant cookie (`lib/supabase/recovery-grant.ts`) — an
 * AES-256-GCM-encrypted blob, not a boolean flag. Revision 2 of this flow
 * (pre-rollout) gated Screen 3 on a plain `"1"` marker cookie set after `verifyOtp`
 * succeeded on the NORMAL cookie-backed client — which meant a fully
 * privileged Supabase session was, in fact, established in the app's real
 * session cookies for the whole window between Screen 2 and Screen 3.
 * Revision 3 closes that: `verifyRecoveryCode` now runs `verifyOtp` on an
 * ISOLATED, non-persisting client (`createIsolatedAuthClient`) whose result
 * never touches `getServerSupabase()`'s cookies at all, and seals only the
 * resulting access token into this cookie. The normal app middleware and the
 * normal Supabase client never see or interpret it — there is no session for
 * them to see. See docs/frontend/auth-password-preview.md
 * §Recovery-session isolation for the full design and the explicit
 * `/b2b`/`/admin`/RLS-denial tests.
 */
const RECOVERY_GRANT_COOKIE = "pwr_grant";
const RECOVERY_FLOW_PATH = "/auth/forgot-password";
/** UX target ~10 minutes (§7) — Supabase's own `otp_expiry` is a single project-wide value shared with the existing
 * passwordless flow's OTP (currently 3600s) and cannot be scoped per-type in `supabase/config.toml`; this cookie
 * lifetime (and the "may be stale" hint it drives) is an application-level UX target, not a security boundary —
 * the code remains cryptographically valid per Supabase's own expiry until that fires. See docs/frontend/auth-password-preview.md §OTP security. */
const RECOVERY_COOKIE_MAX_AGE_SECONDS = 600;

/**
 * Interrupted-registration routing cookie: the EMAIL an unfinished email
 * registration is waiting on, so a refresh, a closed tab or a later visit to
 * `/auth/continue-registration` lands straight on the code step. httpOnly,
 * path-scoped, 30 minutes (the pending-registration/username lease lifetime).
 * Never the password, the code, or any token; set identically whether or not
 * an account exists, so it reveals nothing. Cleared on a successful verify.
 */
const REGISTRATION_EMAIL_COOKIE = "reg_email";
const REGISTRATION_COOKIE_PATH = "/auth";
const REGISTRATION_COOKIE_MAX_AGE_SECONDS = 30 * 60;

async function rememberRegistrationEmail(email: string): Promise<void> {
  (await cookies()).set(REGISTRATION_EMAIL_COOKIE, email, {
    httpOnly: true,
    sameSite: "lax",
    path: REGISTRATION_COOKIE_PATH,
    maxAge: REGISTRATION_COOKIE_MAX_AGE_SECONDS,
  });
}

/**
 * "Log in instead" hand-off from the sign-up warning: the identifier the person already typed (email or mobile number) is carried to the
 * sign-in field through this short-lived httpOnly cookie, NEVER through the URL (an address or phone number in a query string ends up in
 * logs, history and Referer headers). It holds only text the same person just typed, is re-validated by the sign-in classifier before it
 * is used, expires in two minutes and is dropped by the next sign-in attempt.
 */
const SIGN_IN_PREFILL_COOKIE = "signin_prefill";
const SIGN_IN_PREFILL_PATH = "/auth";
const SIGN_IN_PREFILL_MAX_AGE_SECONDS = 120;

/**
 * GOTRUE-VALIDATED CAPTCHA (server/auth/captcha.ts). Every operation in this
 * module that GoTrue itself processes - signUp, resend, resetPasswordForEmail,
 * signInWithPassword - forwards the Turnstile token through the supported
 * `captchaToken` option and lets GoTrue judge it. That judgement is only real
 * where Supabase Auth's CAPTCHA protection (`[auth.captcha]`, Turnstile) is
 * ON; where it is off, the presence check below is all there is (ADR-0023,
 * docs/frontend/auth-captcha.md). The application does NOT also call
 * Siteverify for these tokens: a Turnstile token is single-use, so a second
 * validation would fail with `timeout-or-duplicate`. A missing token is
 * refused HERE, before any GoTrue call, so no email is sent and no account is
 * touched for an unchallenged request. Fails closed. Never exposes
 * Cloudflare's or GoTrue's own error text.
 */
const CAPTCHA_REQUIRED = "authPasswordPreview.error.captchaRequired";
const CAPTCHA_REJECTED = "authPasswordPreview.error.captchaRejected";

function requireCaptcha(formData: FormData): { token: string } | { code: string } {
  const token = captchaTokenFrom(formData);
  return token ? { token } : { code: CAPTCHA_REQUIRED };
}



/** Maps a `verifyOtp` failure to GoTrue's own documented codes; anything else stays generic. */
function verifyFailureCode(error: GoTrueError): string {
  if (error.code === "otp_expired") return "authPasswordPreview.error.otpExpired";
  if (isRateLimitError(error)) return "authPasswordPreview.error.rateLimited";
  return "authPasswordPreview.error.verifyFailed";
}

/** A weak-password schema rejection message, else the generic GoTrue-side rejection code (defense in depth). Call only after narrowing to the failed branch (`!parsed.success`). */
function passwordIssueCode(parsed: { success: false; error: { issues: { message: string }[] } }): string {
  return (parsed.error.issues[0]?.message as string) ?? "authPasswordPreview.error.passwordTooShort";
}

function passwordSetFailureCode(error: GoTrueError): string {
  if (isRateLimitError(error)) return "authPasswordPreview.error.rateLimited";
  return "authPasswordPreview.error.passwordRejected";
}

/** Absolute URL on the CURRENT request's own origin — never a caller-supplied value. */
async function absoluteUrl(path: string): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "127.0.0.1:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("127.0.0.1") || host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}${path}`;
}

const FINISH_REGISTRATION_PATH = "/auth/finish-registration";

/**
 * Safe diagnostics for a post-OTP registration step that failed: the step and
 * the Postgres error code only — never the name, username, email, password,
 * OTP, session or CAPTCHA token.
 */
/**
 * Safe diagnostics for a sign-up code send GoTrue refused for a reason other
 * than CAPTCHA or a rate limit (typically SMTP: GoTrue answers 500
 * `unexpected_failure` when the mail server rejects it). Status and GoTrue
 * error code only — never the email, password, token or GoTrue's message.
 */
function logSignUpSendFailure(step: "sign_up" | "resend", error: GoTrueError): void {
  console.error(`password registration: ${step} send failed (status ${error.status ?? "unknown"}, code ${error.code ?? "unknown"})`);
}

function logRegistrationStepFailure(step: "account_type" | "display_name", error: { code?: string }): void {
  console.error(`password registration: post-OTP ${step} step failed (code ${error.code ?? "unknown"})`);
}

/**
 * The same post-session redirect chain `verifyEmailOtp` uses in production
 * (registration/invitation continuation → registration-state gate → derived
 * landing). Duplicated here rather than imported/extracted: it was written
 * while this module was still an isolated preview that could not change
 * `server/actions/auth.ts`'s shape. Folding both copies into one shared
 * helper is a deliberate, separately-tested follow-up — not a cleanup-only
 * change (see docs/frontend/auth-password-preview.md).
 */
async function postSessionRedirect(supabase: SupabaseClient<Database>, next: string): Promise<never> {
  if (next.startsWith("/onboarding") || next.startsWith(FINISH_REGISTRATION_PATH) || next.startsWith("/auth/invite/") || next.startsWith("/auth/staff-invitation")) {
    redirect(next);
  }
  const { data: state } = await supabase.rpc("my_registration_state");
  const registrationState = state as RegistrationState;
  // A verified-but-not-yet-access_ready caller (missing account type) is sent to canonical password auth's own minimal
  // finish-registration screen, not the legacy six-step /onboarding wizard — see finish-registration/page.tsx.
  if (registrationState === "account_type_pending") {
    redirect(FINISH_REGISTRATION_PATH);
  }
  if (!hasAppAccess(registrationState)) redirect("/onboarding");

  const landing = await resolveActiveLanding(supabase);
  const destination = postAuthDestination(next, landing);
  // Phone, location and specialties are asked once, for every account (ADR-0026).
  if (await needsAccountBasics(supabase)) redirect(accountBasicsPath(destination));
  redirect(destination);
}

// ---------------------------------------------------------------------------
// Registration — step 1: collect email + password + confirm, submit BOTH to
// `signUp()` in one call (Architecture B). No session is created yet
// (`enable_confirmations=true`); GoTrue emails the 6-digit confirmation code.
// ---------------------------------------------------------------------------
export async function requestPasswordSignUp(
  _prev: PasswordAuthState,
  formData: FormData,
): Promise<PasswordAuthState> {
  if (!authFormWithinLimit(formData)) return { ok: false, code: "authPasswordPreview.error.passwordTooLong" };
  // A field the browser did not send at all is an empty answer, never a raw
  // validator message such as "Expected string, received null".
  const field = (name: string) => formData.get(name) ?? "";
  const parsed = registrationSchema.safeParse({
    displayName: field("displayName"),
    email: field("email"),
    accountType: field("accountType"),
    password: field("password"),
  });
  if (!parsed.success) return { ok: false, code: registrationIssueCode(parsed.error.issues[0]) };

  // Server-side authority for the account-type choice — the client-supplied
  // key is never trusted beyond looking it up here. A comingSoon/transitional
  // key (a forged form submission) is rejected exactly like an unknown one.
  const choice = CHOICES_BY_KEY[parsed.data.accountType];
  if (!choice || choice.comingSoon || choice.transitional) {
    return { ok: false, code: "authPasswordPreview.error.accountTypeRequired", email: parsed.data.email };
  }

  const consented = CONSENT_TYPES.every((type) => formData.get(`consent_${type}`) === "on");
  if (!consented) {
    return { ok: false, code: "authPasswordPreview.error.consentRequired", email: parsed.data.email };
  }

  // No token, no signUp(). GoTrue judges the token itself (single validation).
  const captcha = requireCaptcha(formData);
  if ("code" in captcha) return { ok: false, code: captcha.code, email: parsed.data.email };

  const supabase = await getServerSupabase();

  // The Full Name rides in user METADATA (raw_user_meta_data), which
  // `app.handle_new_user()` already reads to seed profiles.display_name —
  // no new column, no migration. Never app_metadata: the name is profile
  // data, not authorization. It is confirmed through profile_set_display_name
  // only after the OTP proves the email (verifyPasswordSignUp).
  const locale = resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value);
  const callStart = Date.now();

  /**
   * The answer for an email that already belongs to a CONFIRMED account (product decision, 2026-11-12: a person must not wait for a code that
   * will never arrive). This answer is an existence signal, so it is BUDGETED, and the budget is only ever spent here: GoTrue has already judged
   * the CAPTCHA (a garbage token fails earlier and never gets this far), so an unverified request can neither read the answer nor burn anyone's
   * budget. The durable limiter allows 10 explicit answers per IP and 5 per address per 15 minutes (HMAC keys, `email:` namespaced). Once it is
   * spent (or cannot answer) the reply DEGRADES to the neutral "code sent" response a new registration gets, never to a distinguishable "rate
   * limited", so the budget really bounds what can be learned. Nothing is staged for an existing account.
   */
  const existingAccountReply = async (): Promise<PasswordAuthState> => {
    const budget = await phoneAuthLimit("sign-up", `email:${parsed.data.email.toLowerCase()}`, await headers());
    if (budget === "allowed") {
      return { ok: false, code: "authPasswordPreview.error.accountExists", email: parsed.data.email };
    }
    await rememberRegistrationEmail(parsed.data.email);
    // Timing protection: this degraded answer must not arrive faster than a genuine "code sent" (which waits for the mail send), or the
    // difference would reopen the oracle the budget just closed. Both neutral outcomes are padded to the same floor.
    await padToRegistrationFloor(callStart);
    return { ok: true, code: "authPasswordPreview.info.codeSent", email: parsed.data.email };
  };

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { data: { display_name: parsed.data.displayName, locale }, captchaToken: captcha.token },
  });
  if (error) {
    // A failed challenge is judged before any account logic runs, so it says
    // nothing about the email; it is the only error shown as a CAPTCHA error.
    if (isCaptchaFailure(error as GoTrueError)) {
      return { ok: false, code: CAPTCHA_REJECTED, email: parsed.data.email };
    }
    if (isRateLimitError(error as GoTrueError)) {
      return { ok: false, code: "authPasswordPreview.error.rateLimited", email: parsed.data.email };
    }
    // GoTrue refuses the password itself (`weak_password`; with leaked-password protection ON the reasons include `pwned`). It judges the
    // password before it looks at the account, so this answer is the same for a new and an existing e-mail: no enumeration signal.
    if ((error as GoTrueError).code === "weak_password") {
      return { ok: false, code: "authPasswordPreview.error.passwordRejected", email: parsed.data.email };
    }
    // GoTrue that answers a confirmed existing address with an ERROR (the local stack): see existingAccountReply.
    if (isAccountExistsError(error as GoTrueError)) return existingAccountReply();
    logSignUpSendFailure("sign_up", error as GoTrueError);
    return { ok: false, code: "authPasswordPreview.error.sendFailed", email: parsed.data.email };
  }

  // GoTrue that answers a confirmed existing address with SUCCESS (hosted Supabase, email confirmations ON): to stop user enumeration it returns an
  // OBFUSCATED user - a made-up id, no mail sent - whose `identities` array is EMPTY. A genuinely new registration, and a re-sign-up of a still
  // UNCONFIRMED address (GoTrue re-sends the code and returns the real user), both come back with their identity, so only the confirmed case is
  // caught. If a GoTrue version omits `identities` altogether the registration is treated as new (the safe default: never block a real sign-up).
  // The made-up id must never be staged, or the pending-registration table would hold a row for a user that does not exist.
  if (Array.isArray(data?.user?.identities) && data.user.identities.length === 0) return existingAccountReply();

  // Stage the account-type choice NOW, keyed by the user id signUp() just returned — before any confirmation, so a refresh/restart on
  // the OTP step does not lose the choice (see Increment 6, supabase/migrations/20260924090006_pending_registrations.sql). Never the
  // password, never a username (none exists any more). Best-effort: verifyPasswordSignUp falls back to the finish-registration
  // recovery screen if this is ever lost.
  if (data?.user) {
    await savePendingRegistration({
      userId: data.user.id,
      audienceKind: choice.track === "business" ? "organization_type" : "persona_type",
      audienceValue: choice.accountType ?? "",
    });
  }

  await rememberRegistrationEmail(parsed.data.email);
  await padToRegistrationFloor(callStart);
  return { ok: true, code: "authPasswordPreview.info.codeSent", email: parsed.data.email };
}

// ---------------------------------------------------------------------------
// Registration — resend the signup confirmation code. Calls GoTrue's own
// `resend()` endpoint — NEVER a second `signUp()` call, which would
// needlessly resubmit (and require re-collecting) the password; `resend()`
// only re-sends the pending confirmation email for an identity that already
// exists from step 1. Takes just the email — the password is never
// resubmitted after its one `signUp()` call above.
//
// Enumeration-normalized the same way as `requestPasswordSignUp`, though
// verified directly against local GoTrue that `resend({type:"signup"})` on
// an ALREADY-CONFIRMED account is already safe on its own: it returns an
// empty `{}` success body with no error and sends no new mail (confirmed via
// Mailpit) — GoTrue itself never surfaces a distinguishing error here. The
// `isAccountExistsError` branch below is defense-in-depth for a future
// GoTrue version that might start erroring on this case, not a currently
// exercised path.
// ---------------------------------------------------------------------------
export async function resendPasswordSignUpCode(
  _prev: PasswordAuthState,
  formData: FormData,
): Promise<PasswordAuthState> {
  if (!authFormWithinLimit(formData)) return { ok: false, code: "authPasswordPreview.error.passwordTooLong" };
  const email = emailSchema.safeParse(formData.get("email"));
  if (!email.success) return { ok: false, code: "authPasswordPreview.error.invalidEmail" };

  const captcha = requireCaptcha(formData);
  if ("code" in captcha) return { ok: false, code: captcha.code, email: email.data };

  // Server-side throttle per email and per IP (HMAC keys only), on top of
  // GoTrue's own per-address interval and project email limit. Neither
  // answer depends on whether the email has an account. Fails closed.
  const limited = await phoneAuthLimit("email-resend", email.data.toLowerCase(), await headers());
  if (limited !== "allowed") {
    return { ok: false, code: limited === "limited" ? "authPasswordPreview.error.rateLimited" : "authPasswordPreview.error.sendFailed", email: email.data };
  }

  const supabase = await getServerSupabase();
  const callStart = Date.now();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: email.data,
    options: { captchaToken: captcha.token },
  });
  if (error) {
    if (isCaptchaFailure(error as GoTrueError)) {
      return { ok: false, code: CAPTCHA_REJECTED, email: email.data };
    }
    if (isRateLimitError(error as GoTrueError)) {
      return { ok: false, code: "authPasswordPreview.error.rateLimited", email: email.data };
    }
    if (!isAccountExistsError(error as GoTrueError)) {
      logSignUpSendFailure("resend", error as GoTrueError);
      return { ok: false, code: "authPasswordPreview.error.sendFailed", email: email.data };
    }
  }
  await rememberRegistrationEmail(email.data);
  await padToRegistrationFloor(callStart);
  return { ok: true, code: "authPasswordPreview.info.codeSent", email: email.data };
}

/** The email an unfinished registration in THIS browser is waiting on, from the httpOnly routing cookie. Never from the URL. */
export async function pendingRegistrationEmail(): Promise<string | null> {
  const value = (await cookies()).get(REGISTRATION_EMAIL_COOKIE)?.value;
  return value && emailSchema.safeParse(value).success ? value : null;
}

/** "Use a different email" on the restored code step: forget the routing cookie only and show a clean sign-up form. Nothing server-side changes. */
export async function forgetPendingRegistration(): Promise<void> {
  (await cookies()).delete({ name: REGISTRATION_EMAIL_COOKIE, path: REGISTRATION_COOKIE_PATH });
  redirect("/auth/sign-up");
}

/**
 * "Log in instead" on the sign-up warning: hands the email or mobile number the person typed to the sign-in field (see
 * SIGN_IN_PREFILL_COOKIE) and navigates there. Anything that is not a valid email or mobile number is dropped, and the person still lands on sign-in.
 */
export async function continueToSignIn(formData: FormData): Promise<void> {
  const raw = formData.get("contact");
  const value = typeof raw === "string" ? raw.trim() : "";
  if (value.length > 0 && value.length <= 254 && classifySignInIdentifier(value)) {
    (await cookies()).set(SIGN_IN_PREFILL_COOKIE, value, {
      httpOnly: true,
      sameSite: "lax",
      path: SIGN_IN_PREFILL_PATH,
      maxAge: SIGN_IN_PREFILL_MAX_AGE_SECONDS,
    });
  }
  redirect("/auth/sign-in");
}

/** The identifier carried by `continueToSignIn`, re-validated; null when there is none or it is no longer a valid email / mobile number. */
export async function signInPrefillIdentifier(): Promise<string | null> {
  const value = (await cookies()).get(SIGN_IN_PREFILL_COOKIE)?.value;
  return value && classifySignInIdentifier(value) ? value : null;
}

// ---------------------------------------------------------------------------
// Registration — step 2: verify the confirmation code. The password was
// already set atomically by `signUp()` in step 1 — this call ONLY confirms
// the email and exchanges the code for a session; the password is NEVER
// re-collected, re-held, or re-submitted here (no password form field exists
// on this step at all — see `sign-up-form.tsx`).
// ---------------------------------------------------------------------------
export async function verifyPasswordSignUp(
  _prev: PasswordAuthState,
  formData: FormData,
): Promise<PasswordAuthState> {
  if (!authFormWithinLimit(formData)) return { ok: false, code: "authPasswordPreview.error.passwordTooLong" };
  const email = emailSchema.safeParse(formData.get("email"));
  const token = formData.get("token");
  if (!email.success) return { ok: false, code: "authPasswordPreview.error.invalidEmail" };
  if (typeof token !== "string" || !otpSchema.test(token)) {
    return { ok: false, code: "authPasswordPreview.error.invalidCode", email: email.data };
  }

  const supabase = await getServerSupabase();
  const { data: verifyData, error: verifyError } = await supabase.auth.verifyOtp({
    email: email.data,
    token,
    type: "signup",
  });
  if (verifyError || !verifyData.user) {
    return { ok: false, code: verifyFailureCode((verifyError ?? {}) as GoTrueError), email: email.data };
  }

  // Authoritative, server-controlled stamp (see `lib/supabase/admin-server.ts`
  // and the module doc comment) — under Architecture B this is no longer
  // covering an interrupted-signup window (signUp() sets the password
  // atomically; there is nothing to resume here). It is stamped purely so
  // `migrationEligibility()` below — a SEPARATE, unrelated flow — correctly
  // reports "already has a password" if this account later reaches the
  // existing-passwordless-user migration page.
  await markPasswordAttachedAuthoritatively(verifyData.user.id);

  // The registration is no longer interrupted: drop the routing cookie.
  (await cookies()).delete({ name: REGISTRATION_EMAIL_COOKIE, path: REGISTRATION_COOKIE_PATH });

  const store = await cookies();
  const locale = resolveLocale(store.get(LOCALE_COOKIE)?.value);
  // Best-effort, matches production sign-up: never block a verified+credentialed
  // session on a consent-write hiccup.
  await supabase.rpc("record_consent", { p_types: [...CONSENT_TYPES], p_locale: locale });

  // Confirm the Full Name collected at Step 1. It is RE-READ from the verified
  // user's own metadata (written by signUp() above, never from this request's
  // form data) and revalidated before the authoritative RPC marks it
  // confirmed. Best-effort: a failure is logged with the error code only and
  // never undoes the verified account/session — the trigger-seeded
  // profiles.display_name stays as the fallback.
  const displayName = displayNameSchema.safeParse(verifyData.user.user_metadata?.display_name);
  if (displayName.success) {
    const { error: displayNameError } = await supabase.rpc("profile_set_display_name", {
      p_display_name: displayName.data,
    });
    if (displayNameError) logRegistrationStepFailure("display_name", displayNameError);
  }

  // Consume the pending registration staged at signUp() time (Increment 6).
  // A session now exists (verifyOtp succeeded above), so this reads
  // auth.uid() itself — no user-id parameter, standard pattern. Everything
  // returned is REVALIDATED by the RPCs it is applied through
  // (onboarding_select_account_type) — the pending row is a convenience
  // cache, never an authority (its `username` column, if the database still
  // returns one, is ignored: there is no username any more). If nothing is
  // returned (the row expired, or the earlier best-effort write never
  // landed), postSessionRedirect below routes to the finish-registration
  // recovery screen based on the resulting registration state — never the
  // legacy wizard.
  const { data: pending } = await supabase.rpc("pending_registration_consume");
  const pendingRow = Array.isArray(pending) ? pending[0] : pending;
  if (pendingRow) {
    const track = pendingRow.audience_kind === "organization_type" ? "business" : "professional";
    const { error: accountTypeError } = await supabase.rpc("onboarding_select_account_type", {
      p_track: track,
      p_account_type: pendingRow.audience_value,
    });
    if (accountTypeError) logRegistrationStepFailure("account_type", accountTypeError);

    if (accountTypeError) redirect(FINISH_REGISTRATION_PATH);
  }

  // A new user who arrived from an employee invitation returns to it, and one who registered from the Marketplace
  // dialog returns to the page they were on; every other `next` is ignored here (`sanitizeNext` has already confined
  // it to a same-origin path). The registration gate still applies to the Marketplace return.
  const requestedNext = sanitizeNext(formData.get("next"));
  return postSessionRedirect(supabase, requestedNext.startsWith("/auth/invite/") || isMarketplaceReturn(requestedNext) ? requestedNext : "/onboarding");
}

/**
 * Migration-page guard: is the current caller signed in, and does their
 * account already have a password attached (via any path — Architecture-B
 * sign-up, migration, or a past reset all stamp the same flag)? Unlike
 * revisions 1-3, there is no "interrupted sign-up" state left to distinguish
 * this from — Architecture B's `signUp()` sets the password atomically, so
 * this is simply the general "does this account have a password" question,
 * asked for an ordinary already-signed-in passwordless user reaching the
 * migration page.
 */
export async function migrationEligibility(): Promise<{ email: string; hasPassword: boolean } | null> {
  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return null;
  await redirectPhoneLoginAccount(supabase, user.email);
  return { email: user.email, hasPassword: user.app_metadata?.[PASSWORD_SET_FLAG] === true };
}

/**
 * Installer phone + password accounts (docs/frontend/installer-phone-auth.md)
 * keep an INTERNAL login alias in `auth.users.email`: a login key, not an
 * address. None of this module's email flows (migration, change password)
 * apply to them, so they are turned away HERE, on the server, before the alias
 * can reach a page payload or an action response. Destination: the account's
 * own settings page once it has app access, otherwise the onboarding gate —
 * the same split every signed-in route in the app already enforces.
 */
async function redirectPhoneLoginAccount(supabase: SupabaseClient<Database>, email: string | null | undefined): Promise<void> {
  if (!isCraftsmanLoginAlias(email)) return;
  const { data: state } = await supabase.rpc("my_registration_state");
  redirect(hasAppAccess(state as RegistrationState) ? "/home/settings" : "/onboarding");
}

// ---------------------------------------------------------------------------
// Sign in — email + password. Anti-enumeration: every failure that is not a
// rate limit returns the SAME generic message, whether the account doesn't
// exist, the password is wrong, the email isn't confirmed, or the account is
// disabled/banned.
// ---------------------------------------------------------------------------
export async function passwordSignIn(
  _prev: PasswordAuthState,
  formData: FormData,
): Promise<PasswordAuthState> {
  if (!authFormWithinLimit(formData)) return { ok: false, code: "authPasswordPreview.error.passwordTooLong" };
  const callStart = Date.now();
  // The hand-off from the sign-up warning has done its job once a sign-in is attempted.
  (await cookies()).delete({ name: SIGN_IN_PREFILL_COOKIE, path: SIGN_IN_PREFILL_PATH });
  const rawIdentifier = typeof formData.get("identifier") === "string" ? String(formData.get("identifier")) : String(formData.get("email") ?? "");
  const identifier = classifySignInIdentifier(rawIdentifier);
  const echo = rawIdentifier.trim();
  const password = formData.get("password");
  if (!identifier || typeof password !== "string" || !loginPasswordSchema.safeParse(password).success) {
    // Input that is neither an email nor a mobile number (including anything that merely looks like an old username - there is no username
    // sign-in any more) is answered exactly like a wrong password, after the same minimum delay as an unknown number.
    await padToRegistrationFloor(callStart);
    return { ok: false, code: "authPasswordPreview.error.invalidCredentials", email: echo };
  }
  // An internal phone login alias is a key the server derives, never something a person types.
  if (identifier.kind === "email" && (isCraftsmanLoginAlias(identifier.value) || !emailSchema.safeParse(identifier.value).success)) {
    return { ok: false, code: "authPasswordPreview.error.invalidCredentials", email: echo };
  }

  // GoTrue's password grant is CAPTCHA-protected whenever `[auth.captcha]` is
  // on (it cannot be scoped per endpoint), so the sign-in form carries an
  // interaction-only Turnstile widget and the token is forwarded for GoTrue to
  // judge. Brute force is additionally bounded by GoTrue's own rate limits.
  const captcha = requireCaptcha(formData);
  if ("code" in captcha) return { ok: false, code: captcha.code, email: echo };

  // A mobile number is resolved to the account's auth email on the server.
  // That lookup is not CAPTCHA- or GoTrue-limited, so it gets the shared
  // durable limiter, and a miss answers exactly like a wrong password, after
  // the same minimum delay, so it reveals nothing about who exists.
  let loginEmail: string | null = identifier.kind === "email" ? identifier.value : null;
  if (identifier.kind === "phone") {
    const limited = await phoneAuthLimit("sign-in", identifier.value.e164, await headers());
    if (limited === "limited") return { ok: false, code: "authPasswordPreview.error.rateLimited", email: echo };
    try {
      loginEmail =
        limited === "allowed"
          ? await resolveSignInEmail({ phoneE164: identifier.value.e164 })
          : null;
    } catch {
      loginEmail = null;
    }
    if (!loginEmail) {
      await padToRegistrationFloor(callStart);
      return { ok: false, code: "authPasswordPreview.error.invalidCredentials", email: echo };
    }
  }

  const supabase = await getServerSupabase();
  const { error } = await supabase.auth.signInWithPassword({
    email: loginEmail as string,
    password,
    options: { captchaToken: captcha.token },
  });
  if (error) {
    if (isCaptchaFailure(error as GoTrueError)) {
      return { ok: false, code: CAPTCHA_REJECTED, email: echo };
    }
    if (isRateLimitError(error as GoTrueError)) {
      return { ok: false, code: "authPasswordPreview.error.rateLimited", email: echo };
    }
    // Deliberately identical for "no such account", "wrong password", "email
    // not confirmed" and "user_banned" — see the module doc comment.
    return { ok: false, code: "authPasswordPreview.error.invalidCredentials", email: echo };
  }

  const next = sanitizeNext(formData.get("next"));
  return postSessionRedirect(supabase, next);
}

// ---------------------------------------------------------------------------
// Forgot password — Screen 1: request a recovery code. Always the same
// neutral response; the destination-email cookie is set identically whether
// or not the account exists, so navigation behavior cannot leak existence.
// ---------------------------------------------------------------------------
export async function requestRecoveryCode(
  _prev: PasswordAuthState,
  formData: FormData,
): Promise<PasswordAuthState> {
  if (!authFormWithinLimit(formData)) return { ok: false, code: "authPasswordPreview.error.passwordTooLong" };
  const email = emailSchema.safeParse(formData.get("email"));
  if (!email.success) return { ok: false, code: "authPasswordPreview.error.invalidEmail" };

  // No token, no recovery email: GoTrue judges the forwarded token itself.
  const captcha = requireCaptcha(formData);
  if ("code" in captcha) return { ok: false, code: captcha.code, email: email.data };

  const isolated = createIsolatedAuthClient();
  const redirectTo = await absoluteUrl(`${RECOVERY_FLOW_PATH}/reset`);
  const { error } = await isolated.auth.resetPasswordForEmail(email.data, { redirectTo, captchaToken: captcha.token });
  if (error && isCaptchaFailure(error as GoTrueError)) {
    return { ok: false, code: CAPTCHA_REJECTED, email: email.data };
  }

  // Rate limiting and a rejected captcha are the only signals allowed to
  // differ (§Forgot-password privacy) — neither reveals whether the account
  // exists, only that this IP/address/challenge failed a neutral check.
  // Every other outcome, including an unknown email (which GoTrue does not
  // even report for this endpoint), takes the identical path below: set the
  // routing cookie and move to Screen 2. Existence can never be inferred
  // from which branch ran.
  if (error && isRateLimitError(error as GoTrueError)) {
    return { ok: false, code: "authPasswordPreview.error.rateLimited", email: email.data };
  }

  const store = await cookies();
  store.set(RECOVERY_EMAIL_COOKIE, email.data, {
    httpOnly: true,
    sameSite: "lax",
    path: RECOVERY_FLOW_PATH,
    maxAge: RECOVERY_COOKIE_MAX_AGE_SECONDS,
  });

  redirect(`${RECOVERY_FLOW_PATH}/verify`);
}

/** Screen 2 reads the destination email server-side only — never from a client-supplied field or the URL. */
export async function recoveryFlowEmail(): Promise<string | null> {
  const store = await cookies();
  return store.get(RECOVERY_EMAIL_COOKIE)?.value ?? null;
}

// ---------------------------------------------------------------------------
// Forgot password — Screen 2: verify the recovery code. Establishes a
// recovery session (Supabase does not scope what it can do — see
// `recovery-session.ts`) and moves to Screen 3.
// ---------------------------------------------------------------------------
export async function verifyRecoveryCode(
  _prev: PasswordAuthState,
  formData: FormData,
): Promise<PasswordAuthState> {
  if (!authFormWithinLimit(formData)) return { ok: false, code: "authPasswordPreview.error.passwordTooLong" };
  const store = await cookies();
  const email = store.get(RECOVERY_EMAIL_COOKIE)?.value;
  const token = formData.get("token");
  if (!email) return { ok: false, code: "authPasswordPreview.error.recoveryStateMissing" };
  if (typeof token !== "string" || !otpSchema.test(token)) {
    return { ok: false, code: "authPasswordPreview.error.invalidCode" };
  }

  // ISOLATED client — this session is NEVER persisted to the app's normal
  // cookies. See the module doc comment and `recovery-grant.ts`'s.
  const isolated = createIsolatedAuthClient();
  const { data, error } = await isolated.auth.verifyOtp({ email, token, type: "recovery" });
  if (error || !data.session) {
    return { ok: false, code: verifyFailureCode((error ?? {}) as GoTrueError) };
  }

  const grant = encryptRecoveryGrant({
    email,
    accessToken: data.session.access_token,
    refreshToken: data.session.refresh_token,
    exp: Date.now() + RECOVERY_GRANT_TTL_SECONDS * 1000,
  });
  store.set(RECOVERY_GRANT_COOKIE, grant, {
    httpOnly: true,
    sameSite: "lax",
    path: RECOVERY_FLOW_PATH,
    maxAge: RECOVERY_GRANT_TTL_SECONDS,
  });

  // Deliberately NOT `redirect()` here — a Server-Action-triggered redirect
  // immediately following a fresh Set-Cookie can resolve the redirect
  // target's page before that response has round-tripped through the
  // browser (see the revision-2 postmortem preserved in git history).
  // Returning `ok: true` and letting the CLIENT navigate guarantees the
  // grant cookie is already committed first.
  return { ok: true };
}

/** Screen 2's resend — same cookie-sourced email, same isolated client, same neutral-safe rate-limit surfacing. */
export async function resendRecoveryCode(
  _prev: PasswordAuthState,
  formData: FormData,
): Promise<PasswordAuthState> {
  if (!authFormWithinLimit(formData)) return { ok: false, code: "authPasswordPreview.error.passwordTooLong" };
  void _prev;
  // The destination email still comes from the server-side cookie, never the
  // form. The form carries only the CAPTCHA token GoTrue requires for a send.
  const captcha = requireCaptcha(formData);
  if ("code" in captcha) return { ok: false, code: captcha.code };
  const store = await cookies();
  const email = store.get(RECOVERY_EMAIL_COOKIE)?.value;
  if (!email) return { ok: false, code: "authPasswordPreview.error.recoveryStateMissing" };

  const isolated = createIsolatedAuthClient();
  const redirectTo = await absoluteUrl(`${RECOVERY_FLOW_PATH}/reset`);
  const { error } = await isolated.auth.resetPasswordForEmail(email, { redirectTo, captchaToken: captcha.token });
  if (error && isCaptchaFailure(error as GoTrueError)) {
    return { ok: false, code: CAPTCHA_REJECTED, email };
  }
  if (error && isRateLimitError(error as GoTrueError)) {
    return { ok: false, code: "authPasswordPreview.error.rateLimited", email };
  }
  return { ok: true, code: "authPasswordPreview.info.resetSent", email };
}

/**
 * Screen 3's page guard. Deliberately NOT a session check — there is no
 * session to check; the isolated recovery flow never created one in the
 * app's normal cookies. Decrypting the grant IS the authorization check.
 */
export async function requireRecoverySession(): Promise<{ email: string } | null> {
  const store = await cookies();
  const grant = decryptRecoveryGrant(store.get(RECOVERY_GRANT_COOKIE)?.value);
  if (!grant) return null;
  return { email: grant.email };
}

// ---------------------------------------------------------------------------
// Forgot password — Screen 3: set the new password. Re-decrypts and
// re-validates the grant here (not just at the page level — defense in
// depth against a page-guard bypass). Authenticates the ONE `updateUser`
// call with the recovery grant's bearer token via the existing
// explicit-Bearer-token client — never the cookie-backed one, so this still
// never creates or touches a normal app session. On success: ends every
// session this user holds (the recovery grant's own included) and requires
// a fresh Email + Password sign-in rather than continuing into the app.
// ---------------------------------------------------------------------------
export async function resetPasswordAndSignOut(
  _prev: PasswordAuthState,
  formData: FormData,
): Promise<PasswordAuthState> {
  if (!authFormWithinLimit(formData)) return { ok: false, code: "authPasswordPreview.error.passwordTooLong" };
  const store = await cookies();
  const grant = decryptRecoveryGrant(store.get(RECOVERY_GRANT_COOKIE)?.value);
  if (!grant) {
    return { ok: false, code: "authPasswordPreview.error.recoveryStateMissing" };
  }

  const parsed = passwordWithContextSchema([grant.email]).safeParse(formData.get("password"));
  const confirm = formData.get("confirmPassword");
  if (!parsed.success) {
    return { ok: false, code: passwordIssueCode(parsed) };
  }
  if (parsed.data !== confirm) {
    return { ok: false, code: "authPasswordPreview.error.passwordMismatch" };
  }

  // A fresh, isolated, non-persisting client — NOT `createServerSupabaseClient`
  // (a bare `Authorization` header is not enough for GoTrue SDK auth methods;
  // they read the CLIENT's own in-memory session via `_useSession`, so the
  // session has to be explicitly hydrated with `setSession` first). This
  // client is thrown away at the end of this call — its in-memory session
  // never touches the app's normal cookies either way.
  const recoveryClient = createIsolatedAuthClient();
  const { error: sessionError } = await recoveryClient.auth.setSession({
    access_token: grant.accessToken,
    refresh_token: grant.refreshToken,
  });
  if (sessionError) {
    return { ok: false, code: "authPasswordPreview.error.recoveryStateMissing" };
  }

  const { data: updateData, error } = await recoveryClient.auth.updateUser({ password: parsed.data });
  if (error || !updateData.user) {
    return { ok: false, code: passwordSetFailureCode((error ?? {}) as GoTrueError) };
  }

  await markPasswordAttachedAuthoritatively(updateData.user.id);

  // Supabase's `password_changed` notification email fires on this update
  // when [auth.email.notification.password_changed] is enabled — see
  // docs/frontend/auth-password-preview.md §Password-change notification.

  // §5: end every session this user holds, via the SAME hydrated recovery
  // session (the recovery grant's own session included). `scope:"global"` is
  // named explicitly even though it is the default. Documented Supabase
  // limitation: this revokes refresh tokens, but an already-issued ACCESS
  // TOKEN (JWT) some other tab/device is holding stays valid until it
  // naturally expires (`jwt_expiry`, 3600s locally) — global sign-out is not
  // instant revocation of a live access token. See the same doc section.
  await recoveryClient.auth.signOut({ scope: "global" });

  store.delete({ name: RECOVERY_EMAIL_COOKIE, path: RECOVERY_FLOW_PATH });
  store.delete({ name: RECOVERY_GRANT_COOKIE, path: RECOVERY_FLOW_PATH });
  store.set(RECOVERY_SUCCESS_COOKIE, "1", { httpOnly: true, sameSite: "lax", path: RECOVERY_FLOW_PATH, maxAge: 60 });

  redirect(`${RECOVERY_FLOW_PATH}/success`);
}

/**
 * Screen 4's gate: only reachable immediately after a real reset in THIS
 * browser. Called from the Screen 4 Server COMPONENT (not a Server Action),
 * which Next.js only allows to READ cookies — writing/deleting one there
 * throws ("Cookies can only be modified in a Server Action or Route
 * Handler"). So this does not delete the cookie; the 60s `maxAge` set in
 * `resetPasswordAndSignOut` is what keeps it one-time-in-practice — a
 * refresh within that short window still shows success, which is an
 * accepted, deliberately narrow tradeoff (not a security boundary: the
 * account's session was already ended by the time this cookie exists).
 */
export async function consumeRecoverySuccess(): Promise<boolean> {
  const store = await cookies();
  return store.get(RECOVERY_SUCCESS_COOKIE)?.value === "1";
}

// ---------------------------------------------------------------------------
// Existing-passwordless-user migration: an already-signed-in caller with no
// password sets one. Step-up verification via `reauthenticate()` (a fresh
// nonce emailed to the caller's own confirmed address) rather than trusting
// the existing session alone — this is a sensitive, credential-adding change.
// ---------------------------------------------------------------------------
export async function requestMigrationCode(_prev: PasswordAuthState, _formData: FormData): Promise<PasswordAuthState> {
  void _prev;
  void _formData;
  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, code: "authPasswordPreview.error.sessionExpired" };
  await redirectPhoneLoginAccount(supabase, user.email);

  const { error } = await supabase.auth.reauthenticate();
  if (error) {
    if (isRateLimitError(error as GoTrueError)) {
      return { ok: false, code: "authPasswordPreview.error.rateLimited" };
    }
    return { ok: false, code: "authPasswordPreview.error.sendFailed" };
  }
  return { ok: true, code: "authPasswordPreview.info.codeSent", email: user.email ?? undefined };
}

export async function completeMigration(
  _prev: PasswordAuthState,
  formData: FormData,
): Promise<PasswordAuthState> {
  if (!authFormWithinLimit(formData)) return { ok: false, code: "authPasswordPreview.error.passwordTooLong" };
  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, code: "authPasswordPreview.error.sessionExpired" };
  await redirectPhoneLoginAccount(supabase, user.email);

  const nonce = formData.get("token");
  if (typeof nonce !== "string" || !otpSchema.test(nonce)) {
    return { ok: false, code: "authPasswordPreview.error.invalidCode" };
  }
  const parsed = passwordWithContextSchema([user.email ?? ""]).safeParse(formData.get("password"));
  const confirm = formData.get("confirmPassword");
  if (!parsed.success) return { ok: false, code: passwordIssueCode(parsed) };
  if (parsed.data !== confirm) return { ok: false, code: "authPasswordPreview.error.passwordMismatch" };

  const { error } = await supabase.auth.updateUser({ password: parsed.data, nonce });
  if (error) {
    return { ok: false, code: passwordSetFailureCode(error as GoTrueError) };
  }
  await markPasswordAttachedAuthoritatively(user.id);
  return { ok: true, code: "authPasswordPreview.migration.done" };
}

// ---------------------------------------------------------------------------
// Authenticated Change Password — distinct from Forgot Password. Requires the
// CURRENT password (re-verified via `signInWithPassword`, matching the
// supplied reference UI's "Current Password" field), not the existing
// session alone.
// ---------------------------------------------------------------------------
export async function changePassword(
  _prev: PasswordAuthState,
  formData: FormData,
): Promise<PasswordAuthState> {
  if (!authFormWithinLimit(formData)) return { ok: false, code: "authPasswordPreview.error.passwordTooLong" };
  const supabase = await getServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return { ok: false, code: "authPasswordPreview.error.sessionExpired" };
  await redirectPhoneLoginAccount(supabase, user.email);

  const currentPassword = formData.get("currentPassword");
  if (typeof currentPassword !== "string" || !loginPasswordSchema.safeParse(currentPassword).success) {
    return { ok: false, code: "authPasswordPreview.error.currentPasswordRequired" };
  }
  // The current-password check is a password grant, which GoTrue protects with
  // CAPTCHA, so it carries a token. It runs on an ISOLATED, non-persisting
  // client: a grant on the cookie-backed client would mint and store a NEW
  // session in place of the caller's own. The isolated session is revoked
  // immediately and never reaches the browser.
  const captcha = requireCaptcha(formData);
  if ("code" in captcha) return { ok: false, code: captcha.code };
  const checker = createIsolatedAuthClient();
  const { error: reauthError } = await checker.auth.signInWithPassword({
    email: user.email,
    password: currentPassword,
    options: { captchaToken: captcha.token },
  });
  if (reauthError) {
    if (isCaptchaFailure(reauthError as GoTrueError)) {
      return { ok: false, code: CAPTCHA_REJECTED };
    }
    if (isRateLimitError(reauthError as GoTrueError)) {
      return { ok: false, code: "authPasswordPreview.error.rateLimited" };
    }
    return { ok: false, code: "authPasswordPreview.error.currentPasswordWrong" };
  }
  try { await checker.auth.signOut({ scope: "local" }); } catch { /* best effort: the throwaway session expires on its own */ }

  const parsed = passwordWithContextSchema([user.email]).safeParse(formData.get("newPassword"));
  const confirm = formData.get("confirmNewPassword");
  if (!parsed.success) return { ok: false, code: passwordIssueCode(parsed) };
  if (parsed.data !== confirm) return { ok: false, code: "authPasswordPreview.error.passwordMismatch" };
  if (parsed.data === currentPassword) {
    return { ok: false, code: "authPasswordPreview.error.samePassword" };
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) return { ok: false, code: passwordSetFailureCode(error as GoTrueError) };

  // §5-equivalent for an authenticated change: keep this session, but end
  // every OTHER one, matching "changing your password should not leave a
  // stolen session valid elsewhere."
  await supabase.auth.signOut({ scope: "others" });

  return { ok: true, code: "authPasswordPreview.changePassword.done" };
}

/** Sign out and return to the canonical sign-in screen. */
export async function previewSignOut(): Promise<void> {
  const supabase = await getServerSupabase();
  await supabase.auth.signOut();
  redirect("/auth/sign-in");
}
