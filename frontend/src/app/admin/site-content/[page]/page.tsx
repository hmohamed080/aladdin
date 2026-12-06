import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { StatePanel } from "@/components/ui/primitives";
import { AdminHeader } from "@/features/admin/parts";
import { SiteContentEditor, type SitePageState } from "@/features/admin/site-content/editor";
import { SiteContentNav } from "@/features/admin/site-content/site-content-nav";
import { LOCALE_COOKIE, resolveLocale } from "@/lib/i18n/config";
import { createTranslator } from "@/lib/i18n/translate";
import { can } from "@/lib/permissions/admin";
import { fromAudience, fromLanding } from "@/lib/site-content/landing-content";
import { sitePageBySlug } from "@/lib/site-content/pages";
import { pageContentSchema } from "@/lib/site-content/schema";
import { getServerSupabase } from "@/lib/supabase/server";
import { isAudienceSlug } from "@/lib/taxonomy/audiences";
import { requireAdminRoute } from "@/server/authorization/admin";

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

/** The landing page and the five audience pages: the same draft, publish and history workflow, edited as forms. */
export default async function SiteContentPageEditor({ params }: { params: Promise<{ page: string }> }) {
  const page = sitePageBySlug((await params).page);
  if (!page || page.kind === "marketplace_home") notFound();
  const access = await requireAdminRoute(`/admin/site-content/${page.slug}`);
  const locale = resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value);
  const t = createTranslator(locale);
  const header = <AdminHeader locale={locale} title={t(page.nameKey)} subtitle={t("siteContent.subtitle")} />;
  const { data, error } = await (await getServerSupabase()).rpc("admin_site_page", { p_key: page.key });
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
  const published = raw.published ? content(raw.published.content) : null;
  const shipped = page.kind === "landing" ? fromLanding() : fromAudience(isAudienceSlug(page.slug) ? page.slug : "individuals");
  const state: SitePageState = {
    draftVersion: raw.draft_version,
    draft: content(raw.draft),
    published: raw.published ? { number: raw.published.number, publishedAt: raw.published.published_at, content: published } : null,
    versions: raw.versions.map((v) => ({ number: v.number, publishedAt: v.published_at })),
    events: raw.events.map((e) => ({ at: e.at, action: e.action, number: e.version_number, reason: e.reason })),
    current: published ?? shipped,
  };
  return (
    <div className="flex flex-col gap-lg" data-testid="admin-site-content">
      {header}
      <SiteContentNav current="pages" t={t} />
      {can(access, "site_content.manage") ? null : <StatePanel tone="neutral" title={t("siteContent.viewOnly")} />}
      <SiteContentEditor state={state} canManage={can(access, "site_content.manage")} categories={[]} page={page} />
    </div>
  );
}
