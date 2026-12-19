"use client";

import { SearchBox } from "./search-box";
import { CaretDownIcon, CaretRightIcon, HeadsetIcon, HeartIcon, ListIcon, PackageIcon, ShoppingCartSimpleIcon, SignOutIcon, TagIcon, UserIcon, type Icon } from "@phosphor-icons/react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LanguageSwitch } from "@/components/layout/switchers";
import { signOut } from "@/server/actions/auth";
import { isMarketplaceOrderingEnabled } from "@/lib/env";
import { useAuthGateLinks } from "../live/auth-gate-links";
import { useLiveCart } from "../live/live-cart-store";
import { useCartViewer } from "../live/viewer-context";
import { useWishlist } from "../live/wishlist-store";
import type { Locale } from "../marketplace-types";
import type { MenuColumn } from "./demo-catalog";
import { label, type HomeCategory } from "./home-types";
import { CategoryBar, TYPE_ICONS } from "./category-bar";
import { BlockFrame } from "./block-frame";
import type { BlockStyle } from "./block-style";
import { isActive, type DealsBar } from "./marketplace-sections";
import { onPageScroll, pageScrollTop } from "@/lib/ui/page-scroll";
import { useNow } from "./use-now";
import styles from "./market-frame.module.css";

const copy = {
  ar: { home: "الصفحة الرئيسية لعلاء الدين", search: "ابحث بالاسم أو الكود", searchButton: "بحث", clear: "مسح", recentSearches: "عمليات البحث الأخيرة", clearAll: "حذف", logIn: "تسجيل الدخول", help: "المساعدة", cart: "السلة", wishlist: "المفضلة", categories: "الأقسام", myAccount: "حسابي", signOut: "تسجيل الخروج", orders: "طلباتي", returns: "المرتجعات", support: "تواصل معنا", privacy: "الخصوصية", terms: "الشروط" },
  en: { home: "Aladdin home", search: "Search by name or code", searchButton: "Search", clear: "Clear", recentSearches: "Recently searched", clearAll: "Remove", logIn: "Log in", help: "Help", cart: "Cart", wishlist: "Wishlist", categories: "Categories", myAccount: "My account", signOut: "Sign out", orders: "My orders", returns: "Returns", support: "Contact us", privacy: "Privacy", terms: "Terms" },
} as const;

/** "Name | message": the name carries the accent. */
function DealsText({ text }: { text: string }) {
  const [name = "", ...rest] = text.split("|");
  if (rest.length === 0) return <span>{text}</span>;
  return <><strong>{name.trim()}</strong><i aria-hidden="true" /><span>{rest.join("|").trim()}</span></>;
}

/** A disclosure menu of page links; it closes on Escape and when focus leaves it. */
function Menu({ icon: Glyph, title, links, signOutLabel }: { icon: Icon; title: string; links: [string, string][]; /** a signed-in viewer ends the session from the same menu */ signOutLabel?: string }) {
  const close = (el: HTMLDetailsElement) => { el.open = false; };
  return (
    <details
      name="market-menu"
      className={styles.menu}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) close(e.currentTarget); }}
      onKeyDown={(e) => { if (e.key === "Escape") { close(e.currentTarget); e.currentTarget.querySelector("summary")?.focus(); } }}
    >
      {/* Safari does not focus a clicked summary by itself; without focus the blur above never fires. */}
      <summary className={styles.action} onClick={(e) => e.currentTarget.focus()}>
        <Glyph size={28} aria-hidden="true" /><span>{title}</span><CaretDownIcon size={16} aria-hidden="true" />
      </summary>
      <ul>
        {links.map(([text, href]) => <li key={href}><Link href={href}>{text}</Link></li>)}
        {signOutLabel ? <li><form action={signOut}><button type="submit"><SignOutIcon size={16} aria-hidden="true" />{signOutLabel}</button></form></li> : null}
      </ul>
    </details>
  );
}

/** The Marketplace storefront header: deals strip (only while published), logo, search, account, help, cart, categories. */
export function MarketHeader({ locale, q, categories, activeType, dealsBar, dealsBarStyle, dealsBarId = "deals-bar", selected, menus, drawer = false, logoHref = "/market" }: { locale: Locale; q: string; categories: HomeCategory[]; activeType: string; dealsBar: DealsBar | null; dealsBarStyle?: BlockStyle; /** builder preview only */ dealsBarId?: string; selected?: string | null; /** hover panel per category key */ menus?: Record<string, MenuColumn[]>; /** category pages: the categories fold into a menu button beside the logo */ drawer?: boolean; /** the market home itself points the logo at the landing page */ logoHref?: string }) {
  const t = copy[locale];
  const now = useNow();
  const cart = useLiveCart();
  const wishlist = useWishlist();
  const auth = useAuthGateLinks(locale);
  const { signedIn } = useCartViewer();
  const ordering = isMarketplaceOrderingEnabled();
  const head = useRef<HTMLElement>(null);
  const deals = useRef<HTMLDivElement>(null);
  const foldInner = useRef<HTMLDivElement>(null);
  // The header stays pinned under the deals strip; the category row folds away once the visitor has scrolled down
  // (not while the page builder is previewing it) and returns near the top. Two thresholds stop it flickering.
  const pinned = selected === undefined;
  const [condensed, setCondensed] = useState(false);
  useEffect(() => {
    const el = head.current;
    if (!pinned || !el) return;
    const measure = () => {
      el.style.setProperty("--deals-h", `${deals.current?.offsetHeight ?? 0}px`);
      el.style.setProperty("--fold-h", `${foldInner.current?.offsetHeight ?? 0}px`);
    };
    measure();
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    for (const node of [deals.current, foldInner.current]) if (node) watch?.observe(node);
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setCondensed((was) => (was ? pageScrollTop() > 40 : pageScrollTop() > 120)));
    };
    onScroll();
    const stopScroll = onPageScroll(onScroll);
    return () => {
      cancelAnimationFrame(frame);
      stopScroll();
      watch?.disconnect();
    };
  }, [pinned]);
  const accountLinks: [string, string][] = [[t.myAccount, "/home"]];
  if (ordering) accountLinks.push([t.orders, "/market/orders"], [t.returns, "/market/returns"]);
  const helpLinks: [string, string][] = [[t.support, "/auth/support"], [t.privacy, "/legal/privacy"], [t.terms, "/legal/terms"]];
  return (
    <header ref={head} className={styles.header} data-pinned={pinned || undefined} data-condensed={(pinned && condensed) || undefined}>
      {dealsBar && (selected !== undefined || (now && isActive(dealsBar, now))) ? (
        <div ref={deals}>
        <BlockFrame id={dealsBarId} style={dealsBarStyle} selected={selected}>
          <Link href={dealsBar.href} className={styles.dealsBar} data-surface=""><TagIcon className={styles.twoTone} size={30} weight="duotone" aria-hidden="true" /><DealsText text={label(dealsBar.text, locale)} /><span className={styles.dealsArrow} aria-hidden="true"><CaretRightIcon size={16} weight="bold" className={styles.flip} /></span></Link>
        </BlockFrame>
        </div>
      ) : null}
      <div className={styles.top}>
        <div className={styles.brand}>
          {drawer ? (
            <details className={styles.drawer} onKeyDown={(e) => { if (e.key === "Escape") { e.currentTarget.open = false; e.currentTarget.querySelector("summary")?.focus(); } }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false; }}>
              <summary aria-label={t.categories} onClick={(e) => e.currentTarget.focus()}><ListIcon size={26} weight="bold" aria-hidden="true" /></summary>
              <ul>
                {categories.map((c) => {
                  const TypeIcon = TYPE_ICONS[c.key] ?? PackageIcon;
                  return <li key={c.key}><Link href={c.href} aria-current={activeType === c.key ? "page" : undefined}><TypeIcon size={22} aria-hidden="true" />{label(c.label, locale)}</Link></li>;
                })}
              </ul>
            </details>
          ) : null}
          <Link href={logoHref} className={styles.logo} aria-label={t.home}>
            <Image src="/landing-brand/mark-navy.png" alt="" width={56} height={56} />
            <span>ALADDIN</span>
          </Link>
        </div>
        <SearchBox key={q} q={q} locale={locale} placeholder={t.search} buttonLabel={t.searchButton} clearLabel={t.clear} recentLabel={t.recentSearches} clearRecentLabel={t.clearAll} />
        <div className={styles.actions}>
          {signedIn ? (
            <Menu icon={UserIcon} title={t.myAccount} links={accountLinks} signOutLabel={t.signOut} />
          ) : (
            // a guest has nothing to choose from: one button opens the dialog (sign in, or create a personal account)
            <button type="button" className={styles.action} onClick={() => auth.show("sign-in")}><UserIcon size={28} aria-hidden="true" /><span>{t.logIn}</span></button>
          )}
          {auth.gate}
          <Menu icon={HeadsetIcon} title={t.help} links={helpLinks} />
          <Link href="/market/wishlist" className={styles.cart} aria-label={wishlist.count > 0 ? `${t.wishlist} (${wishlist.count})` : t.wishlist} title={t.wishlist}>
            <HeartIcon size={30} aria-hidden="true" />
            {wishlist.count > 0 ? <span aria-hidden="true">{wishlist.count}</span> : null}
          </Link>
          {ordering ? (
            <Link href="/market/cart" className={styles.cart} aria-label={cart.count > 0 ? `${t.cart} (${cart.count})` : t.cart}>
              <ShoppingCartSimpleIcon size={30} aria-hidden="true" />
              {cart.count > 0 ? <span aria-hidden="true">{cart.count > 99 ? "99+" : cart.count}</span> : null}
            </Link>
          ) : null}
          <span className={styles.language}><LanguageSwitch /></span>
        </div>
      </div>
      {drawer ? null : <div className={styles.fold}><div ref={foldInner}><CategoryBar locale={locale} categories={categories} activeType={activeType} menus={menus} /></div></div>}
    </header>
  );
}
