import { AUDIENCE_SLUGS } from "@/lib/taxonomy/audiences";
import type { PageKind } from "./schema";

/** The public pages that have a row in `site_pages` (supabase/migrations/20261206090001_site_content.sql). */
export type SitePageInfo = {
  key: string;
  kind: PageKind;
  /** i18n key of the page's name */
  nameKey: string;
  /** where visitors open it */
  path: string;
  /** the editor opens this page at `/admin/site-content/<slug>` */
  slug: string;
};

export const SITE_PAGES: readonly SitePageInfo[] = [
  { key: "marketplace_home", kind: "marketplace_home", nameKey: "siteContent.pages.names.marketplace_home", path: "/market", slug: "marketplace-home" },
  { key: "landing", kind: "landing", nameKey: "siteContent.pages.names.landing", path: "/", slug: "landing" },
  ...AUDIENCE_SLUGS.map((slug) => ({ key: `audience:${slug}`, kind: "audience" as const, nameKey: `siteContent.pages.names.${slug}`, path: `/for/${slug}`, slug })),
];

export const sitePageByKey = (key: string): SitePageInfo | undefined => SITE_PAGES.find((page) => page.key === key);
export const sitePageBySlug = (slug: string): SitePageInfo | undefined => SITE_PAGES.find((page) => page.slug === slug);
