import { getServerSupabase } from "@/lib/supabase/server";
import { MarketplaceImagesProvider } from "@/features/marketplace/live/image-urls";
import { marketplacePublicImageUrls } from "@/server/media/marketplace-public-images";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LiveCartPage } from "@/features/marketplace/live/live-cart-page";
import { loadMarketFrame } from "@/features/marketplace/home/market-frame";
import { MarketplaceShell } from "@/features/marketplace/marketplace-shell";
import { isMarketplaceOrderingEnabled, isMarketplacePreviewEnabled } from "@/lib/env";
import { LOCALE_COOKIE, directionFor, resolveLocale } from "@/lib/i18n/config";
import { I18nProvider } from "@/lib/i18n/provider";
import { loadBuyerAddresses } from "@/server/queries/marketplace-addresses";
import { loadPublicCatalogPage } from "@/server/queries/marketplace-public";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cart | Aladdin Marketplace",
  robots: { index: false, follow: false },
};

/**
 * The cart of the live Marketplace. What is in the cart lives in the browser; the page asks the
 * database for current prices, availability and each showroom's delivery fee (a read-only server
 * action) and leads to `/market/checkout`. Behind the same two flags as ordering, so it redirects
 * to `/market` wherever ordering is not open.
 */
export default async function MarketplaceCartRoute() {
  // Closed Marketplace: every deep link lands on the "coming soon" page.
  if (!isMarketplacePreviewEnabled()) redirect("/market");
  // Browse-only launch: no cart until ordering is switched on (NEXT_PUBLIC_MARKETPLACE_ORDERING = "true").
  if (!isMarketplaceOrderingEnabled()) redirect("/market");
  const store = await cookies();
  const locale = resolveLocale(store.get(LOCALE_COOKIE)?.value);
  // newest published products for the "recommended for you" shelf (already-in-cart ones are hidden client-side):
  // 44 shown at most, plus a margin for the ones hidden
  const page = await loadPublicCatalogPage({ sort: "newest", page: 1, limit: 60 });
  const suggestions = page?.items ?? [];
  const supabase = await getServerSupabase();
  const images = await marketplacePublicImageUrls(supabase, suggestions.map((item) => item.image_id));
  // the signed-in buyer's own saved addresses, so the cart prices delivery without asking again
  const { data: auth } = await supabase.auth.getUser();
  const saved = auth.user ? await loadBuyerAddresses() : null;
  const frame = await loadMarketFrame(locale);
  return (
    <I18nProvider locale={locale} dir={directionFor(locale)}>
      <MarketplaceShell {...frame}>
        <MarketplaceImagesProvider images={images}>
          <LiveCartPage suggestions={suggestions} addresses={saved?.addresses} />
        </MarketplaceImagesProvider>
      </MarketplaceShell>
    </I18nProvider>
  );
}
