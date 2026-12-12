import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { loadPublicFacets } from "@/server/queries/marketplace-public";
import { renderSellerStorefront } from "@/features/marketplace/live/seller-page";
import MarketplacePage from "../page";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Marketplace | Aladdin",
  robots: { index: false, follow: false },
};

/**
 * `/market/<type>` is one product type of the catalogue (the other filters stay in the query). Any other segment that
 * is a well-formed slug is a seller storefront, `/market/<slug>`; a product type always wins, and the folders that
 * have a page of their own (`cart`, `checkout`, `orders`, ...) never reach this file. Categories have no page.
 */
export default async function MarketplaceTypePage({ params, searchParams }: { params: Promise<{ type: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { type } = await params;
  // `products` is a folder with no page of its own, and `/market/sellers` no longer exists.
  if (type === "products" || type === "sellers") notFound();
  const isTypeKey = /^[a-z0-9_]{1,64}$/.test(type);
  if (!isTypeKey && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(type)) notFound();
  const facets = await loadPublicFacets(null);
  if (facets.categories.some((c) => c.key === type)) redirect("/market");
  if (isTypeKey && facets.categories.some((c) => c.types.some((t) => t.key === type))) {
    return MarketplacePage({ searchParams: Promise.resolve({ ...(await searchParams), type }) });
  }
  // an underscore never appears in a seller slug, so an unknown underscored key is simply not found
  if (type.includes("_")) notFound();
  return renderSellerStorefront({ params: Promise.resolve({ slug: type }), searchParams });
}
