"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Input } from "@/components/ui/controls";
import { useI18n } from "@/lib/i18n/context";
import { MEDIA_LIBRARY } from "@/lib/site-content/media-library";
import { SITE_MEDIA_ACCEPT, SITE_MEDIA_MAX_BYTES, SITE_MEDIA_TYPES, type SiteMediaItem } from "@/lib/site-content/site-media";
import { deleteSiteMediaAction, listSiteMediaAction } from "@/server/actions/site-media";

/** The pictures whose path contains every word typed. */
export function searchMedia(query: string, library: readonly string[] = MEDIA_LIBRARY): string[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return library.filter((src) => words.every((word) => src.toLowerCase().includes(word)));
}

/** Uploaded pictures match on their name as well as their path. */
export function searchUploaded(query: string, items: readonly SiteMediaItem[]): SiteMediaItem[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return items.filter((item) => words.every((word) => `${item.label ?? ""} ${item.src}`.toLowerCase().includes(word)));
}

const nameOf = (src: string) => src.slice(src.lastIndexOf("/") + 1);

/**
 * The pictures a page may use: the ones uploaded from Admin first, then the bundled ones, with a search box. With `onPick`
 * a picture is chosen by clicking it (the image field of the builder); without it each picture offers its path to copy and
 * an uploaded one can be deleted (the media page). Uploading is offered when the environment has it switched on, and
 * uploading and deleting only to an admin who may manage site content (`canManage`); the database refuses anyone else anyway.
 */
export function MediaLibrary({ onPick, current, canManage = true }: { onPick?: (src: string) => void; current?: string; canManage?: boolean }) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const [uploaded, setUploaded] = useState<SiteMediaItem[]>([]);
  const [uploadEnabled, setUploadEnabled] = useState(false);
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [label, setLabel] = useState("");
  const [removing, setRemoving] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const found = useMemo(() => searchMedia(query), [query]);
  const foundUploaded = useMemo(() => searchUploaded(query, uploaded), [query, uploaded]);

  useEffect(() => {
    let live = true;
    listSiteMediaAction().then((result) => {
      if (!live) return;
      if (result.ok) {
        setUploaded(result.items);
        setUploadEnabled(result.uploadEnabled);
      } else setNotice({ tone: "error", text: t("siteContent.media.loadFailed") });
    }).catch(() => live && setNotice({ tone: "error", text: t("siteContent.media.loadFailed") }));
    return () => { live = false; };
  }, [t]);

  const copy = async (src: string) => {
    try {
      await navigator.clipboard.writeText(src);
      setCopied(src);
    } catch {
      setCopied(null);
    }
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (!Object.hasOwn(SITE_MEDIA_TYPES, file.type)) return setNotice({ tone: "error", text: t("siteContent.media.errors.type") });
    if (file.size > SITE_MEDIA_MAX_BYTES) return setNotice({ tone: "error", text: t("siteContent.media.errors.size") });
    setBusy(true);
    setNotice(null);
    try {
      const body = new FormData();
      body.set("file", file);
      body.set("label", label);
      const response = await fetch("/api/admin/site-media", { method: "POST", body, credentials: "same-origin" });
      const result = (await response.json().catch(() => null)) as { ok?: boolean; code?: string; item?: SiteMediaItem } | null;
      if (response.ok && result?.ok && result.item) {
        setUploaded((items) => [result.item!, ...items]);
        setLabel("");
        setNotice({ tone: "ok", text: t("siteContent.media.uploadedOk") });
      } else setNotice({ tone: "error", text: t(result?.code ?? "siteContent.media.errors.unavailable") });
    } catch {
      setNotice({ tone: "error", text: t("siteContent.media.errors.unavailable") });
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const remove = async (id: string) => {
    setBusy(true);
    const result = await deleteSiteMediaAction(id, reason).catch(() => ({ ok: false, code: "siteContent.media.errors.unavailable" }));
    setBusy(false);
    if (result.ok) {
      setUploaded((items) => items.filter((item) => item.id !== id));
      setRemoving(null);
      setReason("");
      setNotice({ tone: "ok", text: t("siteContent.media.deleted") });
    } else setNotice({ tone: "error", text: t(result.code) });
  };

  const total = found.length + foundUploaded.length;
  return (
    <div className="flex flex-col gap-md" data-testid="site-media-library">
      <div className="flex flex-wrap items-center gap-md">
        <Input type="search" dir="auto" aria-label={t("siteContent.media.search")} placeholder={t("siteContent.media.search")} value={query} onChange={(e) => setQuery(e.target.value)} className="max-w-sm" />
        <span className="text-label text-fg-muted" aria-live="polite">{t("siteContent.media.count").replace("{count}", String(total))}</span>
      </div>

      {canManage ? (
      <div className="flex flex-col gap-xs rounded-sm border border-strong p-sm" data-testid="site-media-upload">
        {uploadEnabled ? (
          <>
            <p className="text-label text-fg-muted">{t("siteContent.media.uploadHint")}</p>
            <div className="flex flex-wrap items-end gap-sm">
              <Input dir="auto" aria-label={t("siteContent.media.labelField")} placeholder={t("siteContent.media.labelField")} maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} className="max-w-xs" disabled={busy} />
              <input ref={fileInput} type="file" accept={SITE_MEDIA_ACCEPT} className="sr-only" aria-label={t("siteContent.media.upload")} tabIndex={-1} onChange={(e) => upload(e.target.files?.[0])} />
              <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => fileInput.current?.click()}>
                {busy ? t("siteContent.media.uploading") : t("siteContent.media.upload")}
              </Button>
            </div>
          </>
        ) : (
          <p className="text-label text-fg-muted">{t("siteContent.media.uploadOff")}</p>
        )}
        {notice ? <p role={notice.tone === "error" ? "alert" : "status"} className={`text-label ${notice.tone === "error" ? "text-danger" : "text-success"}`}>{notice.text}</p> : null}
      </div>
      ) : null}

      {total === 0 ? <p className="text-body text-fg-muted">{t("siteContent.media.none")}</p> : null}

      {foundUploaded.length > 0 ? (
        <section className="flex flex-col gap-sm" aria-label={t("siteContent.media.uploaded")}>
          <h2 className="text-label text-fg-muted">{t("siteContent.media.uploaded")}</h2>
          <ul className="grid grid-cols-2 gap-sm sm:grid-cols-3 lg:grid-cols-4" data-testid="site-media-uploaded">
            {foundUploaded.map((item) => (
              <li key={item.id} className={`flex flex-col gap-xs rounded-sm border p-xs ${current === item.src ? "border-focus" : "border-strong"}`}>
                {onPick ? (
                  <button type="button" aria-label={`${t("siteContent.media.choose")}: ${item.label ?? nameOf(item.src)}`} aria-pressed={current === item.src} className="flex flex-col gap-xs text-start" onClick={() => onPick(item.src)}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- a thumbnail of an uploaded picture */}
                    <img src={item.src} alt="" loading="lazy" className="h-24 w-full rounded-sm bg-surface-2 object-contain" />
                    <span dir="auto" className="truncate text-label text-fg" title={item.label ?? item.src}>{item.label ?? nameOf(item.src)}</span>
                  </button>
                ) : (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element -- a thumbnail of an uploaded picture */}
                    <img src={item.src} alt="" loading="lazy" className="h-24 w-full rounded-sm bg-surface-2 object-contain" />
                    <span dir="auto" className="truncate text-label text-fg" title={item.label ?? item.src}>{item.label ?? nameOf(item.src)}</span>
                    <span dir="ltr" className="break-all text-label text-fg-muted" title={item.src}>{item.src}</span>
                    <div className="flex flex-wrap items-center gap-xs">
                      <Button variant="ghost" size="sm" aria-label={`${t("siteContent.media.copy")}: ${item.label ?? nameOf(item.src)}`} onClick={() => copy(item.src)}>
                        {copied === item.src ? t("siteContent.media.copied") : t("siteContent.media.copy")}
                      </Button>
                      {!canManage ? null : item.inUse ? (
                        <span className="text-label text-fg-muted">{t("siteContent.media.inUse")}</span>
                      ) : removing === item.id ? null : (
                        <Button variant="ghost" size="sm" aria-label={`${t("siteContent.media.remove")}: ${item.label ?? nameOf(item.src)}`} disabled={busy} onClick={() => { setRemoving(item.id); setReason(""); }}>
                          {t("siteContent.media.remove")}
                        </Button>
                      )}
                    </div>
                    {removing === item.id ? (
                      <div className="flex flex-col gap-xs">
                        <Input dir="auto" aria-label={t("siteContent.media.removeReason")} placeholder={t("siteContent.media.removeReason")} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
                        <Button size="sm" disabled={busy || reason.trim().length < 3} onClick={() => remove(item.id)}>{t("siteContent.media.removeConfirm")}</Button>
                      </div>
                    ) : null}
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {found.length > 0 ? (
        <section className="flex flex-col gap-sm" aria-label={t("siteContent.media.bundled")}>
          <h2 className="text-label text-fg-muted">{t("siteContent.media.bundled")}</h2>
          <ul className="grid grid-cols-2 gap-sm sm:grid-cols-3 lg:grid-cols-4">
            {found.map((src) => (
              <li key={src} className={`flex flex-col gap-xs rounded-sm border p-xs ${current === src ? "border-focus" : "border-strong"}`}>
                {onPick ? (
                  <button type="button" aria-label={`${t("siteContent.media.choose")}: ${nameOf(src)}`} aria-pressed={current === src} className="flex flex-col gap-xs text-start" onClick={() => onPick(src)}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- a thumbnail of a bundled picture */}
                    <img src={src} alt="" loading="lazy" className="h-24 w-full rounded-sm bg-surface-2 object-contain" />
                    <span dir="ltr" className="truncate text-label text-fg" title={src}>{nameOf(src)}</span>
                  </button>
                ) : (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element -- a thumbnail of a bundled picture */}
                    <img src={src} alt="" loading="lazy" className="h-24 w-full rounded-sm bg-surface-2 object-contain" />
                    <span dir="ltr" className="break-all text-label text-fg" title={src}>{src}</span>
                    <Button variant="ghost" size="sm" className="self-start" aria-label={`${t("siteContent.media.copy")}: ${nameOf(src)}`} onClick={() => copy(src)}>
                      {copied === src ? t("siteContent.media.copied") : t("siteContent.media.copy")}
                    </Button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
