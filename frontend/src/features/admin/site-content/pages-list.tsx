import Link from "next/link";
import { ButtonLink } from "@/components/ui/controls";
import { Badge, Card } from "@/components/ui/primitives";
import type { Locale } from "@/lib/i18n/locales";
import { SITE_PAGES } from "@/lib/site-content/pages";
import { formatDateTime } from "@/lib/ui/format";

/** One row of `admin_site_pages()`, by the page's key. */
export type PageStatus = { hasDraft: boolean; publishedNumber: number | null; publishedAt: string | null; draftUpdatedAt: string | null };

type Props = { statuses: Readonly<Record<string, PageStatus>>; t: (key: string) => string; locale: Locale };

/** Every public page with what visitors see now and whether an unpublished draft waits. Only some pages open in the builder. */
export function PagesList({ statuses, t, locale }: Props) {
  return (
    <ul className="flex flex-col gap-sm" data-testid="site-pages-list">
      {SITE_PAGES.map((page) => {
        const status = statuses[page.key];
        return (
          <li key={page.key} data-testid={`site-page-${page.key}`}>
            <Card pad="sm" className="flex flex-wrap items-center gap-md">
              <div className="flex min-w-0 flex-1 flex-col gap-xs">
                <span className="text-body font-medium text-fg">{t(page.nameKey)}</span>
                <Link href={page.path} dir="ltr" className="self-start text-label text-fg-muted underline" target="_blank" rel="noreferrer" aria-label={`${t("siteContent.pages.viewLive")}: ${t(page.nameKey)}`}>{page.path}</Link>
              </div>
              <div className="flex flex-wrap items-center gap-sm">
                {status?.publishedNumber != null ? (
                  <Badge tone="success">{`${t("siteContent.pages.status.published")} · ${t("siteContent.version")} ${status.publishedNumber}`}</Badge>
                ) : (
                  <Badge>{t("siteContent.pages.status.original")}</Badge>
                )}
                {status?.hasDraft ? <Badge tone="info">{t("siteContent.pages.status.draft")}</Badge> : null}
              </div>
              <span className="min-w-[10rem] text-label text-fg-muted">
                {status?.publishedAt ? `${t("siteContent.pages.lastPublished")}: ${formatDateTime(status.publishedAt, locale)}` : ""}
              </span>
              {page.builderSlug ? (
                <ButtonLink href={`/admin/site-content/${page.builderSlug}`} variant="outline" size="sm" aria-label={`${t("siteContent.pages.open")}: ${t(page.nameKey)}`}>{t("siteContent.pages.open")}</ButtonLink>
              ) : (
                <span className="text-label text-fg-muted">{t("siteContent.pages.notYet")}</span>
              )}
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
