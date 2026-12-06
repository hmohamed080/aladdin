import { cookies } from "next/headers";
import { StatePanel } from "@/components/ui/primitives";
import { AdminHeader } from "@/features/admin/parts";
import { SiteContentEditor, type SitePageState } from "@/features/admin/site-content/editor";
import { SiteContentNav } from "@/features/admin/site-content/site-content-nav";
import { isMarketplaceDemoEnabled } from "@/lib/env";
import { LOCALE_COOKIE, resolveLocale } from "@/lib/i18n/config";
import { createTranslator } from "@/lib/i18n/translate";
import { can } from "@/lib/permissions/admin";
import { fromMarketplaceHome } from "@/lib/site-content/marketplace-home";
import { sitePageByKey } from "@/lib/site-content/pages";
import { pageContentSchema } from "@/lib/site-content/schema";
import { getServerSupabase } from "@/lib/supabase/server";
import { requireAdminRoute } from "@/server/authorization/admin";
import { loadMarketplaceHomeContent } from "@/server/queries/marketplace-home";
import { loadPublicFacets } from "@/server/queries/marketplace-public";

export const dynamic = "force-dynamic";

type Raw = {
  draft: unknown;
  draft_version: number;
  published: { number: number; content: unknown; published_at: string } | null;
  versions: { number: number; published_at: string }[];
  events: { at: string; action: string; version_number: number | null; reason: string }[];
};

const content = (raw: unknown) => {
  const parsed = pageContentSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
};

/**
 * The editable public pages. `site_content.view` opens the page; editing and publishing need `site_content.manage`.
 * The database decides on every read and write (admin_site_page and the admin_site_page_* functions).
 */
export default async function SiteContentPage() {
  const access = await requireAdminRoute("/admin/site-content/marketplace-home");
  const locale = resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value);
  const t = createTranslator(locale);
  const supabase = await getServerSupabase();
  const header = <AdminHeader locale={locale} title={t("siteContent.title")} subtitle={t("siteContent.subtitle")} />;
  const { data, error } = await supabase.rpc("admin_site_page", { p_key: "marketplace_home" });
  if (error) {
    return (
      <div className="flex flex-col gap-lg">
        {header}
        <SiteContentNav current="pages" t={t} />
        <StatePanel tone="danger" title={t(error.code === "42501" ? "siteContent.errors.forbidden" : "siteContent.errors.unavailable")} />
      </div>
    );
  }
  const raw = data as unknown as Raw;
  const [live, facets] = await Promise.all([loadMarketplaceHomeContent(isMarketplaceDemoEnabled()), loadPublicFacets(null)]);
  // the published document itself, so that a new draft keeps its order and design settings
  const published = raw.published ? content(raw.published.content) : null;
  const state: SitePageState = {
    draftVersion: raw.draft_version,
    draft: content(raw.draft),
    published: raw.published ? { number: raw.published.number, publishedAt: raw.published.published_at, content: published } : null,
    versions: raw.versions.map((v) => ({ number: v.number, publishedAt: v.published_at })),
    events: raw.events.map((e) => ({ at: e.at, action: e.action, number: e.version_number, reason: e.reason })),
    current: published ?? fromMarketplaceHome(live.content),
  };
  return (
    <div className="flex flex-col gap-lg" data-testid="admin-site-content">
      {header}
      <SiteContentNav current="pages" t={t} />
      {can(access, "site_content.manage") ? null : <StatePanel tone="neutral" title={t("siteContent.viewOnly")} />}
      <SiteContentEditor
        state={state}
        canManage={can(access, "site_content.manage")}
        page={sitePageByKey("marketplace_home")!}
        categories={(facets?.categories ?? []).map((c) => ({ key: c.key, name: locale === "ar" ? c.name_ar : c.name_en }))}
      />
    </div>
  );
}
