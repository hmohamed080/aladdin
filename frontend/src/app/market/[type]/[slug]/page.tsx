import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { isMarketplacePreviewEnabled } from "@/lib/env";
import { productPagePath, withQuery } from "@/lib/marketplace/product-link";
import { loadPublicProduct } from "@/server/queries/marketplace-public";
import { ProductView } from "../../products/[slug]/product-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Marketplace product | Aladdin",
  robots: { index: false, follow: false },
};

/** The product page, `/market/<type>/<slug>`. A wrong type in the address is corrected by a redirect. */
export default async function MarketplaceTypedProductPage({ params, searchParams }: { params: Promise<{ type: string; slug: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { type, slug } = await params;
  if (!/^[a-z0-9_]{1,60}$/.test(type) || !/^[a-z0-9-]{1,120}$/.test(slug)) notFound();
  if (isMarketplacePreviewEnabled()) {
    const product = await loadPublicProduct(slug);
    if (product && product.product_type_key !== type) redirect(withQuery(productPagePath(slug, product.product_type_key), await searchParams));
  }
  return ProductView({ params: Promise.resolve({ slug }), searchParams });
}
