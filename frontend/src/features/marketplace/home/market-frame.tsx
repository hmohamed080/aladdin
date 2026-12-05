import "server-only";
import { bukra, hurme } from "@/features/landing/brand/landing-brand-fonts";
import { isMarketplaceDemoEnabled } from "@/lib/env";
import { headerCategories, loadMarketplaceHomeContent } from "@/server/queries/marketplace-home";
import { loadPublicFacets } from "@/server/queries/marketplace-public";
import type { Locale } from "../marketplace-types";
import { demoMenus } from "./demo-catalog";
import { demoCategories, demoHomeContent } from "./demo-content";
import { MarketFooter } from "./market-footer";
import { MarketHeader } from "./market-header";
import styles from "./market-frame.module.css";

/**
 * The storefront frame every Marketplace page shares: the same header, categories, deals strip and footer as
 * `/market`. Spread the result on `MarketplaceShell`. `contained` is the product page's centred column; every
 * other inner page gets the storefront surfaces and actions.
 */
export async function loadMarketFrame(locale: Locale, { activeType = "", contained = false }: { activeType?: string; contained?: boolean } = {}) {
  const demo = isMarketplaceDemoEnabled();
  const [facets, content] = await Promise.all([
    loadPublicFacets(null),
    demo ? Promise.resolve(demoHomeContent(new Date())) : loadMarketplaceHomeContent(),
  ]);
  const categories = demo ? demoCategories : headerCategories(facets);
  return {
    className: `${styles.ds} ${contained ? styles.contained : styles.inner} ${hurme.variable} ${bukra.variable}`,
    header: <MarketHeader locale={locale} q="" categories={categories} activeType={activeType} hasOffers={demo || Boolean(content.flash || content.percentBanner)} dealsBar={content.dealsBar} menus={demo ? demoMenus : undefined} />,
    footer: <MarketFooter locale={locale} categories={categories} />,
  };
}
