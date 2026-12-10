import { cookies } from "next/headers";
import { getServerSupabase } from "@/lib/supabase/server";
import { getCurrentUser } from "@/server/auth/session";
import { loadUsersDirectory, loadPendingUserVerifications } from "@/server/queries/admin-directory";
import { parseUsersDirectoryParams, pageWindow, USER_ACCOUNT_TYPES } from "@/features/admin/preview/directory-params";
import { localizedName, type AdminDirectoryUser } from "@/features/admin/preview/directory-mappers";
import { GOVERNORATE_OPTIONS } from "@/lib/installer/location-data";
import { describeLocation } from "@/lib/location/describe-location";
import { whatsappShareUrl } from "@/lib/contact/whatsapp";
import { getMessages } from "@/lib/i18n/translate";
import { resolveLocale, LOCALE_COOKIE } from "@/lib/i18n/config";
import { formatAdminDate, formatCount, formatNumber } from "@/lib/ui/format";
import { AdminHeader, StatusBadge } from "@/features/admin/parts";
import { StatePanel, Badge, Card } from "@/components/ui/primitives";
import { DataTable, RecordCell, Monogram, type Column } from "@/components/ui/data-table";
import { TabLinks } from "@/components/ui/stat-tiles";
import { RowActionsMenu, type RowAction } from "@/features/admin/preview/row-actions-menu";
import { RowIconLink, RowIconDisabled } from "@/features/admin/preview/row-icon-button";
import { UserVerificationControls } from "@/features/admin/user-verification-controls";
import { canStartVerification, isProfileIncomplete } from "@/lib/admin/verification-status";
import { can } from "@/lib/permissions/admin";
import { AutoFilters, SortableHeader } from "@/features/admin/preview/auto-filters";
import { TablePagination } from "@/features/admin/preview/table-pagination";
import { EyeIcon, SettingsIcon, WhatsAppIcon } from "@/components/ui/icons";
import { requireAdminRoute } from "@/server/authorization/admin";
import { loadStaffRanks } from "@/server/queries/admin-rbac";
import { canSuspendUser, canViewAsUser, staffRankOf } from "@/features/admin/rbac/eligibility";
import { ViewAsEye } from "@/features/admin-view-as/view-as-eye";
import { viewKindForAccountType } from "@/lib/admin/view-as/registry";
import { isViewAsEnabled } from "@/lib/env/view-as";
import { SuspensionAction } from "@/features/admin/ops/suspension";

export const dynamic = "force-dynamic";

type Row = AdminDirectoryUser;

function filterHref(keep: Record<string, string | undefined>, overrides: Record<string, string>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...keep, ...overrides })) if (v) qs.set(k, v);
  const s = qs.toString();
  return s ? `?${s}` : "?";
}

/**
 * Users Directory — Admin Core Phase 1B-A. The approved Phase 0D table (twelve
 * columns, shared `DataTable` + pagination footer) over REAL data only.
 *
 * Every row, total and tab count comes from `admin_users_directory` (platform
 * `users.read`): search, filters, sort and pagination run in the database over
 * the full dataset — nothing is fetched and then filtered or paged here. The
 * URL is parsed by `parseUsersDirectoryParams`, which turns any invalid value
 * into a safe default. Field sources: docs/admin/ADMIN_USERS_ORGS_READ_AUDIT.md.
 *
 * Last Active has no authoritative source (product activity is not tracked),
 * so it says so rather than showing a sign-in time under that label. Suspend /
 * Restore and Approve / Reject are real (Approve / Reject act on the account's open verification request —
 * see `UserVerificationControls`); the remaining row actions are links. The eye opens `/p/[profileId]` — the PROFILE id — only when
 * `profile_public_directory` will actually render it.
 */
export default async function PreviewUsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const access = await requireAdminRoute("/admin/users");
  const supabase = await getServerSupabase();
  // Row-level Suspend / Restore follows the server rule (see `canSuspendUser`): never your own row, never Admin
  // Staff at or above your rank. The RPC remains the judge; this only avoids drawing an action that can never work.
  // Independent reads run together: each is a round trip to the (remote) database.
  const params = parseUsersDirectoryParams(await searchParams);
  const [caller, staffRanks, store, result] = await Promise.all([
    getCurrentUser(),
    loadStaffRanks(supabase, access),
    cookies(),
    loadUsersDirectory(supabase, params),
  ]);
  const locale = resolveLocale(store.get(LOCALE_COOKIE)?.value);
  const m = getMessages(locale);
  // Verify / Reject are drawn only for a holder of `users.verify` (the RPCs re-check it) and act on the person's
  // OPEN verification request — one bounded read for this page's rows, never one per row.
  const canVerify = can(access, "users.verify");
  const pendingByUser =
    result.ok && canVerify ? await loadPendingUserVerifications(supabase, result.data.rows.map((u) => u.id)) : new Map();

  const d = m.admin.preview.directory;
  const t = m.admin.preview.users;
  const typeLabels = m.accountType as Record<string, string>;
  const statusLabels = m.admin.status as Record<string, string>;
  const governorateLabels = m.onboarding.consumer.governorates as Record<string, string>;
  const cityLabels = m.onboarding.consumer.cities as Record<string, string>;
  const verificationStateLabels = t.verificationState;
  const registrationLabels = t.registrationState as Record<string, string>;
  // ADR-0031: the legacy `pending_verification` user status is shown by what the person actually did. Only a person whose
  // derived registration is NOT finished reads "did not finish registration"; one who finished is simply active (not blocked).
  const registrationFinished = (u: { registrationState?: string | null }) =>
    u.registrationState === "access_ready" || u.registrationState === "active_personal";
  const accountStatusLabel = (u: { status: string; registrationState?: string | null }) =>
    u.status !== "pending_verification"
      ? (statusLabels[u.status] ?? u.status)
      : registrationFinished(u)
        ? (statusLabels.active ?? u.status)
        : t.userStatusPendingLabel;
  const flagLabels = t.flagLabels;
  const cols = t.columns;
  const rowActionLabels = t.rowActions;
  const platform = m.admin.preview.platformView;
  // Everything but `page` survives a tab switch (a new tab starts on page 1).
  const keep = {
    q: params.search ?? undefined,
    type: params.accountType ?? undefined,
    verification: params.verification ?? undefined,
    governorate: params.governorate ?? undefined,
    pageSize: params.pageSize === 10 ? undefined : String(params.pageSize),
    sort: params.sort === "registered:desc" ? undefined : params.sort,
  };

  const location = (u: Row) => {
    if (!u.governorate) return null;
    const gov = governorateLabels[u.governorate] ?? u.governorate;
    const personalCity = u.city ? cityLabels[u.city] : undefined;
    if (personalCity) return `${gov} · ${personalCity}`;
    // Otherwise an organization branch location (catalogue city key or typed city).
    return describeLocation({ governorate: u.governorate, city: u.city, cityCustomName: u.cityCustomName ?? null }, locale) ?? gov;
  };

  const columns: Column<Row>[] = [
    {
      key: "name",
      header: cols.name,
      minWidth: "15rem",
      grow: true,
      cell: (u) => {
        const name = localizedName(u.displayName, locale) || m.admin.users.unnamed;
        return (
          <span className="flex min-w-0 items-center gap-1.5">
            <RecordCell wrap title={name} href={`/admin/users/${u.id}`} avatar={<Monogram name={name} size={28} />} />
            {u.flags.length > 0 || isProfileIncomplete(u) ? (
              <span title={[...u.flags.map((f) => flagLabels[f]), ...(isProfileIncomplete(u) ? [`${flagLabels.profile_incomplete} (${u.completion}%)`] : [])].join(", ")} aria-hidden="true" className="shrink-0 text-warning">
                ●
              </span>
            ) : null}
          </span>
        );
      },
    },
    {
      key: "accountType",
      header: cols.accountType,
      minWidth: "9rem",
      nowrap: true,
      cell: (u) =>
        u.accountType ? (
          <Badge tone="neutral">{typeLabels[u.accountType] ?? u.accountType}</Badge>
        ) : (
          <span className="text-fg-muted">{t.accountTypeNone}</span>
        ),
    },
    {
      key: "email",
      header: cols.email,
      minWidth: "16rem",
      nowrap: true,
      secondary: true,
      cell: (u) => (u.email ? <span dir="ltr" className="text-label">{u.email}</span> : <span className="text-fg-muted">—</span>),
    },
    {
      key: "phone",
      header: cols.phone,
      minWidth: "11rem",
      nowrap: true,
      cell: (u) =>
        u.phone ? (
          <span className="flex items-center gap-1.5">
            <span dir="ltr" className="text-label">{u.phone}</span>
            <RowIconLink
              href={whatsappShareUrl({ phone: u.phone, message: `Hi ${localizedName(u.displayName, locale)}` })}
              label={rowActionLabels.whatsapp}
              Icon={WhatsAppIcon}
              tone="success"
              external
            />
          </span>
        ) : (
          <span className="text-fg-muted">—</span>
        ),
    },
    {
      key: "organization",
      header: cols.organization,
      minWidth: "12rem",
      secondary: true,
      cell: (u) =>
        u.organization ? (
          <RecordCell
            wrap
            title={localizedName(u.organization, locale)}
            href={`/admin/organizations/${u.organization.id}`}
            meta={u.organizationCount > 1 ? `+${formatCount(u.organizationCount - 1, locale)}` : undefined}
          />
        ) : (
          <span className="text-fg-muted">{t.noOrganization}</span>
        ),
    },
    {
      key: "city",
      header: cols.city,
      minWidth: "10rem",
      secondary: true,
      cell: (u) => location(u) ?? <span className="text-fg-muted">—</span>,
    },
    {
      key: "verification",
      header: cols.verification,
      minWidth: "8rem",
      nowrap: true,
      cell: (u) => <StatusBadge status={u.verificationState} label={verificationStateLabels[u.verificationState]} />,
    },
    {
      key: "registration",
      header: cols.registration,
      minWidth: "9rem",
      nowrap: true,
      cell: (u) =>
        u.registrationState ? (
          <StatusBadge status={u.registrationState} label={registrationLabels[u.registrationState] ?? u.registrationState} />
        ) : (
          <span className="text-fg-muted">—</span>
        ),
    },
    {
      key: "registered",
      header: <SortableHeader field="registered" label={cols.registered} isDefault />,
      minWidth: "8.5rem",
      nowrap: true,
      secondary: true,
      cell: (u) => formatAdminDate(u.createdAt, locale),
    },
    {
      key: "status",
      header: cols.status,
      minWidth: "7.5rem",
      nowrap: true,
      cell: (u) => <StatusBadge status={u.status === "pending_verification" && registrationFinished(u) ? "active" : u.status} label={accountStatusLabel(u)} />,
    },
    {
      key: "lastActive",
      header: cols.lastActive,
      minWidth: "8.5rem",
      nowrap: true,
      secondary: true,
      cell: () => (
        <span className="text-fg-muted" title={d.lastActiveHint}>
          {t.lastActiveUnavailable}
        </span>
      ),
    },
    {
      key: "completeness",
      header: <SortableHeader field="completeness" label={cols.completeness} />,
      minWidth: "9rem",
      nowrap: true,
      secondary: true,
      cell: (u) => (
        <span className="flex items-center gap-2">
          <span className="h-1.5 w-12 overflow-hidden rounded-pill bg-surface-2">
            <span className="block h-full rounded-pill bg-accent-solid" style={{ width: `${u.completion}%` }} />
          </span>
          <span className="tabular-nums">{formatNumber(u.completion, locale)}%</span>
        </span>
      ),
    },
    {
      key: "flags",
      header: cols.flags,
      minWidth: "10rem",
      secondary: true,
      cell: (u) => {
        const incomplete = isProfileIncomplete(u);
        return u.flags.length === 0 && !incomplete ? (
          <span className="text-fg-muted">—</span>
        ) : (
          <span className="flex flex-wrap gap-1">
            {u.flags.map((f) => (
              <Badge key={f} tone="warning">
                {flagLabels[f]}
              </Badge>
            ))}
            {incomplete ? (
              <Badge tone="warning">
                <span data-testid="profile-incomplete-warning">
                  {flagLabels.profile_incomplete} ({u.completion}%)
                </span>
              </Badge>
            ) : null}
          </span>
        );
      },
    },
    {
      key: "actions",
      header: "",
      minWidth: "13rem",
      cell: (u) => {
        const more: RowAction[] = [
          { kind: "link", label: rowActionLabels.activity, href: `/admin/users/${u.id}?tab=activity` },
          { kind: "link", label: rowActionLabels.points, href: `/admin/users/${u.id}?tab=points` },
        ];
        if (u.organization) more.push({ kind: "link", label: rowActionLabels.viewOrg, href: `/admin/organizations/${u.organization.id}` });
        more.push({ kind: "link", label: rowActionLabels.addNote, href: `/admin/users/${u.id}?tab=notes` });
        more.push({ kind: "link", label: rowActionLabels.followUp, href: `/admin/users/${u.id}?tab=followup` });
        more.push({ kind: "link", label: rowActionLabels.report, href: `/admin/users/${u.id}?tab=report` });
        more.push({ kind: "link", label: rowActionLabels.audit, href: `/admin/users/${u.id}?tab=audit` });

        return (
          <span className="flex items-center justify-end gap-0.5">
            {isViewAsEnabled() && canViewAsUser(access, caller?.id ?? "", { userId: u.id, staffRank: staffRankOf(staffRanks, u.id), accountKind: viewKindForAccountType(u.accountType) }) ? (
              <ViewAsEye userId={u.id} kind={viewKindForAccountType(u.accountType)!} />
            ) : u.profileId && u.publicProfileAvailable ? (
              <RowIconLink href={`/p/${u.profileId}`} label={platform.viewOnPlatform} Icon={EyeIcon} external />
            ) : (
              <RowIconDisabled label={platform.viewOnPlatform} reason={platform.notListed} Icon={EyeIcon} />
            )}
            <RowIconLink href={`/admin/users/${u.id}`} label={platform.manage} Icon={SettingsIcon} />
            {canVerify && (u.status === "pending_verification" || pendingByUser.has(u.id) || canStartVerification(u)) ? (
              <UserVerificationControls subjectId={u.id} pending={pendingByUser.get(u.id) ?? null} compact canInitiate={canStartVerification(u)} />
            ) : null}
            {canSuspendUser(access, caller?.id ?? "", { userId: u.id, staffRank: staffRankOf(staffRanks, u.id) }) ? (
              <SuspensionAction m={m} subjectType="user" subjectId={u.id} suspended={u.status === "suspended"} compact />
            ) : null}
            <RowActionsMenu label={t.moreActions} actions={more} />
          </span>
        );
      },
    },
  ];

  const filters = (
    <AutoFilters
      fields={[
        { kind: "text", name: "q", placeholder: d.usersSearchPlaceholder },
        {
          kind: "select",
          name: "type",
          anyLabel: t.anyType,
          options: USER_ACCOUNT_TYPES.map((value) => ({ value, label: value === "none" ? t.accountTypeNone : typeLabels[value] ?? value })),
        },
        {
          kind: "select",
          name: "verification",
          anyLabel: t.anyVerification,
          options: (["unverified", "pending", "verified", "rejected"] as const).map((v) => ({ value: v, label: verificationStateLabels[v] })),
        },
        {
          kind: "select",
          name: "governorate",
          anyLabel: d.anyGovernorate,
          options: GOVERNORATE_OPTIONS.map((g) => ({ value: g.value, label: locale === "ar" ? g.ar : g.en })),
        },
      ]}
    />
  );

  if (!result.ok) {
    return (
      <div className="flex flex-col gap-lg">
        <AdminHeader locale={locale} title={t.title} subtitle={t.subtitle} />
        {filters}
        <StatePanel title={d.loadError} />
      </div>
    );
  }

  const { rows, total, page, counts } = result.data;
  const pager = pageWindow(total, page, params.pageSize, rows.length);

  return (
    <div className="flex flex-col gap-lg">
      <AdminHeader locale={locale} title={t.title} subtitle={t.subtitle} count={total} />

      {counts.pending > 0 ? (
        <Card pad="sm" className="flex flex-col gap-1.5">
          <p className="text-label font-medium text-fg-secondary">{t.warnings.title}</p>
          <div className="flex flex-wrap gap-sm">
            <a
              href={filterHref(keep, { status: "pending" })}
              className="rounded-pill bg-warning/10 px-3 py-1 text-label text-fg hover:bg-warning/20"
            >
              {t.warnings.verificationReview.replace("{count}", formatCount(counts.pending, locale))}
            </a>
          </div>
        </Card>
      ) : null}

      <TabLinks
        basePath="/admin/users"
        param="status"
        current={params.status ?? ""}
        locale={locale}
        keep={keep}
        label={t.statusTabs.all}
        tabs={[
          { value: "", label: t.statusTabs.all, count: counts.all },
          { value: "pending", label: t.statusTabs.pending, count: counts.pending },
          { value: "verified", label: t.statusTabs.verified, count: counts.verified },
          { value: "suspended", label: t.statusTabs.suspended, count: counts.suspended },
          { value: "rejected", label: t.statusTabs.rejected, count: counts.rejected },
          // The count is derived per verified account, so the database only evaluates it when this view is open.
          { value: "attention", label: t.statusTabs.attention, count: params.status === "attention" ? total : undefined },
        ]}
      />

      {filters}

      {total === 0 ? (
        <StatePanel title={t.empty} />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={rows}
            rowKey={(u) => u.id}
            caption={t.title}
            minWidth="90rem"
            stackBelow="desktop"
            empty={<StatePanel title={t.empty} />}
          />
          <TablePagination {...pager} pageSize={params.pageSize} />
        </>
      )}
    </div>
  );
}
