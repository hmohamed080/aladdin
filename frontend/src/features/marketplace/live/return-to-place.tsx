"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useCartViewer } from "./viewer-context";

/**
 * A guest who is asked to sign in (or register) comes back to the page they were on, at the place they were reading:
 * the dialog remembers it in this tab, and it is restored once, when the same page is shown to a signed-in caller.
 */
export const RETURN_PLACE_KEY = "aladdin.marketplace.return.v1";
const MAX_AGE_MS = 30 * 60 * 1000;

const here = () => `${window.location.pathname}${window.location.search}`;

/** Remembers where the visitor is, and returns that address for the sign-in redirect. */
export function rememberPlace(): string {
  const url = window.location.pathname.startsWith("/market") ? here() : "/market";
  try {
    window.sessionStorage.setItem(RETURN_PLACE_KEY, JSON.stringify({ url, y: window.scrollY, at: Date.now() }));
  } catch {
    /* blocked storage: they still come back to the page, at its top */
  }
  return url;
}

type Saved = { url?: string; y?: number; at?: number; signUp?: boolean };

function read(): Saved | null {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(RETURN_PLACE_KEY) ?? "null") as Saved | null;
    return saved && typeof saved.url === "string" && saved.url.startsWith("/market") && Date.now() - (saved.at ?? 0) <= MAX_AGE_MS ? saved : null;
  } catch {
    return null;
  }
}

function write(saved: Saved | null) {
  try {
    if (saved) window.sessionStorage.setItem(RETURN_PLACE_KEY, JSON.stringify(saved));
    else window.sessionStorage.removeItem(RETURN_PLACE_KEY);
  } catch {
    /* blocked storage */
  }
}

/** The visitor closed the dialog: there is nothing to come back to. */
export function forgetPlace() {
  write(null);
}

/** They chose "create account": registration may take more steps before they are done. */
export function markSignUp(signUp: boolean) {
  const saved = read();
  if (saved) write({ ...saved, signUp });
}

/** Where a signed-in person ends up once registration (and a first business, where one is required) is finished. */
const REGISTRATION_END = /^\/(home|b2b|showroom\/home|business\/applications)$/;

/**
 * Mounted once for the whole site. A registration that had extra steps ends on a workspace page, not in the market: take
 * the person back to where they asked to register, once.
 */
export function ResumeAfterSignUp() {
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (!REGISTRATION_END.test(pathname ?? "")) return;
    const saved = read();
    if (!saved?.signUp) return;
    write({ ...saved, signUp: false });
    router.replace(saved.url!);
  }, [pathname, router]);
  return null;
}

export function ReturnToPlace() {
  const { account } = useCartViewer();
  useEffect(() => {
    if (!account) return;
    const saved = read();
    if (!saved || saved.url !== here() || typeof saved.y !== "number") return;
    write(null);
    const y = saved.y;
    // the page is still filling in: keep trying for a moment until it is tall enough to reach the place
    let tries = 0;
    const restore = () => {
      window.scrollTo({ top: y, behavior: "instant" });
      if (Math.abs(window.scrollY - y) > 2 && (tries += 1) < 20) timer = window.setTimeout(restore, 100);
    };
    let timer = window.setTimeout(restore, 100);
    return () => window.clearTimeout(timer);
  }, [account]);
  return null;
}
