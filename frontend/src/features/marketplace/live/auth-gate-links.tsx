"use client";

import { useState, type MouseEvent } from "react";
import type { Locale } from "../marketplace-types";
import { LazyAuthGate } from "./auth-gate-lazy";
import { markSignUp, rememberPlace } from "./return-to-place";
import { useCartViewer } from "./viewer-context";

/**
 * Makes the market's "Sign in" / "Create account" links open the dialog instead of leaving the page. They stay real
 * links: without JavaScript, or with a modified click (new tab), the auth page opens as before.
 */
export function useAuthGateLinks(locale: Locale) {
  const { signedIn } = useCartViewer();
  const [asking, setAsking] = useState<{ mode: "sign-in" | "sign-up"; returnTo: string } | null>(null);
  /** true when the click was taken over by the dialog */
  const open = (href: string, event: MouseEvent): boolean => {
    if (href !== "/auth/sign-in" && href !== "/auth/sign-up") return false;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
    event.preventDefault();
    const mode = href === "/auth/sign-up" ? "sign-up" : "sign-in";
    const returnTo = rememberPlace();
    markSignUp(mode === "sign-up");
    setAsking({ mode, returnTo });
    return true;
  };
  const gate = asking && !signedIn
    ? <LazyAuthGate locale={locale} returnTo={asking.returnTo} initialMode={asking.mode} reason="account" onClose={() => setAsking(null)} />
    : null;
  return { open, gate };
}
