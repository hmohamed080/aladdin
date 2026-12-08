import { getMessages } from "@/lib/i18n/translate";
import { PageHeader } from "@/components/ui/workspace-layout";
import { StorefrontIcon } from "@/components/ui/icons";
import { requireApprovedSeller } from "@/features/marketplace/seller/seller-gate";
import { GalleryBrowser } from "@/features/marketplace/seller/gallery-browser";

export const dynamic = "force-dynamic";

/** /showroom/marketplace/gallery — every image the showroom uploaded, with its name; the names can be edited here. */
export default async function MarketplaceGalleryPage() {
  const { org, locale } = await requireApprovedSeller();
  const t = getMessages(locale).marketplaceSeller.gallery;
  return (
    <div className="flex flex-col gap-lg">
      <PageHeader locale={locale} Icon={StorefrontIcon} title={t.title} subtitle={t.subtitle} />
      <GalleryBrowser organizationId={org.organizationId} />
    </div>
  );
}
