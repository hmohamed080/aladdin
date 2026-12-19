import { cookies } from "next/headers";
import { StatePanel } from "@/components/ui/primitives";
import { AdminHeader } from "@/features/admin/parts";
import { PlansEditor, type PlansState } from "@/features/admin/plans/editor";
import { LOCALE_COOKIE, resolveLocale } from "@/lib/i18n/config";
import { createTranslator } from "@/lib/i18n/translate";
import { can } from "@/lib/permissions/admin";
import { plansDocumentSchema } from "@/lib/plans/schema";
import { getServerSupabase } from "@/lib/supabase/server";
import { requireAdminRoute } from "@/server/authorization/admin";

export const dynamic = "force-dynamic";

type Raw = {
  draft_version: number;
  draft: unknown;
  published: { number: number; published_at: string } | null;
  versions: { number: number; published_at: string }[];
  events: { at: string; action: string; version_number: number | null; reason: string }[];
};

/** Subscription plans. `plans.view` opens it; the database decides again in every admin_plans* function. */
export default async function AdminPlansPage() {
  const access = await requireAdminRoute("/admin/plans");
  const locale = resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value);
  const t = createTranslator(locale);
  const { data, error } = await (await getServerSupabase()).rpc("admin_plans");
  const raw = data as unknown as Raw | null;
  const draft = plansDocumentSchema.safeParse(raw?.draft);
  const header = <AdminHeader locale={locale} title={t("plans.title")} subtitle={t("plans.subtitle")} />;
  if (error || !raw || !draft.success) {
    return (
      <div className="flex flex-col gap-lg">
        {header}
        <StatePanel tone="danger" title={t(error?.code === "42501" ? "plans.errors.forbidden" : "plans.errors.unavailable")} />
      </div>
    );
  }
  const state: PlansState = {
    draftVersion: raw.draft_version,
    draft: draft.data,
    published: raw.published ? { number: raw.published.number, publishedAt: raw.published.published_at } : null,
    versions: raw.versions.map((v) => ({ number: v.number, publishedAt: v.published_at })),
    events: raw.events.map((e) => ({ at: e.at, action: e.action, number: e.version_number, reason: e.reason })),
  };
  const canManage = can(access, "plans.manage");
  return (
    <div className="flex flex-col gap-lg" data-testid="admin-plans">
      {header}
      {canManage ? null : <StatePanel tone="neutral" title={t("plans.viewOnly")} />}
      <PlansEditor state={state} canManage={canManage} />
    </div>
  );
}
