import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isMarketplacePreviewEnabled } from "@/lib/env";
import { productPagePath, withQuery } from "@/lib/marketplace/product-link";
import { loadPublicProduct } from "@/server/queries/marketplace-public";
import { ProductView } from "./product-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Marketplace product | Aladdin",
  robots: { index: false, follow: false },
};

/**
 * The old product address, `/market/products/<slug>`: a public product moves on to `/market/<type>/<slug>`. Anything
 * else (not found, Marketplace closed) is answered here by the product view.
 */
export default async function MarketplaceProductBySlugPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { slug } = await params;
  if (isMarketplacePreviewEnabled() && /^[a-z0-9-]{1,120}$/.test(slug)) {
    const product = await loadPublicProduct(slug);
    if (product) redirect(withQuery(productPagePath(slug, product.product_type_key), await searchParams));
  }
  return ProductView({ params, searchParams });
}
