import { cookies } from "next/headers";
import MarketplaceProviders from "@/app/market/layout";
import { directionFor, LOCALE_COOKIE, resolveLocale } from "@/lib/i18n/config";
import { I18nMessagesProvider } from "@/lib/i18n/context";
import { resolveThemePreference, THEME_COOKIE } from "@/lib/theme/config";
import { LandingBrand } from "@/features/landing/brand/landing-brand";
import { landingMessages } from "@/features/landing/preview/landing-messages";
import { demoCategories } from "@/features/marketplace/home/demo-content";
import { isMarketplaceDemoEnabled, isMarketplacePreviewEnabled } from "@/lib/env";
import { getServerSupabase } from "@/lib/supabase/server";
import { getSessionIdentity } from "@/server/auth/session";
import { marketplacePublicImageUrls } from "@/server/media/marketplace-public-images";
import { headerCategories } from "@/server/queries/marketplace-home";
import { loadPublicCatalogPage, loadPublicFacets } from "@/server/queries/marketplace-public";
import { loadLandingSite } from "@/server/queries/site-pages";

export const dynamic = "force-dynamic";

/**
 * App entry — THE public Aladdin Landing Page, and the only one `/` ever renders.
 *
 * Brand-identity composition (design-system v1.1.0): `LandingBrand` — header, hero with live platform counts, roles,
 * services, product market preview, how it works, why Aladdin, experience, partners, FAQ, final call to action and
 * footer. It is deliberately NOT chosen by environment: a preview, Production, staging and a plain branch deployment
 * must all serve the same page. The earlier `landing-preview` (LandingMotion > LandingHero + LandingEcosystem)
 * components stay in the repo as reference only and are no longer mounted anywhere.
 */
export default async function RootPage({ searchParams }: { searchParams: Promise<{ draft?: string }> }) {
  // Arabic by default; the navbar switch stores English in the locale cookie. The session is read only so the header offers
  // sign-in to guests alone. The anonymous edge cache skips every request that carries a cookie, so it only holds Arabic.
  const store = await cookies();
  // `?draft=1` shows the saved draft to an Admin who may see it; everyone else gets the published page
  const site = await loadLandingSite((await searchParams).draft === "1");
  const locale = resolveLocale(store.get(LOCALE_COOKIE)?.value);
  const theme = resolveThemePreference(store.get(THEME_COOKIE)?.value);
  // While the Marketplace is open (release flag) the header shows the cart and the product section shows the newest
  // real products with a working "Add to cart". Closed: the sample cards and no cart, and nothing is read.
  const open = isMarketplacePreviewEnabled();
  const live = open ? ((await loadPublicCatalogPage({ sort: "newest", page: 1 }))?.items ?? []).slice(0, 8) : [];
  const images = live.length > 0 ? await marketplacePublicImageUrls(await getServerSupabase(), live.flatMap((item) => [item.image_id, ...(item.image_ids ?? [])])) : {};
  // the same category strip as the Marketplace header
  const categories = live.length === 0 ? [] : isMarketplaceDemoEnabled() ? demoCategories : headerCategories(await loadPublicFacets(null));
  const landing = <LandingBrand site={site} locale={locale} theme={theme} market={{ open, live, images, categories }} signedIn={(await getSessionIdentity()) !== null} />;
  return (
    <I18nMessagesProvider locale={locale} dir={directionFor(locale)} messages={landingMessages(locale)}>
      {/* real products use the Marketplace card, which needs its cart and viewer (wishlist) providers */}
      {live.length > 0 ? <MarketplaceProviders>{landing}</MarketplaceProviders> : landing}
    </I18nMessagesProvider>
  );
}
