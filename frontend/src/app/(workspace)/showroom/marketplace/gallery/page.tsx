import { getMessages } from "@/lib/i18n/translate";
import { PageHeader } from "@/components/ui/workspace-layout";
import { StorefrontIcon } from "@/components/ui/icons";
import { requireApprovedSeller } from "@/features/marketplace/seller/seller-gate";
import Link from "next/link";
import { cn } from "@/lib/ui/cn";
import { GalleryBrowser } from "@/features/marketplace/seller/gallery-browser";

export const dynamic = "force-dynamic";

/** /showroom/marketplace/gallery — every image (and, under the PDF tab, every PDF) the showroom uploaded, with its name; the names can be edited here. */
export default async function MarketplaceGalleryPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const { org, locale } = await requireApprovedSeller();
  const kind = (await searchParams).kind === "pdf" ? "pdf" : "image";
  const t = getMessages(locale).marketplaceSeller.gallery;
  return (
    <div className="flex flex-col gap-lg">
      <PageHeader locale={locale} Icon={StorefrontIcon} title={t.title} subtitle={t.subtitle} />
      <nav className="flex gap-sm" aria-label={t.title}>
        {(["image", "pdf"] as const).map((k) => (
          <Link
            key={k}
            href={k === "pdf" ? "?kind=pdf" : "?"}
            aria-current={kind === k ? "page" : undefined}
            className={cn("rounded-pill border px-3 py-1.5 text-label", kind === k ? "bg-accent-solid text-on-accent" : "text-fg")}
          >
            {k === "pdf" ? t.tabPdf : t.tabImages}
          </Link>
        ))}
      </nav>
      <GalleryBrowser key={kind} organizationId={org.organizationId} kind={kind} />
    </div>
  );
}
