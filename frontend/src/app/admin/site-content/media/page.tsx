import { cookies } from "next/headers";
import { AdminHeader } from "@/features/admin/parts";
import { MediaLibrary } from "@/features/admin/site-content/media-library";
import { SiteContentNav } from "@/features/admin/site-content/site-content-nav";
import { LOCALE_COOKIE, resolveLocale } from "@/lib/i18n/config";
import { createTranslator } from "@/lib/i18n/translate";
import { requireAdminRoute } from "@/server/authorization/admin";

export const dynamic = "force-dynamic";

/** The pictures a page can use. Read only: the pictures ship with the app. */
export default async function SiteContentMediaPage() {
  await requireAdminRoute("/admin/site-content/media");
  const t = createTranslator(resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value));
  return (
    <div className="flex flex-col gap-lg" data-testid="admin-site-media">
      <AdminHeader locale={resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value)} title={t("siteContent.title")} subtitle={t("siteContent.media.subtitle")} />
      <SiteContentNav current="media" t={t} />
      <MediaLibrary />
    </div>
  );
}
