"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Button, Input } from "@/components/ui/controls";
import { Card, SectionTitle } from "@/components/ui/primitives";
import { useI18n } from "@/lib/i18n/context";
import { readPageFile, toPageFile } from "@/lib/site-content/page-file";
import type { SitePageInfo } from "@/lib/site-content/pages";
import type { PageContent } from "@/lib/site-content/schema";
import { formatDateTime } from "@/lib/ui/format";
import {
  discardSiteDraftAction,
  publishSiteDraftAction,
  restoreSiteVersionAction,
  saveSiteDraftAction,
  unpublishSitePageAction,
  type SiteContentResult,
} from "@/server/actions/site-content";
import { PageBuilder } from "./builder";
import type { Category } from "./fields";
import { historyOf, record, type History } from "./history";
import { cleanContent, sameContent } from "./sections";
import { SectionForms } from "./section-forms";

export type SitePageState = {
  draftVersion: number;
  draft: PageContent | null;
  published: { number: number; publishedAt: string; content: PageContent | null } | null;
  versions: { number: number; publishedAt: string }[];
  events: { at: string; action: string; number: number | null; reason: string }[];
  /** What visitors see right now, published or shipped: the starting point of a first draft. */
  current: PageContent;
};

/**
 * Draft → preview → publish for the Marketplace home. Presentation only: the server actions validate the fields and the
 * database checks the permission, the draft version and the reason.
 */
export function SiteContentEditor({ state, canManage, categories, page }: { state: SitePageState; canManage: boolean; categories: Category[]; page: SitePageInfo }) {
  const { t, locale } = useI18n();
  const [history, setHistory] = useState<History<PageContent> | null>(() => (state.draft ? historyOf(state.draft) : null));
  const [saved, setSaved] = useState(state.draft);
  // what the last Save draft click sent: the server's copy of it is not news when the admin kept typing meanwhile
  const [sent, setSent] = useState<PageContent | null>(null);
  // the draft changed on the server: keep the undo steps when it is what is on screen or what we just saved
  // (newer edits stay, and stay unsaved), else show the new one
  if (saved !== state.draft) {
    setSaved(state.draft);
    if (!state.draft) setHistory(null);
    else if (history && sent && sameContent(sent, state.draft)) setSent(null);
    else if (!history || !sameContent(history.present, state.draft)) setHistory(historyOf(state.draft));
  }
  const dirty = history !== null && !sameContent(history.present, state.draft);
  const [reason, setReason] = useState("");
  const [result, setResult] = useState<SiteContentResult | null>(null);
  const [pending, start] = useTransition();
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const edit = (next: PageContent, key?: string) => {
    setHistory((h) => (h ? record(h, next, key ?? null, Date.now()) : historyOf(next)));
    setResult(null);
  };
  const run = (action: () => Promise<SiteContentResult>) => start(async () => setResult(await action()));
  const save = (next: PageContent) => {
    const clean = cleanContent(next);
    setSent(clean);
    run(() => saveSiteDraftAction(page.key, clean, state.draftVersion));
  };
  const noReason = reason.trim().length < 3;

  const download = () => {
    const source = state.published?.content ?? state.draft;
    if (!source) return;
    const url = URL.createObjectURL(new Blob([toPageFile(page.key, source)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `aladdin-${page.slug}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const importFile = async (chosen: File | undefined) => {
    if (!chosen) return;
    const imported = chosen.size <= 400_000 ? readPageFile(page.key, await chosen.text()) : null;
    if (file.current) file.current.value = "";
    if (!imported) return setResult({ ok: false, code: "siteContent.errors.file" });
    save(imported);
  };
  const reasonField = (
    <label className="flex flex-col gap-xs text-label text-fg-muted">
      {t("siteContent.reason")}
      <Input dir="auto" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
    </label>
  );

  const toolbar = canManage ? (
    <>
      {dirty ? <span className="text-label text-fg-muted">{t("siteContent.saveFirst")}</span> : null}
      <Button size="sm" onClick={() => history && save(history.present)} disabled={pending || !dirty}>{t("siteContent.save")}</Button>
    </>
  ) : null;

  return (
    <div className="flex flex-col gap-lg">
      <Card>
        <SectionTitle>{t(page.nameKey)}</SectionTitle>
        <p className="mt-sm text-body text-fg" data-testid="site-content-status">
          {state.published ? `${t("siteContent.publishedVersion")} ${state.published.number} · ${formatDateTime(state.published.publishedAt, locale)}` : t("siteContent.shipped")}
          {state.draft ? ` · ${t("siteContent.hasDraft")}` : ""}
        </p>
        {canManage ? (
          <div className="mt-md flex flex-wrap gap-sm">
            {history ? null : <Button onClick={() => save(state.current)} disabled={pending}>{t("siteContent.start")}</Button>}
            <Button variant="outline" onClick={download} disabled={!state.published?.content && !state.draft}>{t("siteContent.export")}</Button>
            <Button variant="outline" onClick={() => file.current?.click()} disabled={pending}>{t("siteContent.import")}</Button>
            <input ref={file} type="file" accept="application/json,.json" className="hidden" aria-label={t("siteContent.import")} onChange={(e) => void importFile(e.target.files?.[0])} />
          </div>
        ) : null}
        <p className="mt-sm text-label text-fg-muted">{t("siteContent.moveHint")}</p>
        {result ? (
          <div role="status" className={result.ok ? "mt-md text-body text-success" : "mt-md text-body text-danger"} data-testid="site-content-message">
            <p>{t(result.code)}</p>
            {result.issues?.map((issue, i) => <p key={i} dir="ltr">{`${issue.sectionId}: ${issue.message}`}</p>)}
          </div>
        ) : null}
      </Card>

      {history ? (
        <>
          {page.kind === "marketplace_home" ? (
            <PageBuilder
              history={history}
              setHistory={(update) => setHistory((h) => (h ? update(h) : h))}
              edit={edit}
              canManage={canManage}
              categories={categories}
              previewKey={state.draftVersion}
              toolbar={toolbar}
            />
          ) : (
            <SectionForms
              history={history}
              setHistory={(update) => setHistory((h) => (h ? update(h) : h))}
              edit={edit}
              canManage={canManage}
              categories={categories}
              previewHref={`${page.path}?draft=1`}
              toolbar={toolbar}
            />
          )}
          {canManage ? (
            <Card>
              <div className="flex flex-col items-start gap-sm">
                {reasonField}
                <div className="flex flex-wrap gap-sm">
                  <Button variant="accent" onClick={() => run(() => publishSiteDraftAction(page.key, state.draftVersion, reason))} disabled={pending || dirty || !state.draft || noReason}>{t("siteContent.publish")}</Button>
                  <Button variant="danger" onClick={() => run(() => discardSiteDraftAction(page.key, state.draftVersion, reason))} disabled={pending || !state.draft || noReason}>{t("siteContent.discard")}</Button>
                </div>
              </div>
            </Card>
          ) : null}
        </>
      ) : null}

      {state.versions.length > 0 ? (
        <Card>
          <SectionTitle>{t("siteContent.history")}</SectionTitle>
          {canManage ? <div className="mt-sm">{reasonField}</div> : null}
          <ul className="mt-md flex flex-col gap-sm">
            {state.versions.map((v) => (
              <li key={v.number} className="flex flex-wrap items-center gap-md text-body text-fg">
                <span>{`${t("siteContent.version")} ${v.number} · ${formatDateTime(v.publishedAt, locale)}`}</span>
                {canManage ? <Button size="sm" variant="outline" disabled={pending || noReason} onClick={() => run(() => restoreSiteVersionAction(page.key, v.number, state.draftVersion, reason))}>{t("siteContent.restore")}</Button> : null}
              </li>
            ))}
          </ul>
          {canManage && state.published ? (
            <Button className="mt-md" variant="danger" disabled={pending || noReason} onClick={() => run(() => unpublishSitePageAction(page.key, reason))}>{t("siteContent.unpublish")}</Button>
          ) : null}
          <ul className="mt-md flex flex-col gap-xs text-label text-fg-muted">
            {state.events.map((e, i) => <li key={i}>{`${formatDateTime(e.at, locale)} · ${t(`siteContent.event.${e.action}`)}${e.number ? ` ${e.number}` : ""} · ${e.reason}`}</li>)}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}
