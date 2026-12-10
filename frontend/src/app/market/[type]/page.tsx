import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { loadPublicFacets } from "@/server/queries/marketplace-public";
import MarketplacePage from "../page";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Marketplace | Aladdin",
  robots: { index: false, follow: false },
};

/** One product type of the catalogue, `/market/<type>`; the other filters stay in the query. Categories have no page. */
export default async function MarketplaceTypePage({ params, searchParams }: { params: Promise<{ type: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { type } = await params;
  // `products` and `sellers` are folders with no page of their own.
  if (!/^[a-z0-9_]{1,64}$/.test(type) || type === "products" || type === "sellers") notFound();
  if ((await loadPublicFacets(null)).categories.some((c) => c.key === type)) redirect("/market");
  return MarketplacePage({ searchParams: Promise.resolve({ ...(await searchParams), type }) });
}
