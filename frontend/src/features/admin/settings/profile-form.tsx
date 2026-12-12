"use client";

import { useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/context";
import { Button, Input, LabeledField } from "@/components/ui/controls";
import { PhoneField } from "@/components/ui/phone-field";
import { InlineError, InlineSuccess } from "@/components/ui/primitives";
import { setDisplayNameAction, setPhoneAction } from "@/server/actions/profile-identity";
import type { CanonicalPhone } from "@/lib/contact/phone";

/**
 * Admin Settings → Profile. Name and contact phone go through the same RPCs every account uses
 * (`profile_set_display_name`, `profile_set_phone`). A phone that is also the sign-in key is not edited here.
 */
export function AdminProfileForm({
  displayName,
  phoneCountryIso2,
  phoneNational,
  phoneLocked,
  children,
}: {
  displayName: string;
  phoneCountryIso2: string | null;
  phoneNational: string | null;
  phoneLocked: boolean;
  /** The read-only fields (email, role) that share the grid. */
  children: ReactNode;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [name, setName] = useState(displayName);
  const [phone, setPhone] = useState<CanonicalPhone | null>(null);
  const phoneInvalid = useRef(false);
  const phoneEdited = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    if (!name.trim()) return setError("profileIdentity.displayName.error");
    // A saved number cannot be removed here, so an emptied field is refused instead of being reported as saved.
    const emptied = Boolean(phoneNational) && phoneEdited.current && !phone;
    if (phoneInvalid.current || emptied) return setError("profileIdentity.phone.error");
    startTransition(async () => {
      const nameData = new FormData();
      nameData.set("displayName", name);
      const nameResult = await setDisplayNameAction({ ok: false }, nameData);
      if (!nameResult.ok) return setError(nameResult.code ?? "profileIdentity.displayName.error");
      // `phone` stays null until the number is edited, so an untouched number is never rewritten.
      if (phone && !phoneLocked) {
        const phoneData = new FormData();
        phoneData.set("countryIso2", phone.countryIso2);
        phoneData.set("national", phone.national);
        phoneData.set("e164", phone.e164);
        const phoneResult = await setPhoneAction({ ok: false }, phoneData);
        if (!phoneResult.ok) return setError(phoneResult.code ?? "profileIdentity.phone.error");
      }
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-md" noValidate>
      <div className="grid gap-md tablet:grid-cols-2">
        <LabeledField label={t("admin.preview.settings.fullName")} htmlFor="settings-name">
          <Input id="settings-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        </LabeledField>
        <LabeledField label={t("admin.preview.settings.phone")} htmlFor="settings-phone">
          {phoneLocked ? (
            <Input id="settings-phone" dir="ltr" defaultValue={phoneNational ?? ""} disabled />
          ) : (
            <PhoneField
              id="settings-phone"
              defaultCountryIso2={phoneCountryIso2}
              defaultNational={phoneNational}
              onChange={(value) => {
                phoneEdited.current = true;
                setPhone(value);
              }}
              onInvalidChange={(invalid) => (phoneInvalid.current = invalid)}
            />
          )}
        </LabeledField>
        {children}
      </div>
      <p className="text-label text-fg-muted">{t("admin.preview.settings.emailChangeNote")}</p>
      {error ? <InlineError>{t(error)}</InlineError> : null}
      {saved ? <InlineSuccess>{t("admin.preview.settings.saved")}</InlineSuccess> : null}
      <div className="flex justify-end">
        <Button type="submit" variant="accent" disabled={pending}>
          {t("admin.preview.settings.saveProfile")}
        </Button>
      </div>
    </form>
  );
}
