"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { useCartViewer } from "./viewer-context";

/**
 * The wishlist of a signed-in buyer; a guest has none. One list per account, kept in this browser, holding only public
 * product slugs, newest first: names, prices and availability are asked of the database every time it is shown.
 */
export const WISHLIST_KEY = "aladdin.marketplace.wishlist.v1";
/** The product a guest tried to save, added once they come back signed in (this tab only). */
export const WISHLIST_PENDING_KEY = "aladdin.marketplace.wishlist.pending.v1";
export const WISHLIST_MAX = 48;
const SLUG = /^[a-z0-9-]{1,120}$/;

export const wishlistKey = (account: string) => `${WISHLIST_KEY}:${account}`;

const EMPTY: readonly string[] = Object.freeze([]);
const cache = new Map<string, readonly string[]>();
const listeners = new Set<() => void>();

export function parseWishlist(raw: string | null): string[] {
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(value)) return [];
    return [...new Set(value.filter((s): s is string => typeof s === "string" && SLUG.test(s)))].slice(0, WISHLIST_MAX);
  } catch {
    return [];
  }
}

function snapshot(account: string | undefined): readonly string[] {
  if (!account || typeof window === "undefined") return EMPTY;
  let list = cache.get(account);
  if (!list) {
    try {
      list = parseWishlist(window.localStorage.getItem(wishlistKey(account)));
    } catch {
      list = [];
    }
    cache.set(account, list);
  }
  return list;
}

function commit(account: string, next: readonly string[]) {
  cache.set(account, next);
  try {
    window.localStorage.setItem(wishlistKey(account), JSON.stringify(next));
  } catch {
    /* private mode / blocked storage: the wishlist then lives for this visit only */
  }
  for (const l of listeners) l();
}

export type ToggleResult = "added" | "removed" | "full";

export function toggleWishlist(account: string, slug: string): ToggleResult {
  const list = snapshot(account);
  if (list.includes(slug)) {
    commit(account, list.filter((s) => s !== slug));
    return "removed";
  }
  if (!SLUG.test(slug) || list.length >= WISHLIST_MAX) return "full";
  commit(account, [slug, ...list]);
  return "added";
}

export function rememberPendingWish(slug: string) {
  try {
    window.sessionStorage.setItem(WISHLIST_PENDING_KEY, slug);
  } catch {
    /* blocked storage: the buyer taps the heart again after signing in */
  }
}

function addPendingWish(account: string) {
  let slug: string | null = null;
  try {
    slug = window.sessionStorage.getItem(WISHLIST_PENDING_KEY);
    if (slug) window.sessionStorage.removeItem(WISHLIST_PENDING_KEY);
  } catch {
    return;
  }
  if (slug && !snapshot(account).includes(slug)) toggleWishlist(account, slug);
}

function onStorage(e: StorageEvent) {
  if (!e.key?.startsWith(WISHLIST_KEY)) return;
  cache.clear();
  for (const l of listeners) l();
}

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener("storage", onStorage);
      cache.clear();
    }
  };
}

const getServerSnapshot = (): readonly string[] => EMPTY;
const noopSubscribe = () => () => undefined;

export function useWishlist() {
  const { account } = useCartViewer();
  const stored = useSyncExternalStore(subscribe, () => snapshot(account), getServerSnapshot);
  /** false while the page is being hydrated (the stored list is not readable yet) */
  const ready = useSyncExternalStore(noopSubscribe, () => true, () => false);
  useEffect(() => {
    if (account) addPendingWish(account);
  }, [account]);
  return useMemo(
    () => ({
      ready,
      signedIn: account !== undefined,
      slugs: stored,
      count: stored.length,
      has: (slug: string) => stored.includes(slug),
      toggle: (slug: string): ToggleResult | "sign_in" => (account ? toggleWishlist(account, slug) : "sign_in"),
      remove: (slug: string) => { if (account && snapshot(account).includes(slug)) toggleWishlist(account, slug); },
    }),
    [stored, ready, account],
  );
}
