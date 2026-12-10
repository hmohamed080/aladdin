import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { LOCALE_COOKIE, resolveLocale } from "@/lib/i18n/config";
import { createTranslator } from "@/lib/i18n/translate";
import { requireShowroomContext } from "@/features/showroom-shell/context";
import { SHOWROOM_ROOT } from "@/features/showroom-shell/navigation";
import { ShowroomPageHero, MY_PRODUCTS_HERO_ART } from "@/features/showroom-shell/page-hero";
import { ProductForm } from "@/features/marketplace/seller/product-form";
import { PackageIcon } from "@/components/ui/icons";
import { loadProductTypeSchemas } from "@/server/queries/marketplace-seller-catalog";

export const dynamic = "force-dynamic";

/**
 * /showroom/my-products/new - the ONE product form (ADR-0042): the product is entered once here, the platform team approves it,
 * and it is then visible to B2B buyers. Listing it in the Marketplace is a later, separate step.
 */
export default async function ShowroomNewProductPage() {
  const { supabase, org } = await requireShowroomContext();
  // Creating needs catalog.write (or ownership); the database enforces it again.
  if (!org.capabilities.includes("catalog.write") && !org.capabilities.includes("org.manage")) notFound();
  const locale = resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value);
  const t = createTranslator(locale);
  const schemas = await loadProductTypeSchemas(supabase);
  return (
    <div className="flex flex-col gap-md" data-testid="new-product">
      <ShowroomPageHero
        locale={locale}
        titleId="new-product-title"
        Icon={PackageIcon}
        art={MY_PRODUCTS_HERO_ART}
        title={t("showroomProducts.createTitle")}
        subtitle={t("showroomProducts.createHeroSubtitle")}
        back={
          <Link href={`${SHOWROOM_ROOT}/my-products`} className="inline-flex w-fit items-center gap-1 rounded-sm border border-strong px-2.5 py-1 text-label text-fg-secondary hover:bg-surface-2 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
            <span aria-hidden="true" className="rtl:rotate-180">←</span>
            {t("showroomProducts.backToList")}
          </Link>
        }
      />
      <ProductForm unified organizationId={org.organizationId} schemas={schemas} />
    </div>
  );
}
