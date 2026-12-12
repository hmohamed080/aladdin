import { ImpersonationBannerGate } from "@/features/admin-view-as/impersonation-banner-gate";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { JetBrains_Mono } from "next/font/google";
import { LOCALE_COOKIE, resolveLocale, directionFor } from "@/lib/i18n/config";
import { THEME_COOKIE, THEME_BOOTSTRAP, resolveThemePreference } from "@/lib/theme/config";
import { ThemeSync } from "@/components/layout/theme-sync";
import { Toaster } from "@/components/ui/toast";
import { createTranslator } from "@/lib/i18n/translate";
import { GA_MEASUREMENT_ID, gtmBootstrap } from "@/lib/analytics/gtm";
import { readGtmContainerId } from "@/lib/env";
import { AnalyticsConsentBanner } from "@/features/analytics-consent/analytics-consent-banner";
import { bukra, hurme } from "@/features/landing/brand/landing-brand-fonts";
import { ResumeAfterSignUp } from "@/features/marketplace/live/return-to-place";
import "./globals.css";
import "@/styles/engineer-palette.css";

// Design system 2.0: Hurme Geometric Sans (Latin) and 29LT Bukra (Arabic), self-hosted, for the whole app; the stacks
// are declared in src/styles/tokens.css. Bukra is preloaded, Hurme swaps in (see landing-brand-fonts).
// JetBrains Mono stays for codes and OTP boxes and loads only when used.
const jetbrainsMono = JetBrains_Mono({ preload: false, variable: "--font-jetbrains-mono", display: "swap" });

/**
 * Arabic pages only: ask for the Arabic face as soon as its stylesheet is parsed, so it arrives before first paint
 * instead of swapping in after it. `document.fonts.load` resolves the hashed file from the @font-face rules.
 */
function arabicFontWarmup(families: string[]): string {
  return `try{${JSON.stringify(families)}.forEach(function(f){document.fonts.load("1em "+f,"\u0639")})}catch(e){}`;
}

export const metadata: Metadata = {
  title: "Aladdin",
  description:
    "AI-first operating system for Egypt's finishing, construction, interior design, furnishing, and supply sector.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const store = await cookies();
  const locale = resolveLocale(store.get(LOCALE_COOKIE)?.value);
  const dir = directionFor(locale);
  // The stored PREFERENCE, which may be "system" — a value the server cannot
  // resolve, because the OS colour scheme is not part of the request. It is
  // rendered onto <html> for the pre-paint script below to act on.
  const themePref = resolveThemePreference(store.get(THEME_COOKIE)?.value);

  const gtmScript = gtmBootstrap(readGtmContainerId(), GA_MEASUREMENT_ID);

  const fontVariables = [
    hurme.variable,
    bukra.variable,
    jetbrainsMono.variable,
  ].join(" ");

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${fontVariables} ${themePref === "dark" ? "dark" : ""}`}
      data-theme-pref={themePref}
      suppressHydrationWarning
    >
      <head>
        {/* Blocking by design: it must decide `.dark` before the first frame, or
            every dark-mode user sees a white flash on every navigation. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} />
        {locale === "ar" ? (
          <script
            dangerouslySetInnerHTML={{
              __html: arabicFontWarmup([bukra.style.fontFamily]),
            }}
          />
        ) : null}
        {gtmScript ? <script dangerouslySetInnerHTML={{ __html: gtmScript }} /> : null}
      </head>
      <body className="min-h-dvh bg-canvas text-fg" suppressHydrationWarning>
        <ThemeSync />
        {children}
        <ResumeAfterSignUp />
        <ImpersonationBannerGate />
        {/* The one toast region (transient confirmations that outlive the dialog or control that raised them). */}
        <Toaster dismissLabel={createTranslator(locale)("common.close")} />
        {gtmScript ? (
          <AnalyticsConsentBanner
            labels={{
              regionLabel: createTranslator(locale)("analyticsConsent.regionLabel"),
              message: createTranslator(locale)("analyticsConsent.message"),
              accept: createTranslator(locale)("analyticsConsent.accept"),
              reject: createTranslator(locale)("analyticsConsent.reject"),
              policy: createTranslator(locale)("analyticsConsent.policy"),
            }}
          />
        ) : null}
      </body>
    </html>
  );
}
