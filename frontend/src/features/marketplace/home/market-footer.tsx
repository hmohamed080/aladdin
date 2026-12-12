"use client";

import { FacebookLogoIcon, InstagramLogoIcon, TiktokLogoIcon } from "@phosphor-icons/react";
import Image from "next/image";
import Link from "next/link";
import { isMarketplaceOrderingEnabled } from "@/lib/env";
import { SOCIAL_LINKS } from "../../landing/brand/landing-brand-links";
import { useAuthGateLinks } from "../live/auth-gate-links";
import { useCartViewer } from "../live/viewer-context";
import type { Locale } from "../marketplace-types";
import { label, type HomeCategory } from "./home-types";
import styles from "./market-frame.module.css";

const copy = {
  ar: { about: "سوق لخامات التشطيب الداخلي وحلول الديكور.", shop: "تسوق", help: "المساعدة", support: "تواصل معنا", privacy: "الخصوصية", terms: "الشروط", deletion: "حذف البيانات", account: "حسابك", myAccount: "حسابي", signIn: "تسجيل الدخول", register: "إنشاء حساب", orders: "طلباتي", cart: "السلة", returns: "المرتجعات", business: "للشركات", showroom: "تسجيل معرض", supplier: "انضم كمورد" },
  en: { about: "A marketplace for interior finishing materials and decoration solutions.", shop: "Shop", help: "Help", support: "Contact us", privacy: "Privacy", terms: "Terms", deletion: "Data deletion", account: "Account", myAccount: "My account", signIn: "Sign in", register: "Create account", orders: "My orders", cart: "Cart", returns: "Returns", business: "For businesses", showroom: "Showroom registration", supplier: "Supplier sign-up" },
} as const;

/** The brand's own accounts, the same ones the landing page links to. */
const SOCIAL = [
  { name: "Facebook", href: SOCIAL_LINKS.facebook, Glyph: FacebookLogoIcon },
  { name: "Instagram", href: SOCIAL_LINKS.instagram, Glyph: InstagramLogoIcon },
  { name: "TikTok", href: SOCIAL_LINKS.tiktok, Glyph: TiktokLogoIcon },
];

/** The Marketplace storefront footer. Every link is a page that exists. */
export function MarketFooter({ locale, categories, logoHref = "/market" }: { locale: Locale; categories: HomeCategory[]; logoHref?: string }) {
  const t = copy[locale];
  const { signedIn } = useCartViewer();
  const auth = useAuthGateLinks(locale);
  const account: [string, string][] = signedIn ? [[t.myAccount, "/home"]] : [[t.signIn, "/auth/sign-in"], [t.register, "/auth/sign-up"]];
  if (isMarketplaceOrderingEnabled()) account.push([t.orders, "/market/orders"], [t.cart, "/market/cart"], [t.returns, "/market/returns"]);
  const columns: { title: string; links: [string, string][] }[] = [
    { title: t.shop, links: categories.slice(0, 4).map((c): [string, string] => [label(c.label, locale), c.href]) },
    { title: t.help, links: [[t.support, "/auth/support"], [t.privacy, "/legal/privacy"], [t.terms, "/legal/terms"], [t.deletion, "/legal/data-deletion"]] },
    { title: t.account, links: account },
    { title: t.business, links: [[t.showroom, "/auth/sign-up?type=showroom"], [t.supplier, "/auth/sign-up?type=supplier"]] },
  ];
  return (
    <footer className={styles.footer}>
      {auth.gate}
      <div className={styles.footerPanel}>
        <div className={styles.footerBrand}>
          <Link href={logoHref} className={styles.logo} style={{ justifySelf: "start" }}><Image src="/landing-brand/mark-cream.png" alt="" width={56} height={56} /><span>ALADDIN</span></Link>
          <p>{t.about}</p>
          <div className={styles.social}>
            {SOCIAL.map(({ name, href, Glyph }) => <a key={name} href={href} target="_blank" rel="noopener noreferrer" aria-label={name}><Glyph size={26} weight="fill" aria-hidden="true" /></a>)}
          </div>
        </div>
        {columns.filter((column) => column.links.length > 0).map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 data-plain="">{column.title}</h2>
            <ul>
              {column.links.map(([text, href]) => <li key={text}><Link href={href} onClick={(e) => auth.open(href, e)}>{text}</Link></li>)}
            </ul>
          </nav>
        ))}
      </div>
    </footer>
  );
}
