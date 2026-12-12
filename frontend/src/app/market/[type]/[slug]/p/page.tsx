import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductView } from "../../p/product-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Marketplace product | Aladdin",
  robots: { index: false, follow: false },
};

/** The product page, `/market/<type>/<slug>/p`. A wrong type in the address is corrected by a redirect. */
export default async function MarketplaceTypedProductPage({ params, searchParams }: { params: Promise<{ type: string; slug: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { type, slug } = await params;
  if (!/^[a-z0-9_]{1,64}$/.test(type) || !/^[a-z0-9-]{1,120}$/.test(slug)) notFound();
  return ProductView({ params: Promise.resolve({ slug }), searchParams, typeKey: type });
}
