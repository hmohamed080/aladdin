"use client";

import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n/context";
import { Button } from "@/components/ui/controls";
import { MARKETPLACE_PDF_TYPE } from "@/lib/storage/marketplace-images";
import {
  clearProductPdfAction,
  getProductPdfAction,
  setProductPdfAction,
  type GalleryItem,
  type ProductPdf,
} from "@/server/actions/marketplace-seller";
import { GalleryPicker } from "./gallery-picker";
import { uploadGalleryPdf } from "./image-upload";
import { errorKey } from "./errors";

/**
 * The product's optional PDF, apart from the images. A saved product stores the choice at once; a new product keeps
 * it (`value`/`onChange`) and the form attaches it after the first save. The file always lives in the gallery.
 */
export function ProductPdfSection({
  organizationId,
  productId,
  value,
  onChange,
  disabled,
}: {
  organizationId: string;
  productId?: string;
  /** New product only: the file chosen so far. */
  value: ProductPdf | null;
  onChange: (pdf: ProductPdf | null) => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const [saved, setSaved] = useState<ProductPdf | null>(null);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!productId) return;
    let live = true;
    void getProductPdfAction(productId).then((r) => {
      if (live && r.ok) setSaved(r.pdf);
    });
    return () => {
      live = false;
    };
  }, [productId]);

  const current = productId ? saved : value;

  const choose = async (pdf: ProductPdf) => {
    setError(null);
    if (!productId) return onChange(pdf);
    const r = await setProductPdfAction(productId, pdf.fileId);
    if (!r.ok) return setError(t(errorKey(r.code)));
    setSaved(pdf);
  };

  const upload = async (file: File) => {
    setBusy(true);
    setError(null);
    const r = await uploadGalleryPdf(organizationId, file);
    if ("code" in r) setError(t(errorKey(r.code)));
    else await choose({ fileId: r.fileId, name: file.name });
    setBusy(false);
  };

  const remove = async () => {
    setError(null);
    if (!productId) return onChange(null);
    const r = await clearProductPdfAction(productId);
    if (!r.ok) return setError(t(errorKey(r.code)));
    setSaved(null);
  };

  const pick = async (items: GalleryItem[]) => {
    const item = items[0];
    if (item) await choose({ fileId: item.id, name: item.name ?? "" });
  };

  return (
    <div className="flex flex-col gap-sm">
      {current ? (
        <div className="flex flex-wrap items-center gap-sm rounded-md border bg-surface p-sm">
          <span className="text-label text-fg-muted">PDF</span>
          <span className="min-w-0 flex-1 truncate text-body text-fg" dir="auto" title={current.name ?? ""}>
            {current.name || t("marketplaceSeller.pdf.title")}
          </span>
          {productId ? (
            <a
              href={`/showroom/marketplace/pdf/${current.fileId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-label text-accent underline"
            >
              {t("marketplaceSeller.pdf.open")}
            </a>
          ) : null}
          <Button variant="ghost" size="sm" disabled={disabled || busy} onClick={() => void remove()}>
            {t("marketplaceSeller.pdf.remove")}
          </Button>
        </div>
      ) : (
        <p className="text-body text-fg-muted">{t("marketplaceSeller.pdf.none")}</p>
      )}
      {!productId && value ? <p className="text-label text-fg-muted">{t("marketplaceSeller.pdf.queued")}</p> : null}
      <div className="flex flex-wrap gap-sm">
        <Button variant="outline" size="sm" disabled={disabled || busy} onClick={() => input.current?.click()}>
          {busy ? t("marketplaceSeller.pdf.uploading") : t("marketplaceSeller.pdf.upload")}
        </Button>
        <Button variant="outline" size="sm" disabled={disabled || busy} onClick={() => setPicking(true)}>
          {t("marketplaceSeller.pdf.fromGallery")}
        </Button>
        <input
          ref={input}
          type="file"
          accept={MARKETPLACE_PDF_TYPE}
          className="sr-only"
          onChange={(e) => {
            const el = e.target;
            const file = el.files?.[0];
            if (file) void upload(file).finally(() => (el.value = ""));
          }}
        />
      </div>
      {picking ? (
        <GalleryPicker organizationId={organizationId} max={1} kind="pdf" onPick={pick} onClose={() => setPicking(false)} />
      ) : null}
      {error ? (
        <p role="alert" className="text-label text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
