import { cookies } from "next/headers";
import { StatePanel } from "@/components/ui/primitives";
import { AdminHeader } from "@/features/admin/parts";
import { PagesList, type PageStatus } from "@/features/admin/site-content/pages-list";
import { SiteContentNav } from "@/features/admin/site-content/site-content-nav";
import { LOCALE_COOKIE, resolveLocale } from "@/lib/i18n/config";
import { createTranslator } from "@/lib/i18n/translate";
import { getServerSupabase } from "@/lib/supabase/server";
import { requireAdminRoute } from "@/server/authorization/admin";

export const dynamic = "force-dynamic";

/** The public pages and what each shows now. `site_content.view` opens it; the database decides again in admin_site_pages(). */
export default async function SiteContentPagesPage() {
  await requireAdminRoute("/admin/site-content");
  const locale = resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value);
  const t = createTranslator(locale);
  const { data, error } = await (await getServerSupabase()).rpc("admin_site_pages");
  const statuses: Record<string, PageStatus> = {};
  for (const row of data ?? []) {
    statuses[row.key] = { hasDraft: row.has_draft, publishedNumber: row.published_number, publishedAt: row.published_at, draftUpdatedAt: row.draft_updated_at };
  }
  return (
    <div className="flex flex-col gap-lg" data-testid="admin-site-pages">
      <AdminHeader locale={locale} title={t("siteContent.title")} subtitle={t("siteContent.pages.subtitle")} />
      <SiteContentNav current="pages" t={t} />
      {error ? <StatePanel tone="danger" title={t(error.code === "42501" ? "siteContent.errors.forbidden" : "siteContent.errors.unavailable")} /> : <PagesList statuses={statuses} t={t} locale={locale} />}
    </div>
  );
}
