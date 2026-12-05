"use client";

import { useEffect, useSyncExternalStore } from "react";

/**
 * Recently viewed products, kept in this browser only (localStorage). Nothing is sent anywhere. The product page calls
 * `RecentlyViewedTracker`; the home reads the list with `useRecentlyViewed`.
 */
const KEY = "aladdin.market.recent.v1";
const MAX = 8;

export type RecentItem = { slug: string; name: string; imageId?: string | null; priceEgp?: number | null };

export function parseRecent(raw: string | null): RecentItem[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value
      .filter((v): v is RecentItem => typeof v === "object" && v !== null && typeof (v as RecentItem).slug === "string" && typeof (v as RecentItem).name === "string" && /^[a-z0-9-]{1,120}$/.test((v as RecentItem).slug))
      .slice(0, MAX)
      .map((v) => ({
        slug: v.slug,
        name: v.name,
        ...(typeof v.imageId === "string" && /^[0-9a-f-]{1,64}$/i.test(v.imageId) ? { imageId: v.imageId } : {}),
        ...(typeof v.priceEgp === "number" && Number.isFinite(v.priceEgp) ? { priceEgp: v.priceEgp } : {}),
      }));
  } catch {
    return [];
  }
}

export function pushRecent(list: RecentItem[], item: RecentItem): RecentItem[] {
  return [item, ...list.filter((i) => i.slug !== item.slug)].slice(0, MAX);
}

export function RecentlyViewedTracker({ slug, name, imageId, priceEgp }: RecentItem) {
  useEffect(() => {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(pushRecent(parseRecent(window.localStorage.getItem(KEY)), { slug, name, imageId, priceEgp })));
    } catch {
      /* storage unavailable (private mode): the list is a convenience, not a requirement */
    }
  }, [slug, name, imageId, priceEgp]);
  return null;
}

const subscribeStorage = (notify: () => void) => {
  window.addEventListener("storage", notify);
  return () => window.removeEventListener("storage", notify);
};
const readRaw = () => {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

/** This browser's own list: empty on the server and while hydrating. */
export function useRecentlyViewed(): RecentItem[] {
  return parseRecent(useSyncExternalStore(subscribeStorage, readRaw, () => null));
}
