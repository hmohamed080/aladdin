import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { loadMarketFrame } from "@/features/marketplace/home/market-frame";
import { MarketplaceShell } from "@/features/marketplace/marketplace-shell";
import { ConfirmedView } from "@/features/marketplace/checkout/confirmed-view";
import { isMarketplaceOrderingEnabled, isMarketplacePreviewEnabled } from "@/lib/env";
import { LOCALE_COOKIE, directionFor, resolveLocale } from "@/lib/i18n/config";
import { I18nProvider } from "@/lib/i18n/provider";
import { requireUser } from "@/server/auth/session";
import { loadBuyerOrder } from "@/server/queries/marketplace-orders-v2";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Thank you | Aladdin Marketplace", robots: { index: false, follow: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Thank-you page after a confirmed checkout. Reads the buyer's own order (the RPC answers not_found for anyone else's). */
export default async function MarketplaceCheckoutConfirmedRoute({ params }: { params: Promise<{ orderId: string }> }) {
  if (!isMarketplacePreviewEnabled()) redirect("/market");
  if (!isMarketplaceOrderingEnabled()) redirect("/market");
  const { orderId } = await params;
  if (!UUID.test(orderId)) notFound();
  await requireUser(`/market/checkout/confirmed/${orderId}`);
  const order = await loadBuyerOrder(orderId);
  if (!order) notFound();
  const locale = resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value);
  const frame = await loadMarketFrame(locale);
  return (
    <I18nProvider locale={locale} dir={directionFor(locale)}>
      <MarketplaceShell {...frame}>
        <ConfirmedView order={order} />
      </MarketplaceShell>
    </I18nProvider>
  );
}
