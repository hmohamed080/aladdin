import type { Metadata } from "next";
import { cookies } from "next/headers";
import { LandingBrandFooter } from "@/features/landing/brand/landing-brand-footer";
import { bukra, hurme } from "@/features/landing/brand/landing-brand-fonts";
import { LandingBrandHeader } from "@/features/landing/brand/landing-brand-header";
import { MobileFooter } from "@/features/landing/brand/landing-brand-mobile";
import { LandingBrandMobileHeader } from "@/features/landing/brand/landing-brand-mobile-header";
import brand from "@/features/landing/brand/landing-brand.module.css";
import { landingMessages } from "@/features/landing/preview/landing-messages";
import { plansCopy } from "@/features/plans/copy";
import { PlansPage } from "@/features/plans/plans-page";
import { isMarketplaceOrderingEnabled, isMarketplacePreviewEnabled } from "@/lib/env";
import { directionFor, LOCALE_COOKIE, resolveLocale } from "@/lib/i18n/config";
import { I18nMessagesProvider } from "@/lib/i18n/context";
import { resolveThemePreference, THEME_COOKIE } from "@/lib/theme/config";
import { getSessionIdentity } from "@/server/auth/session";
import { loadPublishedPlans } from "@/server/queries/plans";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return { title: plansCopy(resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value)).heading };
}

/** The public subscription plans page, in the landing page's header, footer and colours. */
export default async function PlansRoute() {
  const store = await cookies();
  const locale = resolveLocale(store.get(LOCALE_COOKIE)?.value);
  const theme = resolveThemePreference(store.get(THEME_COOKIE)?.value);
  const dir = directionFor(locale);
  const signedIn = (await getSessionIdentity()) !== null;
  const showCart = isMarketplacePreviewEnabled() && isMarketplaceOrderingEnabled();
  return (
    <I18nMessagesProvider locale={locale} dir={dir} messages={landingMessages(locale)}>
      <div id="top" lang={locale} dir={dir} className={`${brand.page} ${brand.themed} ${hurme.variable} ${bukra.variable}`}>
        <div className={`${brand.onlyDesktop} ${brand.stickyBar}`}>
          <LandingBrandHeader showCart={showCart} signedIn={signedIn} theme={theme} homeHref="/" />
        </div>
        <div className={`${brand.onlyMobile} ${brand.stickyBar}`}>
          <div className={brand.mBar}><LandingBrandMobileHeader showCart={showCart} signedIn={signedIn} locale={locale} theme={theme} homeHref="/" /></div>
        </div>
        <PlansPage doc={await loadPublishedPlans()} locale={locale} signedIn={signedIn} />
        <div className={brand.onlyDesktop}><LandingBrandFooter locale={locale} homeHref="/" /></div>
        <div className={brand.onlyMobile}><MobileFooter locale={locale} homeHref="/" /></div>
      </div>
    </I18nMessagesProvider>
  );
}
