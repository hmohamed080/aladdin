import { cookies } from "next/headers";
import { getServerSupabase } from "@/lib/supabase/server";
import { adminSummary } from "@/server/queries/admin";
import { getMessages } from "@/lib/i18n/translate";
import { resolveLocale, LOCALE_COOKIE } from "@/lib/i18n/config";
import { formatAdminDate, formatNumber } from "@/lib/ui/format";
import { AdminHeader } from "@/features/admin/parts";
import { Card, SectionTitle } from "@/components/ui/primitives";
import { StatTiles, type Tile } from "@/components/ui/stat-tiles";
import { DonutSplit } from "@/components/ui/charts";
import { AnalyticsRange, type RangePreset } from "@/features/admin/preview/analytics-range";
import { InteractiveTrendChart } from "@/features/admin/preview/interactive-trend-chart";
import { TrendingUpIcon, UsersIcon } from "@/components/ui/icons";
import { requireAdminRoute } from "@/server/authorization/admin";

export const dynamic = "force-dynamic";

const DAY = 86_400_000;

/** A YYYY-MM-DD that is a real calendar day (rejects 2026-00-01 and 2026-02-31, which pass the pattern but are not dates). */
function isRealDay(v: string): boolean {
  if (!ISO_DAY.test(v)) return false;
  const t = Date.parse(v);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === v;
}
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Analytics. Aladdin has NO product-usage tracking table (no page views, clicks, logins or visitor IPs), so this page
 * shows only what the database really holds: total registered users, registrations by account type, and new
 * registrations over the selected range (counted from `users.created_at`). It never invents traffic numbers and never
 * starts tracking anything.
 */
export default async function PreviewAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; from?: string; to?: string; event?: string; persona?: string }>;
}) {
  await requireAdminRoute("/admin/analytics");
  const supabase = await getServerSupabase();
  const store = await cookies();
  const locale = resolveLocale(store.get(LOCALE_COOKIE)?.value);
  const m = getMessages(locale);
  const { range: rangeParam, from: fromParam, to: toParam } = await searchParams;
  const s = await adminSummary(supabase);
  const totalUsers = Object.values(s.usersByStatus).reduce((a, b) => a + b, 0);
  const t = m.admin.preview.analytics;
  const typeLabels = m.accountType as Record<string, string>;

  // Resolve the range. An unknown preset or a malformed / inverted custom pair
  // falls back to Last 7 days — never silently to some other window.
  const now = new Date();
  const todayIso = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString().slice(0, 10);
  let preset: RangePreset = rangeParam === "today" || rangeParam === "30" || rangeParam === "custom" ? rangeParam : "7";
  let fromIso = new Date(Date.parse(todayIso) - 6 * DAY).toISOString().slice(0, 10);
  let toIso = todayIso;
  if (preset === "today") fromIso = todayIso;
  else if (preset === "30") fromIso = new Date(Date.parse(todayIso) - 29 * DAY).toISOString().slice(0, 10);
  else if (preset === "custom") {
    if (fromParam && toParam && isRealDay(fromParam) && isRealDay(toParam) && fromParam <= toParam && toParam <= todayIso) {
      fromIso = fromParam;
      toIso = toParam;
    } else {
      preset = "7";
    }
  }

  const hourly = fromIso === toIso;
  const rangeStart = Date.parse(fromIso);
  const rangeEnd = Date.parse(toIso) + DAY;
  const bucketCount = hourly ? 24 : Math.round((rangeEnd - rangeStart) / DAY);
  const bucketMs = hourly ? 3_600_000 : DAY;
  const signupBuckets = new Array<number>(bucketCount).fill(0);
  const registered = await registrationTimestamps(supabase, new Date(rangeStart).toISOString(), new Date(rangeEnd).toISOString());
  for (const at of registered) {
    const i = Math.floor((Date.parse(at) - rangeStart) / bucketMs);
    if (i >= 0 && i < bucketCount) signupBuckets[i] = (signupBuckets[i] ?? 0) + 1;
  }
  const bucketLabel = (i: number) =>
    hourly
      ? `${formatNumber(i, locale, { minimumIntegerDigits: 2, useGrouping: false })}:00`
      : formatAdminDate(new Date(rangeStart + i * DAY).toISOString(), locale).slice(0, 5);
  const signupsInRange = registered.length;

  const tiles: Tile[] = [
    { label: t.kpi.signups, value: signupsInRange, Icon: TrendingUpIcon, tone: "success" },
    { label: t.kpi.totalRegistered, value: totalUsers, Icon: UsersIcon, tone: "success", href: "/admin/users" },
  ];

  const registrationsSlices = Object.entries(s.usersByType).map(([k, v]) => ({
    label: k === "unknown" ? m.admin.users.businessOnly : (typeLabels[k] ?? k),
    value: v,
  }));

  return (
    <div className="flex flex-col gap-lg">
      <AdminHeader locale={locale} title={t.title} subtitle={t.subtitle} />

      <p role="note" className="text-label text-fg-muted">
        {t.noTrackingNote}
      </p>

      <AnalyticsRange current={preset} from={fromIso} to={toIso} max={todayIso} />

      <StatTiles tiles={tiles} locale={locale} layout="grid" columns={2} />

      <Card className="flex flex-col gap-md">
        <SectionTitle>{t.kpi.signups}</SectionTitle>
        <InteractiveTrendChart
          rangeControls={!hourly}
          ariaLabel={t.kpi.signups}
          series={[{ key: "signups", label: t.kpi.signups, points: signupBuckets.map((value, i) => ({ label: bucketLabel(i), value })) }]}
        />
      </Card>

      <Card className="flex flex-col gap-md">
        <SectionTitle>{t.registrationsByPersona}</SectionTitle>
        <DonutSplit
          slices={registrationsSlices}
          emptyLabel={m.admin.preview.duplicates.none}
          ariaLabel={t.registrationsByPersona}
          centerLabel={m.admin.dashboard.totalUsers}
          formatValue={(v) => formatNumber(v, locale)}
          formatShare={(pct) => `${formatNumber(pct, locale)}%`}
        />
      </Card>
    </div>
  );
}

/** Every registration timestamp in [from, to), paged so the 1000-row PostgREST cap can never truncate it. */
async function registrationTimestamps(supabase: Awaited<ReturnType<typeof getServerSupabase>>, from: string, to: string): Promise<string[]> {
  const out: string[] = [];
  const PAGE = 1000;
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await supabase
      .from("users")
      .select("created_at")
      .gte("created_at", from)
      .lt("created_at", to)
      .order("created_at", { ascending: true })
      .range(offset, offset + PAGE - 1);
    if (error) throw error;
    for (const r of data ?? []) out.push(r.created_at);
    if (!data || data.length < PAGE) return out;
  }
}
