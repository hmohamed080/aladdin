"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { useI18n } from "@/lib/i18n/context";
import { type CatalogView } from "@/lib/ui/catalog-view";
import { Pager } from "@/components/ui/pager";
import { Badge } from "@/components/ui/primitives";
import { BadgeCheckIcon } from "@/components/ui/icons";
import { type PagedLoad } from "@/lib/pagination/batches";
import { usePagedList } from "@/lib/pagination/use-paged-list";
import { ProductMedia } from "@/features/commerce/product-media";
import { SaveProductButton } from "@/features/commerce/save-product-button";
import { ViewToggle } from "@/features/showroom-shell/view-toggle";
import { SHOWROOM_ROOT } from "@/features/showroom-shell/navigation";
import { EngineerSaveProductButton } from "@/features/engineer/save-product-icon";
import { loadUnifiedCatalogBatchAction, type UnifiedCatalogBatchResult } from "@/server/actions/unified-catalog-feed";
import type { UnifiedCatalogCard } from "./unified-catalog-data";

const quoteHref = (id: string) => `/home/engineer/requests/new?product=${id}`;

function Supplier({ card }: { card: UnifiedCatalogCard }) {
  const { t } = useI18n();
  return (
    <span className="inline-flex min-w-0 max-w-full items-center gap-1 text-fg-secondary">
      <span className="truncate" dir="auto">{card.supplierName}</span>
      {card.supplierVerified ? (
        <span className="shrink-0 text-success" title={t("commerce.catalog.verifiedSupplier")}><BadgeCheckIcon size={13} /></span>
      ) : null}
    </span>
  );
}

/** Browse products over the UNIFIED product (ADR-0042): the same grid/list, save control and paging; no price, ever. */
export function UnifiedCatalogResults({
  products, total, filters, orgId, savedIds, initialView, imageUrls: initialImageUrls = {}, savedOnly = false, detailBase = `${SHOWROOM_ROOT}/catalog`,
  mode = "showroom",
  loadMore = loadUnifiedCatalogBatchAction,
}: {
  products: UnifiedCatalogCard[];
  total: number;
  filters: { q?: string; category?: string; supplier?: string };
  /** The viewing organization; `null` for an engineer, who has none. */
  orgId: string | null;
  savedIds: string[];
  initialView: CatalogView;
  imageUrls?: Record<string, string>;
  /** The shortlist page: every card is saved, and un-saving removes it in place. */
  savedOnly?: boolean;
  /** Where a product's detail page lives for this surface. */
  detailBase?: string;
  /** `engineer`: no detail page, a personal collection and a "request a quote" action. */
  mode?: "showroom" | "engineer";
  loadMore?: (filters: { q?: string; category?: string; supplier?: string }, offset: number) => Promise<UnifiedCatalogBatchResult>;
}) {
  const { t } = useI18n();
  const [view, setView] = useState<CatalogView>(initialView);
  const [imageUrls, setImageUrls] = useState(initialImageUrls);
  const [saved, setSaved] = useState(() => new Set(savedIds));

  const load = useCallback<PagedLoad<UnifiedCatalogCard>>(
    async (offset) => {
      const res = await loadMore(filters, offset);
      if (!res.ok) return null;
      setImageUrls((prev) => ({ ...prev, ...res.imageUrls }));
      setSaved((prev) => {
        const next = new Set(prev);
        for (const p of res.products) next.delete(p.id);
        for (const id of res.savedIds) next.add(id);
        return next;
      });
      return { items: res.products, total: res.total };
    },
    [filters, loadMore],
  );
  const list = usePagedList(products, total, load);
  const items = list.items;
  const detailHref = (id: string) => `${detailBase}/${id}`;
  const save = (p: UnifiedCatalogCard) =>
    mode === "engineer"
      ? <EngineerSaveProductButton productId={p.id} saved={saved.has(p.id)} onChange={onSavedChange(p.id)} />
      : orgId ? <SaveProductButton unified orgId={orgId} productId={p.id} saved={saved.has(p.id)} compact onChange={onSavedChange(p.id)} /> : null;
  const onSavedChange = (id: string) => (next: boolean) => {
    if (savedOnly && !next) list.remove(id);
    setSaved((prev) => {
      const set = new Set(prev);
      if (next) set.add(id);
      else set.delete(id);
      return set;
    });
  };

  return (
    <section className="flex flex-col gap-md" aria-label={t("showroomCatalog.title")}>
      <div className="flex items-center justify-between gap-sm">
        <p className="text-label text-fg-muted" data-testid={savedOnly ? "showroom-saved-count" : "showroom-catalog-count"}>{t(savedOnly ? "showroomSaved.count" : "showroomCatalog.count", { count: String(list.total) })}</p>
        <ViewToggle view={view} onChange={setView} testIdPrefix="showroom-catalog" />
      </div>
      {view === "grid" ? (
        <ul className="grid grid-cols-2 gap-sm tablet:grid-cols-3 tablet:gap-md desktop:grid-cols-4 wide:grid-cols-5" data-testid="showroom-catalog-grid">
          {items.map((p) => (
            <li key={p.id} className="min-w-0">
              <div className="group flex h-full flex-col gap-2 rounded-md border bg-surface p-2 transition-colors hover:border-strong tablet:p-sm" data-testid="showroom-catalog-card">
                <div className="relative">
                  <ProductMedia src={imageUrls[p.id] ?? null} alt={p.name} aspect="aspect-[4/3] tablet:aspect-[16/9]" />
                  <span className="absolute start-1.5 top-1.5 max-w-[calc(100%-3.5rem)]"><Badge tone="neutral">{p.categoryLabel}</Badge></span>
                  <span className="absolute end-1.5 top-1.5">
                    {save(p)}
                  </span>
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  {mode === "engineer" ? <p className="line-clamp-2 w-full text-body font-medium leading-snug text-fg" dir="auto">{p.name}</p> : <Link href={detailHref(p.id)} className="line-clamp-2 w-full text-body font-medium leading-snug text-fg hover:text-accent" dir="auto">{p.name}</Link>}
                  {p.code ? <p className="w-full truncate text-label text-fg-muted" data-testid="card-code"><span dir="ltr">{p.code}</span></p> : null}
                  <p className="w-full truncate text-label text-fg-muted" dir="auto" data-testid="card-meta">{[p.typeLabel, p.brand].filter(Boolean).join(" • ")}</p>
                  <div className="mt-auto w-full border-t pt-2 text-label"><Supplier card={p} /></div>
                  {mode === "engineer" ? <Link href={quoteHref(p.id)} className="inline-flex h-9 w-full shrink-0 items-center justify-center rounded-sm border border-strong px-3 text-label font-medium text-fg">{t("engineerCatalog.requestQuote")}</Link> : null}
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="flex flex-col gap-sm" data-testid="showroom-catalog-list">
          {items.map((p) => (
            <li key={p.id} className="min-w-0">
              <div className="group flex flex-wrap items-center gap-x-md gap-y-2 rounded-md border bg-surface p-2 transition-colors hover:border-strong tablet:flex-nowrap tablet:p-sm" data-testid="showroom-catalog-row">
                {(() => {
                  const identity = (
                    <>
                      <div className="w-16 shrink-0 tablet:w-20"><ProductMedia src={imageUrls[p.id] ?? null} alt={p.name} aspect="aspect-square" /></div>
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="line-clamp-2 text-body font-medium leading-snug text-fg group-hover:text-accent" dir="auto">{p.name}</span>
                        {p.code ? <span className="truncate text-label text-fg-muted" dir="ltr" data-testid="card-code">{p.code}</span> : null}
                      </span>
                    </>
                  );
                  const cls = "flex min-w-0 flex-1 basis-[calc(100%-3.5rem)] items-center gap-3";
                  return mode === "engineer" ? <div className={cls}>{identity}</div> : <Link href={detailHref(p.id)} className={cls}>{identity}</Link>;
                })()}
                <span className="order-last flex w-full min-w-0 items-center gap-x-sm text-label tablet:order-none tablet:w-auto tablet:gap-x-md">
                  <span className="shrink-0"><Badge tone="neutral">{p.categoryLabel}</Badge></span>
                  <span className="flex min-w-0 flex-1 tablet:w-52 tablet:flex-none"><Supplier card={p} /></span>
                  <span className="min-w-0 truncate text-fg-muted tablet:w-44" dir="auto" data-testid="card-meta">{p.typeLabel}</span>
                </span>
                {save(p)}
                <Link href={mode === "engineer" ? quoteHref(p.id) : detailHref(p.id)} className="order-last inline-flex h-9 w-full shrink-0 items-center justify-center rounded-sm border border-strong px-3 text-label font-medium text-fg tablet:w-auto">{mode === "engineer" ? t("engineerCatalog.requestQuote") : t("showroomCatalog.viewDetails")}</Link>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pager shown={items.length} total={list.total} loading={list.loading} failed={list.failed} onMore={() => void list.more()} onLess={list.less} testId="showroom-catalog" />
    </section>
  );
}
