import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { canonicalBrands } from "@/lib/marketplace/brand-slug";
import { loadPublicFacets } from "@/server/queries/marketplace-public";
import MarketplacePage from "../../page";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Marketplace | Aladdin",
  robots: { index: false, follow: false },
};

/**
 * `/market/<brand>/<brand>` or `/market/<type>/<brand>/<brand>`: the catalogue filtered by brands, the way Noon shows
 * `/apple/samsung`. When the first segment is a product type the rest are brands, otherwise every segment is a brand.
 * The brands appear in alphabetical order: any other order moves to that one address; a repeated, malformed or unknown
 * brand is a 404 (so an old product address is not read as a list of brands).
 */
export default async function MarketplaceBrandsPage({ params, searchParams }: { params: Promise<{ type: string; brands: string[] }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { type: first, brands: rest } = await params;
  const segments = [first, ...rest].map((s) => decodeURIComponent(s));
  if (segments.length > 13) notFound();
  const facets = await loadPublicFacets(null);
  const firstIsType = facets.categories.some((c) => c.types.some((t) => t.key === segments[0]));
  const type = firstIsType ? segments[0] : "";
  const asked = firstIsType ? segments.slice(1) : segments;
  const brands = canonicalBrands(asked);
  if (brands.length !== asked.length || brands.length === 0) notFound();
  // An empty catalogue (closed or unreadable) knows no brands; the catalogue page answers that itself.
  if (facets.categories.length > 0 && !brands.every((brand) => facets.brands.some((b) => b.key === brand))) notFound();
  const canonical = `/${[...(type ? [type] : []), ...brands].join("/")}`;
  if (canonical !== `/${segments.join("/")}`) {
    const query = new URLSearchParams(Object.entries(await searchParams).filter((e): e is [string, string] => typeof e[1] === "string")).toString();
    redirect(`/market${canonical}${query ? `?${query}` : ""}`);
  }
  return MarketplacePage({ searchParams: Promise.resolve({ ...(await searchParams), ...(type ? { type } : {}), brand: brands.join(",") }) });
}
