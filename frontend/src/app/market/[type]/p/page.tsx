import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { isMarketplacePreviewEnabled } from "@/lib/env";
import { PRODUCT_CODE_RE, productPagePath, withQuery } from "@/lib/marketplace/product-link";
import { privilegedStorageClient } from "@/server/storage/media";
import { ProductView } from "./product-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Marketplace product | Aladdin",
  robots: { index: false, follow: false },
};

/**
 * The short addresses of a product: the code a seller shares (`/market/AL-7K3Q9/p`) and the slug alone
 * (`/market/<slug>/p`). The segment is named `type` only because the folder shares its level with the type, seller and
 * brand pages. Both move to `/market/<type>/<slug>/p` (the product view decides, and answers 404 for a draft,
 * unpublished or unknown product).
 */
export default async function MarketplaceProductPage({ params, searchParams }: { params: Promise<{ type: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { type: ref } = await params;
  if (!/^[A-Za-z0-9-]{1,120}$/.test(ref)) notFound();
  if (isMarketplacePreviewEnabled() && PRODUCT_CODE_RE.test(ref)) {
    const { data, error } = await privilegedStorageClient().rpc("marketplace_public_product_by_code", { p_code: ref.toUpperCase() });
    const row = Array.isArray(data) ? (data[0] as { slug?: string } | undefined) : undefined;
    if (!error && row?.slug) redirect(withQuery(productPagePath(row.slug), await searchParams));
  }
  const slug = ref.toLowerCase();
  if (slug !== ref) redirect(withQuery(productPagePath(slug), await searchParams));
  return ProductView({ params: Promise.resolve({ slug }), searchParams });
}
