import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AudiencePage } from "@/features/audience-pages/audience-page";
import { AUDIENCE_PAGES } from "@/features/landing/brand/landing-sections";
import { AUDIENCE_SLUGS, isAudienceSlug } from "@/lib/taxonomy/audiences";
import { getSessionIdentity } from "@/server/auth/session";

/** Audience landing pages: /for/individuals, /companies, /showrooms, /designers-engineers, /professionals (Change Proposal §05–§09). */
export const dynamicParams = false;
export const generateStaticParams = () => AUDIENCE_SLUGS.map((audience) => ({ audience }));

export async function generateMetadata({ params }: { params: Promise<{ audience: string }> }): Promise<Metadata> {
  const { audience } = await params;
  if (!isAudienceSlug(audience)) return {};
  const page = AUDIENCE_PAGES[audience];
  return { title: `${page.title} | علاء الدين`, description: page.intro };
}

export default async function AudienceRoute({ params }: { params: Promise<{ audience: string }> }) {
  const { audience } = await params;
  if (!isAudienceSlug(audience)) notFound();
  // The session only decides whether the call to action says "my account"; the page itself is public.
  return <AudiencePage slug={audience} signedIn={(await getSessionIdentity()) !== null} />;
}
