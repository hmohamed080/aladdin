"use client";

import { useRef, useState } from "react";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/ui/cn";
import { menuItemClass } from "@/components/ui/menu";
import { FloatingMenu } from "@/components/ui/floating-menu";
import { CheckIcon, MonitorIcon, MoonIcon, SunIcon } from "@/components/ui/icons";
import { setTheme } from "@/server/actions/preferences";
import { THEME_PREFERENCES, applyThemePreference, type ThemePreference } from "@/lib/theme/config";
import { useThemeState } from "@/lib/theme/use-theme";

const ICONS: Record<ThemePreference, typeof SunIcon> = { system: MonitorIcon, light: SunIcon, dark: MoonIcon };

/**
 * Header appearance control with all three choices (System / Light / Dark), for a
 * header that replaces the account menu's Appearance group. Same single source of
 * truth as `ThemeSwitch`: `applyThemePreference` writes the document at once and
 * `setTheme` stores the cookie. Busy only while the write is in flight (see
 * `ThemeSwitch` for why this is not `useTransition`).
 */
export function ThemeMenu({ current }: { current: ThemePreference }) {
  const { t } = useI18n();
  const { preference } = useThemeState(current, "light");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const TriggerIcon = ICONS[preference];
  const label = `${t("account.appearance")}: ${t(`account.theme.${preference}`)}`;

  const choose = (next: ThemePreference) => {
    setOpen(false);
    trigger.current?.focus();
    applyThemePreference(next);
    setBusy(true);
    void setTheme(next)
      .catch(() => {})
      .finally(() => setBusy(false));
  };

  return (
    <>
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
        data-testid="theme-menu-trigger"
        disabled={busy}
        suppressHydrationWarning
        className={cn(
          "grid h-7 w-7 shrink-0 place-items-center rounded-sm text-fg-muted transition-colors",
          "hover:bg-surface-hover hover:text-fg disabled:opacity-60",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-1 focus-visible:ring-offset-surface",
        )}
      >
        <TriggerIcon size={16} />
      </button>
      <FloatingMenu
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={trigger}
        placement="bottom-end"
        className="w-44 py-1"
        aria-label={t("account.appearance")}
        data-testid="theme-menu"
      >
        {THEME_PREFERENCES.map((value) => {
          const Icon = ICONS[value];
          const selected = value === preference;
          return (
            <button
              key={value}
              type="button"
              role="menuitemradio"
              aria-checked={selected}
              onClick={() => choose(value)}
              data-testid={`header-theme-${value}`}
              className={menuItemClass(selected)}
            >
              <span className="shrink-0 text-fg-muted">
                <Icon size={16} />
              </span>
              <span className="flex-1">{t(`account.theme.${value}`)}</span>
              {selected ? <CheckIcon size={15} /> : null}
            </button>
          );
        })}
      </FloatingMenu>
    </>
  );
}
