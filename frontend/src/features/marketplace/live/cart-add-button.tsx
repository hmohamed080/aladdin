"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { ShoppingCartIcon } from "@phosphor-icons/react";
import { CheckIcon, MinusIcon, PlusIcon, ShoppingBagIcon, TrashIcon } from "@/components/ui/icons";
import { useI18n } from "@/lib/i18n/context";
import { useIsOwnShowroom } from "./viewer-context";
import { liveCartCopy } from "./live-cart-copy";
import { useLiveCart } from "./live-cart-store";
import { liveCopy } from "./live-copy";
import v2 from "../marketplace-v2.module.css";

/**
 * "Add to cart" on a product card (Marketplace catalogue and the home page). A product with one active
 * variant goes straight into the browser cart (the header cart counts it at once); a product with
 * several variants opens its page to choose; an out-of-stock product says so. Prices are never taken
 * from here: the cart re-quotes everything from the database.
 */
export function CartAddButton({
  slug,
  sku,
  inStock,
  sellerSlug,
  className,
  doneClassName,
  quick = false,
}: {
  slug: string;
  sku: string | null | undefined;
  inStock: boolean;
  /** public slug of the showroom that sells it; the button is hidden when the signed-in viewer works for that showroom (the database refuses it too) */
  sellerSlug?: string | null;
  className?: string;
  doneClassName?: string;
  /** icon-only "+" (the compact card): the words stay for screen readers */
  quick?: boolean;
}) {
  const { locale } = useI18n();
  const c = liveCartCopy[locale];
  const cart = useLiveCart();
  const own = useIsOwnShowroom(sellerSlug);
  const [flash, setFlash] = useState<"added" | "cart_full" | null>(null);
  useEffect(() => {
    if (!flash) return;
    const id = window.setTimeout(() => setFlash(null), 1800);
    return () => window.clearTimeout(id);
  }, [flash]);

  if (own) return null;
  if (!inStock) {
    return (
      <button type="button" className={className} disabled aria-disabled="true">
        {quick ? <><PlusIcon size={22} aria-hidden="true" /><span className="sr-only">{liveCopy[locale].outOfStock}</span></> : liveCopy[locale].outOfStock}
      </button>
    );
  }
  if (!sku) {
    return (
      <Link href={`/market/products/${slug}`} className={className}>
        {quick ? <PlusIcon size={22} aria-hidden="true" /> : <ShoppingBagIcon size={18} aria-hidden="true" />}
        {quick ? <span className="sr-only">{c.chooseOptions}</span> : c.chooseOptions}
      </Link>
    );
  }
  if (quick) return <QuickAdd slug={slug} sku={sku} />;
  const inCartQty = cart.ready ? (cart.lines.find((l) => l.slug === slug && l.sku === sku)?.qty ?? 0) : 0;
  return (
    <>
      <button
        type="button"
        className={`${className ?? ""} ${flash === "added" && doneClassName ? doneClassName : ""}`}
        onClick={() => setFlash(cart.add(slug, sku))}
      >
        {flash === "added" ? <CheckIcon size={quick ? 22 : 18} aria-hidden="true" /> : quick ? <PlusIcon size={22} aria-hidden="true" /> : <ShoppingBagIcon size={18} aria-hidden="true" />}
        {quick ? <span className="sr-only">{flash === "added" ? c.addedToCart : inCartQty > 0 ? `${c.inCart} (${inCartQty}) +` : c.addToCart}</span> : flash === "added" ? c.addedToCart : inCartQty > 0 ? `${c.inCart} (${inCartQty}) +` : c.addToCart}
      </button>
      <span className="sr-only" role="status">{flash === "added" ? c.addedToCart : flash === "cart_full" ? c.cartFull : ""}</span>
    </>
  );
}

/**
 * The "+" on a compact card, which changes as the buyer uses it (the way Noon does it): "+" adds the product and
 * turns into a stepper (remove or minus, the count, plus); a moment after the last tap, and not while the pointer or
 * keyboard focus is on it, the stepper folds into a cart mark with the count that leads to the cart. A product that
 * is already in the cart starts as that cart mark; pointing at the mark opens the stepper again (a tap on a touch
 * screen follows the link to the cart). One box holds the three faces, so the colour, the width and the faces
 * themselves change with a transition, and a count that changes rolls to the new number.
 */
function QuickAdd({ slug, sku }: { slug: string; sku: string }) {
  const { locale } = useI18n();
  const c = liveCartCopy[locale];
  const cart = useLiveCart();
  const qty = cart.ready ? (cart.lines.find((l) => l.slug === slug && l.sku === sku)?.qty ?? 0) : 0;
  const [open, setOpen] = useState(false);
  const [held, setHeld] = useState(false);
  const [full, setFull] = useState(false);
  // how long the stepper stays after the last tap (long) or after the pointer leaves a hover that opened it (short)
  const [wait, setWait] = useState(2500);
  // the last count above zero stays on the stepper while it fades out after a removal, and the roll direction follows the change
  const [shown, setShown] = useState(Math.max(qty, 1));
  const [dir, setDir] = useState(1);
  if (qty > 0 && qty !== shown) {
    setDir(qty > shown ? 1 : -1);
    setShown(qty);
  }
  useEffect(() => {
    if (!open || held) return;
    const id = window.setTimeout(() => setOpen(false), wait);
    return () => window.clearTimeout(id);
  }, [open, held, qty, wait]);

  const face = qty === 0 ? "plus" : open ? "steps" : "mark";
  const roll = { "--roll": dir > 0 ? "55%" : "-55%" } as CSSProperties;
  return (
    <div className={v2.morph} data-face={face} onMouseEnter={() => face === "steps" && setHeld(true)} onMouseLeave={() => setHeld(false)} onFocus={() => face === "steps" && setHeld(true)} onBlur={() => setHeld(false)}>
      <button
        type="button"
        className={`${v2.face} ${v2.facePlus}`}
        tabIndex={face === "plus" ? 0 : -1}
        onClick={() => { if (cart.add(slug, sku) === "added") { setFull(false); setWait(2500); setOpen(true); } else setFull(true); }}
      >
        <PlusIcon size={22} aria-hidden="true" />
        <span className="sr-only">{c.addToCart}</span>
      </button>
      <div className={`${v2.face} ${v2.faceSteps}`}>
        <button type="button" className={v2.stepBtn} tabIndex={face === "steps" ? 0 : -1} aria-label={qty <= 1 ? c.removeFromCart : c.decreaseQty} onClick={() => { setWait(2500); if (qty === 1) { cart.remove(slug, sku); setOpen(false); } else cart.setQty(slug, sku, qty - 1); }}>
          {qty <= 1 ? <TrashIcon size={20} aria-hidden="true" /> : <MinusIcon size={20} aria-hidden="true" />}
        </button>
        <span key={shown} className={v2.stepCount} style={roll} role="status" aria-live="polite">{shown}</span>
        <button type="button" className={v2.stepBtn} tabIndex={face === "steps" ? 0 : -1} aria-label={c.increaseQty} onClick={() => { setWait(2500); cart.add(slug, sku); }}>
          <PlusIcon size={20} aria-hidden="true" />
        </button>
      </div>
      <Link href="/market/cart" className={`${v2.face} ${v2.faceMark}`} tabIndex={face === "mark" ? 0 : -1} aria-label={`${c.viewCart} (${shown})`} onMouseEnter={() => { if (face !== "mark") return; setWait(700); setHeld(true); setOpen(true); }}>
        <ShoppingCartIcon size={26} weight="regular" aria-hidden="true" />
        <span key={shown} className={v2.cartCount} style={roll} aria-hidden="true">{shown}</span>
      </Link>
      <span className="sr-only" role="status">{full ? c.cartFull : ""}</span>
    </div>
  );
}
