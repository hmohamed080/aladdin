import { cookies } from "next/headers";
import { getServerSupabase } from "@/lib/supabase/server";
import { adminSummary } from "@/server/queries/admin";
import { loadOrganizationsDirectory, loadUsersDirectory } from "@/server/queries/admin-directory";
import { dashboardUserCards } from "@/lib/admin/dashboard-user-counts";
import { dashboardOrgCards } from "@/lib/admin/dashboard-org-counts";
import { dashboardStatusBreakdown, type StatusTabCounts } from "@/lib/admin/dashboard-status-breakdown";
import { previewDashboardExtras } from "@/server/queries/admin-preview";
import { createTranslator, getMessages } from "@/lib/i18n/translate";
import { formatCount } from "@/lib/ui/format";
import { resolveLocale, LOCALE_COOKIE } from "@/lib/i18n/config";
import { AdminHeader, DistList } from "@/features/admin/parts";
import { Card, SectionTitle, StatePanel } from "@/components/ui/primitives";
import { StatTiles, type Tile } from "@/components/ui/stat-tiles";
import {
  UsersIcon,
  TrendingUpIcon,
  ClockIcon,
  BadgeCheckIcon,
  XIcon,
  AlertIcon,
  BuildingIcon,
  ShieldIcon,
  HandshakeIcon,
} from "@/components/ui/icons";
import { requireAdminRoute } from "@/server/authorization/admin";

export const dynamic = "force-dynamic";

/**
 * Dashboard — an operational command center, kept deliberately focused.
 *
 * Reads the SAME `adminSummary()` the real `/admin` dashboard uses, plus one
 * additional real read (`previewDashboardExtras()`, kept in the preview's own
 * query file so `adminSummary()` and the live dashboard stay untouched). Every
 * KPI card is a real count and behaves as a filter link into the surface that
 * owns that data — never a dead number.
 *
 * The two distributions are Users by status and Organizations by status, counted
 * the same way as the directory tabs (zeros included).
 *
 * Two things this page deliberately does NOT have, both explicit Product
 * Owner direction: the large Recent Activity list (Audit/each subject's own
 * Activity tab already own that surface), and — as of Phase 0C — a separate
 * "Needs attention" panel (Phase 0B had one; the Product Owner decided the
 * KPI/status cards above already communicate operational state on their
 * own, and a second panel repeating the same signal was noise, not signal).
 */
export default async function AdminPreviewDashboardPage() {
  await requireAdminRoute("/admin");
  const supabase = await getServerSupabase();
  const store = await cookies();
  const locale = resolveLocale(store.get(LOCALE_COOKIE)?.value);
  const m = getMessages(locale);
  const t = createTranslator(locale);
  const [s, extras, tabs, orgTabs] = await Promise.all([
    adminSummary(supabase),
    previewDashboardExtras(supabase),
    // The same tab counts the Users directory shows, so each card equals the list it links to.
    loadUsersDirectory(supabase, { search: null, status: null, accountType: null, verification: null, governorate: null, page: 1, pageSize: 10, sort: "registered:desc" }),
    // The same tab counts the Organizations directory shows (approval), so each organization card equals the list it links to.
    loadOrganizationsDirectory(supabase, { search: null, status: null, orgType: null, page: 1, pageSize: 10, sort: "registered:desc" }),
  ]);

  // Every user number on this page is the Users directory's own count (`admin_users_directory().counts`), never a tally of
  // fetched rows, so the dashboard and /admin/users cannot disagree. A dash when that read fails.
  const totalUsers: number | string = tabs.ok ? tabs.data.counts.all : "—";
  // Pending / Verified / Rejected are the Users directory's own tab counts (a dash when that read fails).
  const userCards = dashboardUserCards(tabs);
  const verifiedUsers = userCards.verified;
  const pendingUsers = userCards.pending;
  const suspendedUsers: number | string = tabs.ok ? tabs.data.counts.suspended : "—";
  // Organization APPROVAL cards are the directory's own tab counts (a dash when that read fails).
  const orgCards = dashboardOrgCards(orgTabs);
  // `orgsTotal` counts every stored organization, archived ones included; the Organizations directory
  // lists non-archived ones only. Say so on the tile instead of leaving the two numbers to disagree.
  const archivedOrgs = s.orgsByStatus.archived ?? 0;

  const cards = m.admin.preview.dashboard.cards;
  const tiles: Tile[] = [
    { label: cards.totalUsers, value: totalUsers, Icon: UsersIcon, href: "/admin/users" },
    {
      label: cards.newRegistrations,
      value: extras.newRegistrationsThisWeek,
      Icon: TrendingUpIcon,
      tone: "info",
      href: "/admin/users",
    },
    {
      label: cards.pendingVerification,
      value: pendingUsers,
      Icon: ClockIcon,
      tone: "warning",
      href: "/admin/users?status=pending",
    },
    {
      label: cards.verifiedApproved,
      value: verifiedUsers,
      Icon: BadgeCheckIcon,
      tone: "success",
      href: "/admin/users?status=verified",
    },
    {
      label: cards.rejected,
      value: userCards.rejected,
      Icon: XIcon,
      tone: "danger",
      href: "/admin/users?status=rejected",
    },
    {
      label: cards.suspendedUsers,
      value: suspendedUsers,
      Icon: AlertIcon,
      tone: "warning",
      href: "/admin/users?status=suspended",
    },
    {
      label: cards.organizations,
      value: orgCards.all,
      hint: archivedOrgs > 0 ? t("admin.preview.dashboard.cards.organizationsIncludesArchived", { n: formatCount(archivedOrgs, locale) }) : undefined,
      Icon: BuildingIcon,
      href: "/admin/organizations",
    },
    {
      label: cards.pendingOrgVerification,
      value: orgCards.pending,
      Icon: ClockIcon,
      tone: "warning",
      href: "/admin/organizations?status=pending",
    },
    {
      label: cards.pendingNetworkReferrals,
      value: extras.pendingReferralsTotal,
      Icon: HandshakeIcon,
      tone: "info",
      href: "/admin/review",
    },
    {
      label: cards.approvedOrgs,
      value: orgCards.approved,
      Icon: BadgeCheckIcon,
      tone: "success",
      href: "/admin/organizations?status=verified",
    },
    {
      label: cards.rejectedOrgs,
      value: orgCards.rejected,
      Icon: XIcon,
      tone: "danger",
      href: "/admin/organizations?status=rejected",
    },
    {
      label: cards.suspendedOrgs,
      value: orgCards.suspended,
      Icon: ShieldIcon,
      tone: "warning",
      href: "/admin/organizations?status=suspended",
    },
  ];

  // The distributions use the directory tab counts too, never the raw `users.status` / `organizations.status`
  // lifecycle values, which count differently from the tabs of the same name.
  const dash = m.admin.preview.dashboard;
  const tabLabels = m.admin.preview.users.statusTabs;
  const distribution = (counts: StatusTabCounts, otherLabel: string) =>
    dashboardStatusBreakdown(counts).map((r) => ({ label: r.key === "other" ? otherLabel : tabLabels[r.key], value: r.value }));
  const userStatusEntries = tabs.ok ? distribution(tabs.data.counts, dash.usersWithoutRequest) : null;
  const orgStatusEntries = orgTabs.ok ? distribution(orgTabs.data.counts, dash.orgsDraftOrArchived) : null;

  return (
    <div className="flex flex-col gap-xl">
      <AdminHeader locale={locale} title={m.admin.preview.dashboard.title} subtitle={m.admin.preview.dashboard.subtitle} />

      <StatTiles tiles={tiles} locale={locale} layout="grid" columns={5} />

      <section className="grid gap-lg tablet:grid-cols-2">
        <Card className="flex flex-col gap-md">
          <SectionTitle>{m.admin.preview.dashboard.usersByStatus}</SectionTitle>
          {userStatusEntries ? <DistList locale={locale} entries={userStatusEntries} /> : <StatePanel title={m.admin.preview.directory.loadError} />}
        </Card>
        <Card className="flex flex-col gap-md">
          <SectionTitle>{m.admin.preview.dashboard.orgsByStatus}</SectionTitle>
          {orgStatusEntries ? <DistList locale={locale} entries={orgStatusEntries} /> : <StatePanel title={m.admin.preview.directory.loadError} />}
        </Card>
      </section>
      <p className="text-label text-fg-muted">{m.admin.preview.dashboard.statusDistributionNote}</p>
    </div>
  );
}
