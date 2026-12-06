import Link from "next/link";

const TABS = [
  { href: "/admin/site-content", id: "pages", labelKey: "siteContent.pages.title" },
  { href: "/admin/site-content/media", id: "media", labelKey: "siteContent.media.title" },
] as const;

/** Pages and Media: the two lists the builder pages hang from. */
export function SiteContentNav({ current, t }: { current: "pages" | "media"; t: (key: string) => string }) {
  return (
    <nav aria-label={t("siteContent.title")} className="flex gap-sm">
      {TABS.map((tab) => (
        <Link key={tab.id} href={tab.href} aria-current={tab.id === current ? "page" : undefined} className={`rounded-pill border px-md py-xs text-body ${tab.id === current ? "border-focus bg-surface-2 text-fg" : "border-strong text-fg-muted"}`}>
          {t(tab.labelKey)}
        </Link>
      ))}
    </nav>
  );
}
