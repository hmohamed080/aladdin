import { AUDIENCE_SLUGS } from "@/lib/taxonomy/audiences";

/** The public pages that have a row in `site_pages` (supabase/migrations/20261206090001_site_content.sql). */
export type SitePageInfo = {
  key: string;
  /** i18n key of the page's name */
  nameKey: string;
  /** where visitors open it */
  path: string;
  /** the builder opens this page at `/admin/site-content/<slug>`; the others are not editable in it yet */
  builderSlug: string | null;
};

export const SITE_PAGES: readonly SitePageInfo[] = [
  { key: "marketplace_home", nameKey: "siteContent.pages.names.marketplace_home", path: "/market", builderSlug: "marketplace-home" },
  { key: "landing", nameKey: "siteContent.pages.names.landing", path: "/", builderSlug: null },
  ...AUDIENCE_SLUGS.map((slug) => ({ key: `audience:${slug}`, nameKey: `siteContent.pages.names.${slug}`, path: `/for/${slug}`, builderSlug: null })),
];

export const sitePageByKey = (key: string): SitePageInfo | undefined => SITE_PAGES.find((page) => page.key === key);
