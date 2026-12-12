import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { loadMarketFrame } from "@/features/marketplace/home/market-frame";
import { WishlistPage } from "@/features/marketplace/live/wishlist-page";
import { MarketplaceShell } from "@/features/marketplace/marketplace-shell";
import { isMarketplacePreviewEnabled } from "@/lib/env";
import { LOCALE_COOKIE, directionFor, resolveLocale } from "@/lib/i18n/config";
import { I18nProvider } from "@/lib/i18n/provider";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Wishlist | Aladdin Marketplace",
  robots: { index: false, follow: false },
};

/** The saved products. The list lives in the browser, so the page is the same for a guest and a signed-in visitor. */
export default async function MarketplaceWishlistRoute() {
  if (!isMarketplacePreviewEnabled()) redirect("/market");
  const store = await cookies();
  const locale = resolveLocale(store.get(LOCALE_COOKIE)?.value);
  return (
    <I18nProvider locale={locale} dir={directionFor(locale)}>
      <MarketplaceShell {...(await loadMarketFrame(locale))}>
        <WishlistPage locale={locale} />
      </MarketplaceShell>
    </I18nProvider>
  );
}
