"use client";

import { useRef, useState, useTransition } from "react";
import { Button, Input } from "@/components/ui/controls";
import { Card, SectionTitle } from "@/components/ui/primitives";
import { useI18n } from "@/lib/i18n/context";
import { readPageFile, toPageFile } from "@/lib/site-content/page-file";
import type { PageContent, Section } from "@/lib/site-content/schema";
import { formatDateTime } from "@/lib/ui/format";
import {
  discardSiteDraftAction,
  publishSiteDraftAction,
  restoreSiteVersionAction,
  saveSiteDraftAction,
  unpublishSitePageAction,
  type SiteContentResult,
} from "@/server/actions/site-content";
import { ContentField, type Category } from "./fields";
import { cleanContent, editableFields, missingSections, typeOf } from "./sections";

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
export function SiteContentEditor({ state, canManage, categories }: { state: SitePageState; canManage: boolean; categories: Category[] }) {
  const { t, locale } = useI18n();
  const [content, setContent] = useState(state.draft);
  const [dirty, setDirty] = useState(false);
  const [reason, setReason] = useState("");
  const [result, setResult] = useState<SiteContentResult | null>(null);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [pending, start] = useTransition();
  const file = useRef<HTMLInputElement>(null);

  const edit = (sections: Section[]) => {
    setContent({ schema: 1, sections });
    setDirty(true);
    setResult(null);
  };
  const run = (action: () => Promise<SiteContentResult>) =>
    start(async () => {
      const next = await action();
      setResult(next);
      if (next.ok) setDirty(false);
    });
  const save = (next: PageContent) => run(() => saveSiteDraftAction(cleanContent(next), state.draftVersion));
  const noReason = reason.trim().length < 3;

  const download = () => {
    const source = state.published?.content ?? state.draft;
    if (!source) return;
    const url = URL.createObjectURL(new Blob([toPageFile("marketplace_home", source)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "aladdin-marketplace-home.json";
    a.click();
    URL.revokeObjectURL(url);
  };
  const importFile = async (chosen: File | undefined) => {
    if (!chosen) return;
    const imported = chosen.size <= 400_000 ? readPageFile("marketplace_home", await chosen.text()) : null;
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

  return (
    <div className="flex flex-col gap-lg">
      <Card>
        <SectionTitle>{t("siteContent.marketplaceHome")}</SectionTitle>
        <p className="mt-sm text-body text-fg" data-testid="site-content-status">
          {state.published ? `${t("siteContent.publishedVersion")} ${state.published.number} · ${formatDateTime(state.published.publishedAt, locale)}` : t("siteContent.shipped")}
          {state.draft ? ` · ${t("siteContent.hasDraft")}` : ""}
        </p>
        {canManage ? (
          <div className="mt-md flex flex-wrap gap-sm">
            {content ? null : <Button onClick={() => save(state.current)} disabled={pending}>{t("siteContent.start")}</Button>}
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

      {content ? (
        <Card>
          <SectionTitle>{t("siteContent.draftTitle")}</SectionTitle>
          <div className="mt-md flex flex-col gap-md">
            {content.sections.map((section) => {
              const patch = (change: Partial<Section>) => edit(content.sections.map((s) => (s.id === section.id ? { ...s, ...change } : s)));
              return (
                <details key={section.id} className="rounded-sm border border-strong p-md" data-testid={`site-section-${section.id}`}>
                  <summary className="cursor-pointer text-body font-medium text-fg">
                    {t(`siteContent.section.${typeOf(section)}`)}
                    {section.hidden ? ` · ${t("siteContent.hidden")}` : ""}
                  </summary>
                  <div className="mt-md flex flex-col gap-md">
                    <label className="flex items-center gap-sm text-body text-fg">
                      <input type="checkbox" checked={!section.hidden} disabled={!canManage} onChange={(e) => patch({ hidden: !e.target.checked })} />
                      {t("siteContent.visible")}
                    </label>
                    {editableFields(section).map(([k, v]) => (
                      <ContentField key={k} name={k} value={v} categories={categories} disabled={!canManage} onChange={(next) => patch({ data: { ...(section.data as object), [k]: next } })} />
                    ))}
                  </div>
                </details>
              );
            })}
          </div>
          {canManage ? (
            <>
              <div className="mt-md flex flex-wrap gap-sm">
                {missingSections(content, new Date()).map((section) => (
                  <Button key={section.id} variant="ghost" size="sm" onClick={() => edit([...content.sections, section])}>
                    {`+ ${t(`siteContent.section.${typeOf(section)}`)}`}
                  </Button>
                ))}
              </div>
              <div className="mt-lg flex flex-col items-start gap-sm">
                <Button onClick={() => save(content)} disabled={pending || !dirty}>{t("siteContent.save")}</Button>
                {reasonField}
                <div className="flex flex-wrap gap-sm">
                  <Button variant="accent" onClick={() => run(() => publishSiteDraftAction(state.draftVersion, reason))} disabled={pending || dirty || !state.draft || noReason}>{t("siteContent.publish")}</Button>
                  <Button variant="danger" onClick={() => run(() => discardSiteDraftAction(state.draftVersion, reason))} disabled={pending || !state.draft || noReason}>{t("siteContent.discard")}</Button>
                </div>
                {dirty ? <p className="text-label text-fg-muted">{t("siteContent.saveFirst")}</p> : null}
              </div>
            </>
          ) : null}
        </Card>
      ) : null}

      {state.draft ? (
        <Card>
          <SectionTitle>{t("siteContent.preview")}</SectionTitle>
          <div className="mt-sm flex flex-wrap items-center gap-sm">
            {(["desktop", "mobile"] as const).map((d) => (
              <Button key={d} size="sm" variant={device === d ? "primary" : "outline"} onClick={() => setDevice(d)}>{t(`siteContent.${d}`)}</Button>
            ))}
            <a className="text-label text-fg underline" href="/market?draft=1" target="_blank" rel="noreferrer">{t("siteContent.openPreview")}</a>
          </div>
          <div className="mt-md overflow-x-auto" dir="ltr">
            <iframe title={t("siteContent.preview")} src="/market?draft=1" className="mx-auto block h-[720px] rounded-sm border border-strong" style={{ width: device === "mobile" ? 390 : 1280 }} />
          </div>
        </Card>
      ) : null}

      {state.versions.length > 0 ? (
        <Card>
          <SectionTitle>{t("siteContent.history")}</SectionTitle>
          {canManage ? <div className="mt-sm">{reasonField}</div> : null}
          <ul className="mt-md flex flex-col gap-sm">
            {state.versions.map((v) => (
              <li key={v.number} className="flex flex-wrap items-center gap-md text-body text-fg">
                <span>{`${t("siteContent.version")} ${v.number} · ${formatDateTime(v.publishedAt, locale)}`}</span>
                {canManage ? <Button size="sm" variant="outline" disabled={pending || noReason} onClick={() => run(() => restoreSiteVersionAction(v.number, state.draftVersion, reason))}>{t("siteContent.restore")}</Button> : null}
              </li>
            ))}
          </ul>
          {canManage && state.published ? (
            <Button className="mt-md" variant="danger" disabled={pending || noReason} onClick={() => run(() => unpublishSitePageAction(reason))}>{t("siteContent.unpublish")}</Button>
          ) : null}
          <ul className="mt-md flex flex-col gap-xs text-label text-fg-muted">
            {state.events.map((e, i) => <li key={i}>{`${formatDateTime(e.at, locale)} · ${t(`siteContent.event.${e.action}`)}${e.number ? ` ${e.number}` : ""} · ${e.reason}`}</li>)}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}
