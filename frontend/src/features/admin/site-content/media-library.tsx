"use client";

import { useMemo, useState } from "react";
import { Button, Input } from "@/components/ui/controls";
import { useI18n } from "@/lib/i18n/context";
import { MEDIA_LIBRARY } from "@/lib/site-content/media-library";

/** The pictures whose path contains every word typed. */
export function searchMedia(query: string, library: readonly string[] = MEDIA_LIBRARY): string[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return library.filter((src) => words.every((word) => src.toLowerCase().includes(word)));
}

const nameOf = (src: string) => src.slice(src.lastIndexOf("/") + 1);

/**
 * The bundled pictures a page may use, with a search box. With `onPick` a picture is chosen by clicking it (the image field
 * of the builder); without it each picture offers its path to copy (the media page).
 */
export function MediaLibrary({ onPick, current }: { onPick?: (src: string) => void; current?: string }) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const found = useMemo(() => searchMedia(query), [query]);
  const copy = async (src: string) => {
    try {
      await navigator.clipboard.writeText(src);
      setCopied(src);
    } catch {
      setCopied(null);
    }
  };
  return (
    <div className="flex flex-col gap-md" data-testid="site-media-library">
      <div className="flex flex-wrap items-center gap-md">
        <Input type="search" dir="auto" aria-label={t("siteContent.media.search")} placeholder={t("siteContent.media.search")} value={query} onChange={(e) => setQuery(e.target.value)} className="max-w-sm" />
        <span className="text-label text-fg-muted" aria-live="polite">{t("siteContent.media.count").replace("{count}", String(found.length))}</span>
      </div>
      {found.length === 0 ? <p className="text-body text-fg-muted">{t("siteContent.media.none")}</p> : null}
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
    </div>
  );
}
