import { cookies } from "next/headers";
import { getCurrentUser } from "@/server/auth/session";
import { getMessages } from "@/lib/i18n/translate";
import { resolveLocale, LOCALE_COOKIE } from "@/lib/i18n/config";
import { AdminHeader } from "@/features/admin/parts";
import { Card, SectionTitle, Badge, Field } from "@/components/ui/primitives";
import { LabeledField, Input, ButtonLink } from "@/components/ui/controls";
import { AvatarField } from "@/features/settings/avatar-field";
import { ChangePasswordForm } from "@/features/auth/password-preview/change-password-form";
import { AdminProfileForm } from "@/features/admin/settings/profile-form";
import { migrationEligibility } from "@/server/actions/auth-password-preview";
import { loadMyIdentity } from "@/server/queries/profile-identity";
import { requireAdminRoute } from "@/server/authorization/admin";

export const dynamic = "force-dynamic";

/**
 * Admin Settings. The signed-in Admin's own profile (photo, name, contact phone; email read-only) and
 * password change, through the same actions every account uses. Admin access itself (roles,
 * permissions) lives on Admin Staff, not here.
 */
export default async function AdminSettingsPage() {
  const access = await requireAdminRoute("/admin/settings");
  const store = await cookies();
  const locale = resolveLocale(store.get(LOCALE_COOKIE)?.value);
  const m = getMessages(locale);
  const st = m.admin.preview.settings;

  const [authUser, identity, eligibility] = await Promise.all([getCurrentUser(), loadMyIdentity(), migrationEligibility()]);
  const roleLabels = m.admin.roleLabel as Record<string, string>;
  const roleNames = access.roles.map((r) => (r.isSystem ? (roleLabels[r.key] ?? r.name) : r.name));

  return (
    <div className="flex flex-col gap-lg">
      <AdminHeader locale={locale} title={st.title} subtitle={st.subtitle} />

      <Card className="flex flex-col gap-md">
        <SectionTitle>{st.profileTitle}</SectionTitle>
        <AvatarField avatarUrl={identity?.avatarUrl ?? null} displayName={identity?.displayName ?? ""} />
        <AdminProfileForm
          displayName={identity?.displayName ?? ""}
          phoneCountryIso2={identity?.phoneCountryIso2 ?? null}
          phoneNational={identity?.phoneNational ?? null}
          phoneLocked={identity?.phoneLogin ?? false}
        >
          <LabeledField label={st.email} htmlFor="settings-email">
            <Input id="settings-email" dir="ltr" defaultValue={authUser?.email ?? ""} disabled />
          </LabeledField>
          <Field label={st.role}>
            {roleNames.length ? (
              <span className="flex flex-wrap gap-1">
                {roleNames.map((n) => (
                  <Badge key={n} tone="accent">
                    {n}
                  </Badge>
                ))}
              </span>
            ) : (
              "—"
            )}
          </Field>
        </AdminProfileForm>
      </Card>

      {eligibility ? (
        <Card className="flex flex-col gap-md">
          <SectionTitle>{st.passwordTitle}</SectionTitle>
          {eligibility.hasPassword ? (
            <>
              <p className="text-body text-fg-secondary">{st.passwordBody}</p>
              <div className="max-w-xl">
                <ChangePasswordForm email={eligibility.email} embedded />
              </div>
            </>
          ) : (
            <div className="flex">
              <ButtonLink variant="outline" size="sm" href="/preview/auth-password/migrate">
                {st.setPassword}
              </ButtonLink>
            </div>
          )}
        </Card>
      ) : null}

      <Card className="flex flex-col gap-md">
        <SectionTitle>{st.securityTitle}</SectionTitle>
        <p className="text-body text-fg-secondary">{st.securityBody}</p>
        <div className="flex flex-wrap gap-sm">
          <ButtonLink variant="outline" size="sm" href="/admin/staff">
            {st.viewAdminStaff}
          </ButtonLink>
        </div>
      </Card>
    </div>
  );
}
