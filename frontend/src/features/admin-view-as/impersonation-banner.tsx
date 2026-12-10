"use client";

import { useEffect } from "react";
import { VIEW_AS_END_PATH, isViewablePath } from "@/lib/admin/view-as/impersonation";

/**
 * The view's lifetime, with nothing drawn on the page (ADR-0039): the account looks exactly as its owner sees it.
 *
 * Access closes when the person leaves: going back, opening another site or address, or closing the tab sends a beacon that
 * ends the audited view and its Auth session. Moving between the viewable pages of the same address, or reloading, keeps it.
 * The beacon is best effort (a crash sends nothing), so the database still ends every view after its short window.
 */
export function ImpersonationBanner() {
  useEffect(() => {
    let staying = false;

    // Where is the page going? The Navigation API says so for back, forward, links and address changes.
    const nav = (window as unknown as { navigation?: EventTarget }).navigation;
    const onNavigate = (event: Event) => {
      try {
        staying = new URL((event as unknown as { destination: { url: string } }).destination.url).origin === location.origin;
      } catch {
        staying = false;
      }
    };
    // A same-document navigation (a client-side link) finishes without unloading: the page is not "leaving" any more. A real
    // document navigation never fires these, it unloads (pagehide) while `staying` is still set.
    const onNavigateDone = () => {
      staying = false;
    };
    nav?.addEventListener("navigate", onNavigate);
    nav?.addEventListener("navigatesuccess", onNavigateDone);
    nav?.addEventListener("navigateerror", onNavigateDone);
    // Browsers without the Navigation API: a click on a link of this address counts as staying.
    // Keyboard activation of a link that is not viewable does nothing (the mouse is already blocked by CSS).
    const onBlockedLink = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (link && link.origin === location.origin && !isViewablePath(link.pathname)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    document.addEventListener("click", onBlockedLink, true);
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (link && link.origin === location.origin) {
        staying = true;
        // Without the Navigation API: a client-side navigation leaves no signal, so the flag lapses unless the page unloads first.
        window.setTimeout(() => {
          staying = false;
        }, 1500);
      }
    };
    if (!nav) document.addEventListener("click", onClick, true);

    const onPageHide = () => {
      if (!staying) navigator.sendBeacon(VIEW_AS_END_PATH, new Blob(["end"], { type: "text/plain" }));
    };
    // A page restored from the back/forward cache after the view ended must not show the person's data again.
    const onPageShow = (event: PageTransitionEvent) => {
      staying = false;
      if (event.persisted) location.reload();
    };
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      nav?.removeEventListener("navigate", onNavigate);
      nav?.removeEventListener("navigatesuccess", onNavigateDone);
      nav?.removeEventListener("navigateerror", onNavigateDone);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("click", onBlockedLink, true);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  return <span hidden data-view-as-guard="" />;
}
