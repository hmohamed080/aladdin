import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AudiencePage } from "@/features/audience-pages/audience-page";
import { AUDIENCE_PAGES } from "@/features/landing/brand/landing-sections";
import { AUDIENCE_SLUGS, isAudienceSlug } from "@/lib/taxonomy/audiences";
import { getSessionIdentity } from "@/server/auth/session";
import { loadAudienceSite } from "@/server/queries/site-pages";

/** Audience landing pages: /for/individuals, /companies, /showrooms, /designers-engineers, /professionals (Change Proposal §05–§09). */
export const dynamicParams = false;
export const generateStaticParams = () => AUDIENCE_SLUGS.map((audience) => ({ audience }));

export async function generateMetadata({ params }: { params: Promise<{ audience: string }> }): Promise<Metadata> {
  const { audience } = await params;
  if (!isAudienceSlug(audience)) return {};
  const page = AUDIENCE_PAGES[audience];
  return { title: `${page.title} | علاء الدين`, description: page.intro };
}

export default async function AudienceRoute({ params, searchParams }: { params: Promise<{ audience: string }>; searchParams: Promise<{ draft?: string }> }) {
  const { audience } = await params;
  if (!isAudienceSlug(audience)) notFound();
  // Content and session are independent reads: run them together instead of one after the other.
  const [stored, identity] = await Promise.all([loadAudienceSite(audience, (await searchParams).draft === "1"), getSessionIdentity()]);
  // The session only decides whether the header says "my account"; the page itself is public.
  return <AudiencePage slug={audience} signedIn={identity !== null} content={stored ?? undefined} />;
}
