import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { BRAND_SLUG_RE } from "@/lib/marketplace/brand-slug";
import { loadPublicFacets, loadPublicSeller } from "@/server/queries/marketplace-public";
import { renderSellerStorefront } from "@/features/marketplace/live/seller-page";
import MarketplacePage from "../page";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Marketplace | Aladdin",
  robots: { index: false, follow: false },
};

/**
 * `/market/<x>` is, in this order: a category (no page: back to the market), a product type (the catalogue for that
 * type), a seller storefront, or a brand (the catalogue for that brand). The first that matches wins, so a brand never
 * hides a type or a seller. The folders with a page of their own (`cart`, `checkout`, `orders`, ...) never reach this file.
 * A name that is none of these is a 404: the Marketplace's "this page does not exist" page.
 */
export default async function MarketplaceTypePage({ params, searchParams }: { params: Promise<{ type: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { type } = await params;
  // `/market/sellers` and `/market/products` no longer exist.
  if (type === "products" || type === "sellers") notFound();
  const isTypeKey = /^[a-z0-9_]{1,64}$/.test(type);
  if (!isTypeKey && !BRAND_SLUG_RE.test(type)) notFound();
  const facets = await loadPublicFacets(null);
  if (facets.categories.some((c) => c.key === type)) redirect("/market");
  if (isTypeKey && facets.categories.some((c) => c.types.some((t) => t.key === type))) {
    return MarketplacePage({ searchParams: Promise.resolve({ ...(await searchParams), type }) });
  }
  // an underscore never appears in a seller or brand slug, so an unknown underscored key is simply not found
  if (type.includes("_")) notFound();
  if (await loadPublicSeller(type)) return renderSellerStorefront({ params: Promise.resolve({ slug: type }), searchParams });
  if (facets.brands.some((b) => b.key === type)) {
    return MarketplacePage({ searchParams: Promise.resolve({ ...(await searchParams), brand: type }) });
  }
  // No catalogue at all means the Marketplace is closed or could not be read: the storefront says which.
  if (facets.categories.length === 0) return renderSellerStorefront({ params: Promise.resolve({ slug: type }), searchParams });
  notFound();
}
