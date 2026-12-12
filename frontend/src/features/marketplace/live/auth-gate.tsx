"use client";

import { EnvelopeSimpleIcon, LightbulbIcon, XIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useActionState, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { OtpInput } from "@/components/ui/otp-input";
import { PasswordInput } from "@/features/auth/password-preview/password-input";
import { PasswordSignUpForm } from "@/features/auth/password-preview/sign-up-form";
import { TurnstileWidget } from "@/features/auth/password-preview/turnstile-widget";
import { classifySignInIdentifier } from "@/lib/auth/sign-in-identifier";
import { useI18n } from "@/lib/i18n/context";
import { requestEmailOtp, verifyEmailOtp } from "@/server/actions/auth";
import { passwordSignIn } from "@/server/actions/auth-password-preview";
import type { Locale } from "../marketplace-types";
import styles from "./auth-gate.module.css";
import { forgetPlace, markSignUp } from "./return-to-place";
import { wishlistCopy } from "./wishlist-copy";

const PICTURES = ["wallpaper", "curtains", "wood-alternative", "interior-doors", "paints", "marble-alternative", "vinyl-flooring", "panels", "posters", "cornice"];
const RESEND_SECONDS = 60;

/** Enough of the address to recognise it, without showing all of it on a shared screen. */
export function maskEmail(email: string): string {
  const [name = "", domain = ""] = email.split("@");
  return name.length <= 6 ? email : `${name.slice(0, 4)}…${name.slice(-2)}@${domain}`;
}

/**
 * "Sign in or create an account", asked in place when a guest does something only an account can do. Both happen here:
 * signing in with the password or with a code sent to the email, and the sign-up form, through the same server actions
 * (and CAPTCHA) as the /auth pages.
 */
export function AuthGate({ locale, returnTo, onClose, initialMode = "sign-in", reason = "wishlist" }: { locale: Locale; returnTo: string; onClose: () => void; initialMode?: "sign-in" | "sign-up"; /** why they are asked: decides the line under the heading */ reason?: "wishlist" | "account" }) {
  const dismiss = () => {
    forgetPlace();
    onClose();
  };
  const t = wishlistCopy[locale];
  const { t: message } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [mode, setMode] = useState<"sign-in" | "sign-up">(initialMode);
  const [identifier, setIdentifier] = useState("");
  const [step, setStep] = useState<"start" | "password" | "code">("start");
  const [wait, setWait] = useState(0);
  const [password, passwordAction, signingIn] = useActionState(passwordSignIn, { ok: false });
  const [sent, sendAction, sending] = useActionState(requestEmailOtp, { ok: false });
  const [verified, verifyAction, verifying] = useActionState(verifyEmailOtp, { ok: false });
  // Mounted outside whatever asked for it: inside a product card, the card's picture and text styles would reach in.
  const [host] = useState(() => document.querySelector("[data-market-root]") ?? document.body);

  const kind = classifySignInIdentifier(identifier)?.kind;
  const email = kind === "email" ? identifier.trim().toLowerCase() : "";

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || dialog.open) return;
    // the top layer keeps the dialog above the header and out of any card that clips its content
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }, []);

  useEffect(() => {
    if (!sent.ok) return;
    setStep("code");
    setWait(RESEND_SECONDS);
  }, [sent]);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setTimeout(() => setWait((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  const next = (e: FormEvent) => {
    e.preventDefault();
    if (kind) setStep("password");
  };
  const failure = (code: string | undefined) => (code ? <p role="alert" className={styles.error}>{message(code)}</p> : null);

  return createPortal(
    <dialog
      ref={ref}
      className={styles.gate}
      aria-labelledby={titleId}
      onClose={dismiss}
      onClick={(e) => {
        // a product card opens its page on a click: nothing inside the dialog may reach it
        e.stopPropagation();
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div className={styles.panel}>
        {step === "start" && mode === "sign-in" ? (
          <div className={styles.collage} aria-hidden="true">
            {PICTURES.map((name) => (
              // eslint-disable-next-line @next/next/no-img-element -- small decorative artwork from /public
              <img key={name} src={`/assets/pages/marketplace/type-${name}.webp`} alt="" decoding="async" />
            ))}
          </div>
        ) : null}
        <button type="button" className={styles.close} aria-label={t.close} onClick={dismiss}>
          <XIcon size={20} weight="bold" aria-hidden="true" />
        </button>

        {step === "start" ? (
          <div className={`${styles.form} ${mode === "sign-up" ? styles.short : ""}`}>
            <h2 id={titleId} data-plain>{t.hello}</h2>
            <p>{reason === "account" ? t.accountText : t.signInText}</p>
            <div className={styles.tabs} role="tablist">
              {([["sign-in", t.signIn], ["sign-up", t.signUp]] as const).map(([key, label]) => (
                <button key={key} type="button" role="tab" aria-selected={mode === key} onClick={() => { setMode(key); markSignUp(key === "sign-up"); }}>{label}</button>
              ))}
            </div>
            {mode === "sign-in" ? (
              <form className={styles.stack} onSubmit={next}>
                <input
                  type="text"
                  name="identifier"
                  className={styles.field}
                  dir="auto"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={254}
                  aria-label={t.identifier}
                  placeholder={t.identifier}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                />
                <button type="submit" className={styles.primary} disabled={!kind}>{t.next}</button>
              </form>
            ) : (
              // the sign-up form of /auth/sign-up itself, with every rule, consent and its code step
              <div className={styles.signUp}>
                <PasswordSignUpForm defaultContact={identifier} next={returnTo} />
              </div>
            )}
          </div>
        ) : step === "password" ? (
          <div className={`${styles.form} ${styles.short}`}>
            <h2 id={titleId} data-plain>{t.passwordTitle}</h2>
            <p className={styles.who}>
              <bdi dir="ltr">{identifier.trim()}</bdi>
              <button type="button" className={styles.change} onClick={() => setStep("start")}>{t.change}</button>
            </p>
            <form className={styles.stack} action={passwordAction}>
              <input type="hidden" name="identifier" value={identifier.trim()} />
              <input type="hidden" name="next" value={returnTo} />
              {failure(password.code)}
              <PasswordInput name="password" autoComplete="current-password" required aria-label={t.password} placeholder={t.password} />
              <TurnstileWidget name="captchaToken" action="sign-in" appearance="interaction-only" resetKey={password} />
              <button type="submit" className={styles.primary} disabled={signingIn}>{t.signIn}</button>
            </form>
            {/* a code goes to an email address; a mobile number signs in with its password */}
            {email ? (
              <form className={styles.stack} action={sendAction}>
                <input type="hidden" name="email" value={email} />
                {failure(sent.ok ? undefined : sent.code)}
                <TurnstileWidget name="captchaToken" action="sign-in" appearance="interaction-only" resetKey={sent} />
                <button type="submit" className={styles.secondary} disabled={sending}>{t.withCode}</button>
              </form>
            ) : null}
            <Link href="/auth/forgot-password" prefetch={false} className={styles.link}>{t.forgot}</Link>
          </div>
        ) : (
          <div className={`${styles.form} ${styles.short}`}>
            <h2 id={titleId} data-plain>{t.codeTitle}</h2>
            <p className={styles.who}>
              <EnvelopeSimpleIcon size={20} aria-hidden="true" />
              <bdi dir="ltr">{maskEmail(email)}</bdi>
              <button type="button" className={styles.change} onClick={() => setStep("start")}>{t.change}</button>
            </p>
            <form className={`${styles.stack} ${styles.code}`} action={verifyAction}>
              <input type="hidden" name="email" value={email} />
              <input type="hidden" name="next" value={returnTo} />
              <OtpInput name="token" autoFocus error={Boolean(verified.code)} />
              {failure(verified.code)}
              <button type="submit" className={styles.primary} disabled={verifying}>{t.signIn}</button>
            </form>
            <p>{t.noCode}</p>
            <form className={styles.stack} action={sendAction}>
              <input type="hidden" name="email" value={email} />
              {failure(sent.ok ? undefined : sent.code)}
              <TurnstileWidget name="captchaToken" action="sign-in" appearance="interaction-only" resetKey={sent} />
              <button type="submit" className={styles.link} disabled={sending || wait > 0}>{wait > 0 ? t.resendIn(wait) : t.resend}</button>
            </form>
            <p className={styles.tip}><LightbulbIcon size={22} weight="fill" aria-hidden="true" />{t.tip}</p>
            <button type="button" className={styles.link} onClick={() => setStep("password")}>{t.withPassword}</button>
          </div>
        )}
      </div>
    </dialog>,
    host,
  );
}
