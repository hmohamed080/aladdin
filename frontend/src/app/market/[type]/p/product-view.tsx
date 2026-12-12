import { getServerSupabase } from "@/lib/supabase/server";
import { withUnits } from "@/features/marketplace/live/live-format";
import { MarketplaceImagesProvider } from "@/features/marketplace/live/image-urls";
import { marketplacePublicImageUrls } from "@/server/media/marketplace-public-images";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ClosedState } from "@/features/marketplace/live/closed-state";
import { placeFromParams } from "@/features/marketplace/live/delivery-model";
import { publicSellerLogoSrc } from "@/server/media/seller-logo";
import { LiveProduct } from "@/features/marketplace/live/live-product";
import { loadMarketFrame } from "@/features/marketplace/home/market-frame";
import { MarketplaceShell } from "@/features/marketplace/marketplace-shell";
import { isMarketplacePreviewEnabled } from "@/lib/env";
import { productPagePath, withQuery } from "@/lib/marketplace/product-link";
import { LOCALE_COOKIE, directionFor, resolveLocale } from "@/lib/i18n/config";
import { I18nProvider } from "@/lib/i18n/provider";
import { publicMarketplacePdfExists } from "@/server/media/marketplace-pdf-bytes";
import { loadPublicMarketplaceVideo } from "@/server/media/marketplace-video";
import { loadPublicReviews } from "@/server/queries/marketplace-reviews";
import { loadPublicCatalogPage, loadPublicDelivery, loadPublicOpen, loadPublicProduct, loadPublicUnits, loadPublicWarranty } from "@/server/queries/marketplace-public";

/**
 * Live product page. A draft, unpublished, archived, suspended-seller or out-of-stock product is a plain 404; while the
 * platform team has the Marketplace closed the page shows the closed state. The buyer's place for the delivery block
 * comes from `?gov=&area=`.
 */
export async function ProductView({ params, searchParams, typeKey }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>>; typeKey?: string }) {
  // Closed release flag: every deep link lands on the "coming soon" page.
  if (!isMarketplacePreviewEnabled()) redirect("/market");
  const { slug } = await params;
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) notFound();
  const store = await cookies();
  const locale = resolveLocale(store.get(LOCALE_COOKIE)?.value);
  const dir = directionFor(locale);
  if (!(await loadPublicOpen())) {
    return (
      <I18nProvider locale={locale} dir={dir}>
        <MarketplaceShell {...(await loadMarketFrame(locale))}>
          <ClosedState locale={locale} />
        </MarketplaceShell>
      </I18nProvider>
    );
  }
  const sp = await searchParams;
  const place = placeFromParams(sp.gov, sp.area);
  const [product, terms] = await Promise.all([loadPublicProduct(slug), loadPublicDelivery(slug, place)]);
  if (!product) notFound();
  // One address per product: a missing or wrong type moves to the right one, keeping the query.
  if (product.product_type_key !== typeKey) redirect(withQuery(productPagePath(product.slug, product.product_type_key), sp));
  const [related, frame] = await Promise.all([
    loadPublicCatalogPage({ category: product.category_key, sort: "newest", page: 1, place }),
    loadMarketFrame(locale, { activeType: product.product_type_key, contained: true }),
  ]);
  const similar = (related?.items ?? []).filter((item) => item.slug !== product.slug);
  const [hasPdf, video, warrantyMonths, units, reviews, sellerLogo] = await Promise.all([publicMarketplacePdfExists(slug), loadPublicMarketplaceVideo(slug), loadPublicWarranty(slug), loadPublicUnits(slug), loadPublicReviews(slug), publicSellerLogoSrc(product.seller_slug)]);
  const images = await marketplacePublicImageUrls(await getServerSupabase(), [...product.images.map((image) => image.image_id), ...similar.flatMap((item) => item.image_ids ?? [item.image_id])]);
  return (
    <I18nProvider locale={locale} dir={dir}>
      <MarketplaceShell {...frame}>
        <MarketplaceImagesProvider images={images}>
          {/* keyed: moving to another product must restart the gallery and the variant choice */}
          <LiveProduct key={product.slug} reviews={reviews} product={withUnits(product, units)} terms={terms} warrantyMonths={warrantyMonths} similar={similar} pdfUrl={hasPdf ? `/market/pdf/${slug}` : null} video={video} sellerLogo={sellerLogo} />
        </MarketplaceImagesProvider>
      </MarketplaceShell>
    </I18nProvider>
  );
}
