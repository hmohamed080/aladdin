"use client";

import { HeartIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { wishlistItemsAction, type WishlistItems } from "@/server/actions/marketplace-wishlist";
import type { Locale } from "../marketplace-types";
import { LazyAuthGate } from "./auth-gate-lazy";
import { MarketplaceImagesProvider } from "./image-urls";
import { ProductCard } from "./product-card";
import { wishlistCopy } from "./wishlist-copy";
import { useWishlist } from "./wishlist-store";
import styles from "./wishlist.module.css";

export function WishlistPage({ locale }: { locale: Locale }) {
  const t = wishlistCopy[locale];
  const { ready, signedIn, slugs, remove } = useWishlist();
  const [data, setData] = useState<(WishlistItems & { asked: string[] }) | null>(null);
  const [failed, setFailed] = useState(false);
  // a guest is asked at once; after closing, the button on the page asks again
  const [gate, setGate] = useState(true);
  // ask again only for something not asked about yet; removing a product needs no request
  const unasked = slugs.filter((s) => !data?.asked.includes(s)).join(",");

  const load = useCallback(async (asked: string[]) => {
    setFailed(false);
    try {
      const result = await wishlistItemsAction(asked);
      setData({ ...result, asked });
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    if (ready && unasked) void load([...slugs]);
    // `unasked` stands for the slugs that matter here
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, unasked, load]);

  const items = slugs.map((s) => data?.items.find((item) => item.slug === s)).filter((item) => item !== undefined);
  const gone = data ? slugs.filter((s) => data.missing.includes(s)) : [];

  let body;
  if (failed) {
    body = <div className={styles.state} role="alert"><p>{t.failed}</p><button type="button" className={styles.cta} onClick={() => load([...slugs])}>{t.retry}</button></div>;
  } else if (!ready || (slugs.length > 0 && unasked)) {
    body = <div className={styles.state} role="status"><p>{t.loading}</p></div>;
  } else if (!signedIn) {
    body = (
      <div className={styles.state}>
        <HeartIcon size={56} aria-hidden="true" />
        <h2>{t.signInTitle}</h2>
        <p>{t.signInText}</p>
        <button type="button" className={styles.cta} onClick={() => setGate(true)}>{t.signIn}</button>
        {gate ? <LazyAuthGate locale={locale} returnTo="/market/wishlist" onClose={() => setGate(false)} /> : null}
      </div>
    );
  } else if (slugs.length === 0) {
    body = (
      <div className={styles.state}>
        <HeartIcon size={56} aria-hidden="true" />
        <h2>{t.emptyTitle}</h2>
        <p>{t.emptyBody}</p>
        <Link href="/market" className={styles.cta}>{t.browse}</Link>
      </div>
    );
  } else {
    body = (
      <MarketplaceImagesProvider images={data?.images ?? {}}>
        {gone.length > 0 ? (
          <p className={styles.gone}>{t.gone(gone.length)}<button type="button" onClick={() => gone.forEach(remove)}>{t.clearGone}</button></p>
        ) : null}
        <ul className={styles.grid}>
          {items.map((item) => <li key={item.slug}><ProductCard item={item} locale={locale} /></li>)}
        </ul>
      </MarketplaceImagesProvider>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <h1 data-plain>{t.title}{ready && slugs.length > 0 ? ` (${slugs.length})` : ""}</h1>
        <p>{t.note}</p>
      </div>
      {body}
    </div>
  );
}
