"use client";

import { AngleIcon, CaretDownIcon, CaretLeftIcon, CaretRightIcon, DoorIcon, GridFourIcon, HeadsetIcon, HeartIcon, ImageIcon, ListIcon, LockKeyIcon, MagnifyingGlassIcon, PackageIcon, PaintRollerIcon, RowsIcon, RulerIcon, ScrollIcon, ShoppingCartSimpleIcon, SignOutIcon, StackIcon, TagIcon, UserIcon, WallIcon, type Icon } from "@phosphor-icons/react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ComponentType, type MouseEvent } from "react";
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
import { CorniceIcon, CurtainIcon, MarbleSwatchIcon, SkirtingIcon, WoodSwatchIcon } from "./market-icons";
import { BlockFrame } from "./block-frame";
import type { BlockStyle } from "./block-style";
import { isActive, type DealsBar } from "./marketplace-sections";
import { useNow } from "./use-now";
import styles from "./market-frame.module.css";

const copy = {
  ar: { home: "الصفحة الرئيسية لعلاء الدين", search: "ابحث بالاسم أو الكود", searchButton: "بحث", account: "حسابي", signIn: "تسجيل الدخول", help: "المساعدة", cart: "السلة", wishlist: "المفضلة", categories: "الأقسام", myAccount: "حسابي", signOut: "تسجيل الخروج", register: "إنشاء حساب", orders: "طلباتي", returns: "المرتجعات", support: "تواصل معنا", privacy: "الخصوصية", terms: "الشروط", prev: "أقسام سابقة", next: "أقسام تانية" },
  en: { home: "Aladdin home", search: "Search by name or code", searchButton: "Search", account: "Account", signIn: "Sign in", help: "Help", cart: "Cart", wishlist: "Wishlist", categories: "Categories", myAccount: "My account", signOut: "Sign out", register: "Create account", orders: "My orders", returns: "Returns", support: "Contact us", privacy: "Privacy", terms: "Terms", prev: "Previous categories", next: "More categories" },
} as const;

/** One glyph per product type; a type without one shows the package. */
const TYPE_ICONS: Record<string, ComponentType<{ size?: number; "aria-hidden"?: "true" }>> = {
  wallpaper: ScrollIcon,
  wood_alternative: WoodSwatchIcon,
  marble_alternative: MarbleSwatchIcon,
  sheeboard: StackIcon,
  cornice: CorniceIcon,
  corner_trim: AngleIcon,
  wall_panel: WallIcon,
  skirting: SkirtingIcon,
  interior_door: DoorIcon,
  armored_door: LockKeyIcon,
  vinyl_flooring: GridFourIcon,
  spc_flooring: RowsIcon,
  hdf_flooring: RulerIcon,
  curtain: CurtainIcon,
  poster: ImageIcon,
  paint: PaintRollerIcon,
};

/** "Name | message": the name carries the accent. */
function DealsText({ text }: { text: string }) {
  const [name = "", ...rest] = text.split("|");
  if (rest.length === 0) return <span>{text}</span>;
  return <><strong>{name.trim()}</strong><i aria-hidden="true" /><span>{rest.join("|").trim()}</span></>;
}

/** A disclosure menu of page links; it closes on Escape and when focus leaves it. */
function Menu({ icon: Glyph, title, links, signOutLabel, onPick }: { icon: Icon; title: string; links: [string, string][]; /** a signed-in viewer ends the session from the same menu */ signOutLabel?: string; /** takes over a link (returns true when it did) */ onPick?: (href: string, event: MouseEvent) => boolean }) {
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
        {links.map(([text, href]) => <li key={href}><Link href={href} onClick={(e) => { if (onPick?.(href, e)) close(e.currentTarget.closest("details")!); }}>{text}</Link></li>)}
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
  const bar = useRef<HTMLElement>(null);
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
      frame = requestAnimationFrame(() => setCondensed((was) => (was ? window.scrollY > 40 : window.scrollY > 120)));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      watch?.disconnect();
    };
  }, [pinned]);
  // `forward` follows the reading direction, so the same call works right to left.
  const slide = (forward: boolean) => bar.current?.scrollBy({ left: (forward ? 1 : -1) * (locale === "ar" ? -1 : 1) * bar.current.clientWidth * 0.7, behavior: "smooth" });
  const accountLinks: [string, string][] = signedIn ? [[t.myAccount, "/home"]] : [[t.signIn, "/auth/sign-in"], [t.register, "/auth/sign-up"]];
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
        {/* A plain GET form: search works before (and without) JavaScript. `key` refreshes the box when the URL changes. */}
        <form className={styles.search} role="search" action="/market">
          <MagnifyingGlassIcon size={20} aria-hidden="true" />
          <input key={q} type="search" name="q" defaultValue={q} maxLength={100} placeholder={t.search} aria-label={t.search} required />
          <button type="submit">{t.searchButton}</button>
        </form>
        <div className={styles.actions}>
          <Menu icon={UserIcon} title={signedIn ? t.myAccount : t.account} links={accountLinks} signOutLabel={signedIn ? t.signOut : undefined} onPick={auth.open} />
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
      {drawer ? null : <div className={styles.fold}><div ref={foldInner}><div className={styles.barRow}>
      <button type="button" className={styles.barArrow} aria-label={t.prev} onClick={() => slide(false)}><CaretLeftIcon size={16} className={styles.flip} aria-hidden="true" /></button>
      <nav ref={bar} className={styles.categories} aria-label={t.categories}>
        {categories.map((c) => {
          const TypeIcon = TYPE_ICONS[c.key] ?? PackageIcon;
          const on = activeType === c.key;
          return (
            // Escape, or choosing a link, drops focus so the panel (opened by hover or focus) closes.
            <div key={c.key} className={styles.navItem} onKeyDown={(e) => { if (e.key === "Escape") (document.activeElement as HTMLElement | null)?.blur(); }} onClick={() => (document.activeElement as HTMLElement | null)?.blur()}>
              <Link href={c.href} className={styles.category} aria-current={on ? "page" : undefined}>
                <TypeIcon size={24} aria-hidden="true" />
                {label(c.label, locale)}
              </Link>
              {menus?.[c.key] ? (
                <div className={styles.mega}>
                  <div className={styles.megaColumns}>
                    {menus[c.key]!.map((column) => (
                      <section key={column.title.en}>
                        <p>{label(column.title, locale)}</p>
                        <ul>{column.links.map((link) => <li key={link.label.en}><Link href={link.href}>{label(link.label, locale)}</Link></li>)}</ul>
                      </section>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}
      </nav>
      <button type="button" className={styles.barArrow} aria-label={t.next} onClick={() => slide(true)}><CaretRightIcon size={16} className={styles.flip} aria-hidden="true" /></button>
      </div></div></div>}
    </header>
  );
}
