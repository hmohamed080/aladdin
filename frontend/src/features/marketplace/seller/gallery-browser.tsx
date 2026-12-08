"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n/context";
import { Button, Input } from "@/components/ui/controls";
import { cn } from "@/lib/ui/cn";
import { deleteGalleryFilesAction, listGalleryAction, setGalleryFileNameAction, type GalleryItem } from "@/server/actions/marketplace-seller";
import { ACCEPTED_IMAGE_TYPES, uploadGalleryImages, uploadGalleryPdf } from "./image-upload";
import { MARKETPLACE_PDF_TYPE } from "@/lib/storage/marketplace-images";
import { errorKey } from "./errors";

/**
 * The showroom's gallery: every stored file once, with its name, the products that show it, a search box and
 * "load more". Two uses:
 *   - the gallery page (`selectable` off): names can be edited, files can be selected and deleted everywhere;
 *   - the picker of the product form (`selectable` on): the parent owns the selection (`selected`, `onToggle`).
 * Selecting works on the images shown, one by one or all at once.
 */
export function GalleryBrowser({
  organizationId,
  selectable = false,
  selected,
  onToggle,
  onSelectMany,
  maxSelected,
  kind = "image",
}: {
  organizationId: string;
  selectable?: boolean;
  selected?: ReadonlySet<string>;
  onToggle?: (item: GalleryItem) => void;
  /** Picker only: select (or clear) every image shown, as far as the free slots allow. */
  onSelectMany?: (items: GalleryItem[], select: boolean) => void;
  maxSelected?: number;
  /** Which files the gallery shows: images (default) or the PDFs. */
  kind?: "image" | "pdf";
}) {
  const { t, locale } = useI18n();
  const ar = locale === "ar";
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const request = useRef(0);
  const [uploadingName, setUploadingName] = useState<string | null>(null);

  const upload = async (list: FileList | null) => {
    const files = list ? [...list] : [];
    if (files.length === 0) return;
    setError(null);
    const failures: { name: string; code: string }[] = [];
    if (kind === "pdf") {
      for (const file of files) {
        setUploadingName(file.name);
        const r = await uploadGalleryPdf(organizationId, file);
        if ("code" in r) failures.push({ name: file.name, code: r.code });
      }
      setUploadingName(null);
    } else {
      failures.push(...(await uploadGalleryImages(organizationId, files, setUploadingName)));
    }
    if (failures.length > 0) setError(failures.map((f) => `${f.name}: ${t(errorKey(f.code))}`).join(" · "));
    await load(query, 0);
  };

  const load = useCallback(
    async (q: string, offset: number) => {
      const mine = ++request.current;
      setLoading(true);
      setError(null);
      const r = await listGalleryAction(organizationId, q, offset, kind);
      if (mine !== request.current) return; // a newer search replaced this one
      setLoading(false);
      if (!r.ok) return setError(t(errorKey(r.code)));
      setTotal(r.total);
      // a new result set replaces the old one: a selection never outlives the files the deletion warning is built from
      if (offset === 0) setChecked(new Set());
      setItems((prev) => (offset === 0 ? r.items : [...prev, ...r.items]));
    },
    [organizationId, t, kind],
  );

  // Typing searches after a short pause, from the first page.
  useEffect(() => {
    const timer = setTimeout(() => void load(query, 0), query ? 300 : 0);
    return () => clearTimeout(timer);
  }, [query, load]);

  const rename = async (item: GalleryItem, name: string) => {
    const clean = name.trim();
    if ((item.name ?? "") === clean) return;
    const r = await setGalleryFileNameAction(item.id, clean);
    if (!r.ok) return setError(t(errorKey(r.code)));
    setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, name: clean || null } : x)));
  };

  const active = selectable ? (selected ?? new Set<string>()) : checked;
  const allShown = items.length > 0 && items.every((i) => active.has(i.id));
  const productName = (u: { nameAr: string; nameEn: string }) => (ar ? u.nameAr : u.nameEn);

  const toggle = (item: GalleryItem) => {
    if (selectable) return onToggle?.(item);
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(item.id)) next.delete(item.id);
      else next.add(item.id);
      return next;
    });
  };
  const toggleAll = () => {
    if (selectable) return onSelectMany?.(items, !allShown);
    setChecked(allShown ? new Set() : new Set(items.map((i) => i.id)));
  };

  const doDelete = async () => {
    setDeleting(true);
    setError(null);
    const r = await deleteGalleryFilesAction([...checked]);
    setDeleting(false);
    setConfirming(false);
    if (!r.ok) setError(t(errorKey(r.code)));
    setChecked(new Set());
    await load(query, 0);
  };

  const toDelete = items.filter((i) => checked.has(i.id));
  const affectedProducts = new Map<string, string>();
  for (const i of toDelete) for (const u of i.uses) affectedProducts.set(u.productId, productName(u));

  return (
    <div className="flex flex-col gap-md">
      <div className="flex flex-wrap items-center gap-sm">
        <Input
          type="search"
          value={query}
          className="min-w-48 flex-1"
          placeholder={t(kind === "pdf" ? "marketplaceSeller.gallery.searchPdf" : "marketplaceSeller.gallery.search")}
          aria-label={t("marketplaceSeller.gallery.search")}
          onChange={(e) => setQuery(e.target.value)}
        />
        <label className={cn("inline-flex cursor-pointer items-center rounded-md border px-3 py-1.5 text-label text-fg", uploadingName !== null && "pointer-events-none opacity-60")}>
          {uploadingName !== null ? t("marketplaceSeller.gallery.uploading", { name: uploadingName }) : t(kind === "pdf" ? "marketplaceSeller.gallery.uploadPdf" : "marketplaceSeller.gallery.upload")}
          <input
            type="file"
            multiple
            accept={kind === "pdf" ? MARKETPLACE_PDF_TYPE : ACCEPTED_IMAGE_TYPES.join(",")}
            className="sr-only"
            disabled={uploadingName !== null}
            onChange={(e) => {
              const input = e.target;
              void upload(input.files).finally(() => {
                input.value = "";
              });
            }}
          />
        </label>
        {items.length > 0 ? (
          <Button variant="outline" size="sm" onClick={toggleAll}>
            {allShown ? t("marketplaceSeller.gallery.clearSelection") : t("marketplaceSeller.gallery.selectAll")}
          </Button>
        ) : null}
        {!selectable && checked.size > 0 ? (
          <>
            <span className="text-label text-fg-muted">{t("marketplaceSeller.gallery.selectedCount", { count: checked.size })}</span>
            <Button variant="danger" size="sm" onClick={() => setConfirming(true)}>
              {t("marketplaceSeller.gallery.deleteSelected")}
            </Button>
          </>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-label text-danger">
          {error}
        </p>
      ) : null}
      {!loading && items.length === 0 && !error ? (
        <p className="text-body text-fg-muted">{query ? t("marketplaceSeller.gallery.noResults") : t(kind === "pdf" ? "marketplaceSeller.gallery.emptyPdf" : "marketplaceSeller.gallery.empty")}</p>
      ) : null}
      <ul className="grid grid-cols-2 gap-sm tablet:grid-cols-3 desktop:grid-cols-4">
        {items.map((item) => {
          const chosen = active.has(item.id);
          const firstUse = item.uses[0];
          const label = item.name ?? (firstUse ? productName(firstUse) : "");
          const full = selectable && !chosen && maxSelected !== undefined && active.size >= maxSelected;
          return (
            <li key={item.id} className={cn("flex flex-col overflow-hidden rounded-md border bg-surface", chosen && "ring-2 ring-accent")}>
              <div className="relative aspect-square w-full bg-surface-2">
                {kind === "pdf" ? (
                  <a
                    href={`/showroom/marketplace/pdf/${item.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="grid h-full w-full place-items-center text-title text-fg-muted hover:text-fg"
                    aria-label={t("marketplaceSeller.gallery.openPdf", { name: label })}
                  >
                    PDF
                  </a>
                ) : item.url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- a ticketed private URL, not a static asset
                  <img src={item.url} alt={label} className="h-full w-full object-cover" loading="lazy" />
                ) : null}
                <label className="absolute start-2 top-2 grid h-7 w-7 cursor-pointer place-items-center rounded-pill bg-surface/90">
                  <input
                    type="checkbox"
                    checked={chosen}
                    disabled={full}
                    aria-label={t("marketplaceSeller.gallery.choose", { name: label })}
                    onChange={() => toggle(item)}
                  />
                </label>
              </div>
              {selectable ? (
                <p className="truncate px-2 py-1 text-label text-fg" dir="auto" title={label}>
                  {label}
                </p>
              ) : (
                <input
                  defaultValue={item.name ?? ""}
                  placeholder={firstUse ? productName(firstUse) : ""}
                  maxLength={200}
                  dir="auto"
                  aria-label={t("marketplaceSeller.gallery.rename")}
                  className="w-full truncate border-t bg-transparent px-2 py-1 text-label text-fg focus:outline-none focus:ring-1 focus:ring-accent"
                  onBlur={(e) => void rename(item, e.target.value)}
                />
              )}
              <p className="truncate px-2 pb-1 text-label text-fg-muted" dir="auto" title={item.uses.map(productName).join(" · ")}>
                {t("marketplaceSeller.gallery.usedIn", { count: item.uses.length })}
              </p>
            </li>
          );
        })}
      </ul>
      {items.length < total ? (
        <div>
          <Button variant="outline" disabled={loading} onClick={() => void load(query, items.length)}>
            {t("marketplaceSeller.gallery.loadMore", { shown: items.length, total })}
          </Button>
        </div>
      ) : null}

      {confirming ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-sm" role="presentation" onClick={() => !deleting && setConfirming(false)}>
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label={t("marketplaceSeller.gallery.deleteTitle")}
            className="flex max-h-[90vh] w-full max-w-lg flex-col gap-md overflow-y-auto rounded-md border bg-surface p-md shadow-card"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-title text-fg">{t("marketplaceSeller.gallery.deleteTitle")}</h2>
            <p role="alert" className="text-body text-danger">
              {t("marketplaceSeller.gallery.deleteWarning", { files: toDelete.length, products: affectedProducts.size })}
            </p>
            <ul className="flex list-disc flex-col gap-1 ps-md text-body text-fg">
              {[...affectedProducts.entries()].map(([id, name]) => (
                <li key={id} dir="auto">
                  {name}
                </li>
              ))}
            </ul>
            <p className="text-label text-fg-muted">{t("marketplaceSeller.gallery.deleteHint")}</p>
            <div className="flex justify-end gap-sm">
              <Button variant="ghost" disabled={deleting} onClick={() => setConfirming(false)}>
                {t("marketplaceSeller.gallery.cancel")}
              </Button>
              <Button variant="danger" disabled={deleting} onClick={() => void doDelete()}>
                {deleting ? t("marketplaceSeller.gallery.deleting") : t("marketplaceSeller.gallery.deleteEverywhere")}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
