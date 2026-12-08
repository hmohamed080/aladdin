"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n/context";
import { Button } from "@/components/ui/controls";
import type { GalleryItem } from "@/server/actions/marketplace-seller";
import { GalleryBrowser } from "./gallery-browser";

/**
 * "Choose from the gallery": a dialog over the showroom's gallery. The chosen files come back as gallery items; the
 * caller shows them in the product (the same stored file, no new upload). At most `max` can be chosen, the free
 * slots of the product.
 */
export function GalleryPicker({
  organizationId,
  max,
  kind = "image",
  onPick,
  onClose,
}: {
  organizationId: string;
  max: number;
  kind?: "image" | "pdf";
  onPick: (items: GalleryItem[]) => void | Promise<void>;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [chosen, setChosen] = useState<Map<string, GalleryItem>>(new Map());
  const [busy, setBusy] = useState(false);

  const toggle = (item: GalleryItem) =>
    setChosen((prev) => {
      const next = new Map(prev);
      if (next.has(item.id)) next.delete(item.id);
      else if (next.size < max) next.set(item.id, item);
      return next;
    });
  const selectMany = (items: GalleryItem[], select: boolean) =>
    setChosen((prev) => {
      const next = new Map(prev);
      for (const item of items) {
        if (!select) next.delete(item.id);
        else if (next.size < max) next.set(item.id, item);
      }
      return next;
    });

  const confirm = async () => {
    setBusy(true);
    await onPick([...chosen.values()]);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-sm" role="presentation" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t(kind === "pdf" ? "marketplaceSeller.gallery.pickerPdfTitle" : "marketplaceSeller.gallery.pickerTitle")}
        className="flex max-h-[90vh] w-full max-w-4xl flex-col gap-md overflow-hidden rounded-md border bg-surface p-md shadow-card"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-title text-fg">{t(kind === "pdf" ? "marketplaceSeller.gallery.pickerPdfTitle" : "marketplaceSeller.gallery.pickerTitle")}</h2>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <GalleryBrowser
            organizationId={organizationId}
            selectable
            selected={new Set(chosen.keys())}
            onToggle={toggle}
            onSelectMany={selectMany}
            maxSelected={max}
            kind={kind}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-sm">
          <p className="text-label text-fg-muted">{t("marketplaceSeller.gallery.chosen", { count: chosen.size, max })}</p>
          <div className="flex gap-sm">
            <Button variant="ghost" onClick={onClose} disabled={busy}>
              {t("marketplaceSeller.gallery.cancel")}
            </Button>
            <Button variant="accent" onClick={() => void confirm()} disabled={busy || chosen.size === 0}>
              {busy ? t("marketplaceSeller.gallery.adding") : t("marketplaceSeller.gallery.add")}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
