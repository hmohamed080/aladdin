"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/context";
import { Button, Input } from "@/components/ui/controls";
import { productLinkUrl } from "@/lib/marketplace/product-link";

/** The product's public link, built on the site address the seller is on, with a copy button. Read only. */
export function ProductLinkField({ path, code }: { path: readonly string[]; code: string }) {
  const { t } = useI18n();
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => setOrigin(window.location.origin), []);
  const url = origin ? productLinkUrl(origin, path, code) : "";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // the field stays selectable: the seller can copy by hand
    }
  };

  return (
    <div className="flex flex-col gap-sm rounded-md border bg-surface p-md">
      <label htmlFor="product-link" className="text-label text-fg-secondary">
        {t("marketplaceSeller.link.title")}
      </label>
      <div className="flex flex-wrap gap-sm">
        <Input id="product-link" readOnly dir="ltr" value={url} className="min-w-64 flex-1" onFocus={(e) => e.currentTarget.select()} />
        <Button variant="outline" disabled={!url} onClick={() => void copy()}>
          {copied ? t("marketplaceSeller.link.copied") : t("marketplaceSeller.link.copy")}
        </Button>
      </div>
      <p className="text-label text-fg-muted">{t("marketplaceSeller.link.hint")}</p>
    </div>
  );
}
