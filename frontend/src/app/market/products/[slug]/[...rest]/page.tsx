import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { isMarketplacePreviewEnabled } from "@/lib/env";
import { PRODUCT_CODE_RE, productLinkPath } from "@/lib/marketplace/product-link";
import { privilegedStorageClient } from "@/server/storage/media";
import MarketplaceProductPage from "../page";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Marketplace product | Aladdin",
  robots: { index: false, follow: false },
};

/**
 * The product link a seller shares: `/market/products/<type>/<code>` (more keys in front of the code when the catalogue
 * grows a deeper tree). The code, the last part, alone identifies the product; the keys before it are corrected by a
 * redirect when they do not match the product's own. A code that matches nothing public is a plain 404, exactly like a
 * draft product.
 */
export default async function MarketplaceProductByCodePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; rest: string[] }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  if (!isMarketplacePreviewEnabled()) redirect("/market");
  const { slug: first, rest } = await params;
  const segments = [first, ...rest].map((s) => decodeURIComponent(s));
  const code = segments[segments.length - 1] ?? "";
  if (segments.length > 6 || !PRODUCT_CODE_RE.test(code)) notFound();

  const { data, error } = await privilegedStorageClient().rpc("marketplace_public_product_by_code", { p_code: code });
  const row = Array.isArray(data) ? (data[0] as { slug?: string; path?: string[] } | undefined) : undefined;
  if (error || !row?.slug) notFound();

  const canonical = productLinkPath(row.path ?? [], code.toUpperCase());
  const asked = productLinkPath(segments.slice(0, -1), code);
  if (canonical !== asked) {
    const sp = await searchParams;
    const query = new URLSearchParams(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string")).toString();
    redirect(query ? `${canonical}?${query}` : canonical);
  }
  // the normal product page, for the product behind the code
  return MarketplaceProductPage({ params: Promise.resolve({ slug: row.slug }), searchParams });
}
