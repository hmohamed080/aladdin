import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { formatCount } from "@/lib/ui/format";
import { LOCALE_COOKIE, resolveLocale } from "@/lib/i18n/config";
import { createTranslator, getMessages } from "@/lib/i18n/translate";
import { requireShowroomContext } from "@/features/showroom-shell/context";
import { SHOWROOM_ROOT } from "@/features/showroom-shell/navigation";
import { ShowroomPageHero, MY_PRODUCTS_HERO_ART } from "@/features/showroom-shell/page-hero";
import { ProductForm } from "@/features/marketplace/seller/product-form";
import { ProductLinkField } from "@/features/marketplace/seller/product-link-field";
import { ProductVideoSection } from "@/features/marketplace/seller/product-video-section";
import { PackageIcon } from "@/components/ui/icons";
import { listMarketplaceGalleryVideos, listMarketplaceVideos } from "@/server/queries/videos";
import { videoEnabled } from "@/server/video/playback";
import {
  loadProductAudiences,
  loadProductTypeSchemas,
  loadSellerProduct,
  loadSellerProductLink,
  loadSellerProductUnits,
} from "@/server/queries/marketplace-seller-catalog";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** /showroom/my-products/[productId]/edit - the one product form, filled from the organization's own unified product. */
export default async function ShowroomEditProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ productId: string }>;
  searchParams: Promise<{ created?: string; imagesFailed?: string; unitsFailed?: string; audiencesFailed?: string }>;
}) {
  const { supabase, org } = await requireShowroomContext();
  if (!org.capabilities.includes("catalog.write") && !org.capabilities.includes("org.manage")) notFound();
  const { productId } = await params;
  if (!UUID.test(productId)) notFound();
  const [product, units, link, schemas, audiences, sp] = await Promise.all([
    loadSellerProduct(supabase, productId),
    loadSellerProductUnits(supabase, productId),
    loadSellerProductLink(supabase, productId),
    loadProductTypeSchemas(supabase),
    loadProductAudiences(supabase, productId),
    searchParams,
  ]);
  // The read refuses another organization's product; one of a business other than the active one is "not found".
  if (!product || product.organizationId !== org.organizationId) notFound();

  const locale = resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value);
  const t = createTranslator(locale);
  const videos = videoEnabled()
    ? await Promise.all([listMarketplaceVideos(product.id), listMarketplaceGalleryVideos(org.organizationId)])
    : null;
  return (
    <div className="flex flex-col gap-md" data-testid="edit-product" data-status={product.status}>
      <ShowroomPageHero
        locale={locale}
        titleId="edit-product-title"
        Icon={PackageIcon}
        art={MY_PRODUCTS_HERO_ART}
        title={t("showroomProducts.editTitle")}
        subtitle={locale === "ar" ? product.nameAr : product.nameEn}
        back={
          <Link href={`${SHOWROOM_ROOT}/my-products`} className="inline-flex w-fit items-center gap-1 rounded-sm border border-strong px-2.5 py-1 text-label text-fg-secondary hover:bg-surface-2 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
            <span aria-hidden="true" className="rtl:rotate-180">←</span>
            {t("showroomProducts.backToList")}
          </Link>
        }
      />
      {Number(sp.imagesFailed) > 0 ? (
        <p role="alert" className="rounded-sm border border-warning/40 bg-warning/10 px-md py-2 text-body text-fg-secondary">
          {getMessages(locale).marketplaceSeller.image.queuedFailed.replace("{count}", formatCount(Math.min(99, Number(sp.imagesFailed)), locale))}
        </p>
      ) : null}
      {sp.unitsFailed ? (
        <p role="alert" className="rounded-sm border border-warning/40 bg-warning/10 px-md py-2 text-body text-fg-secondary">
          {getMessages(locale).marketplaceSeller.form.unitsFailed}
        </p>
      ) : null}
      {sp.audiencesFailed ? (
        <p role="alert" className="rounded-sm border border-warning/40 bg-warning/10 px-md py-2 text-body text-warning">{t("showroomProducts.audience.saveFailed")}</p>
      ) : null}
      {link ? <ProductLinkField path={link.path} code={link.code} /> : null}
      <ProductForm
        unified
        key={product.id}
        organizationId={org.organizationId}
        schemas={schemas}
        product={product}
        units={units}
        audiences={audiences}
        notice={sp.created ? getMessages(locale).marketplaceSeller.created : undefined}
      />
      {videos ? <ProductVideoSection productId={product.id} current={videos[0][0] ?? null} gallery={videos[1]} /> : null}
    </div>
  );
}
