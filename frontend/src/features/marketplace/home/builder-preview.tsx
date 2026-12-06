"use client";

/**
 * The live preview of the page builder: `/market?builder=1` inside the Admin frame. The builder posts the unsaved page,
 * this side redraws it and reports which block was clicked. Messages are accepted only from the same-origin parent window,
 * and the page goes through the same validation as a published one. The route turns this on only for an admin who may
 * read the draft.
 */
import { useEffect, useRef, useSyncExternalStore, type ComponentProps } from "react";
import { toMarketplaceHome } from "@/lib/site-content/marketplace-home";
import { BUILDER_PAGE, BUILDER_READY, BUILDER_SELECT } from "./builder-messages";
import { MarketHeader } from "./market-header";
import { MarketplaceHome, type MarketplaceHomeProps } from "./marketplace-home";
import type { MarketplaceHomeContent } from "./marketplace-sections";

type Preview = { content: MarketplaceHomeContent | null; selected: string | null };
const EMPTY: Preview = { content: null, selected: null };
let current = EMPTY;
const listeners = new Set<() => void>();

function onMessage(event: MessageEvent) {
  if (event.origin !== window.location.origin || event.source !== window.parent || event.data?.type !== BUILDER_PAGE) return;
  // an unfinished field keeps the last valid drawing
  current = { content: toMarketplaceHome(event.data.page, { builder: true }) ?? current.content, selected: typeof event.data.selected === "string" ? event.data.selected : null };
  listeners.forEach((notify) => notify());
}

function onClick(event: Event) {
  // nothing in the preview navigates or submits
  event.preventDefault();
  event.stopPropagation();
  const id = (event.target as Element | null)?.closest?.("[data-block]")?.getAttribute("data-block");
  if (id) window.parent.postMessage({ type: BUILDER_SELECT, id }, window.location.origin);
}

function subscribe(notify: () => void) {
  if (listeners.size === 0) {
    window.addEventListener("message", onMessage);
    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onClick, true);
    window.parent.postMessage({ type: BUILDER_READY }, window.location.origin);
  }
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
    if (listeners.size > 0) return;
    window.removeEventListener("message", onMessage);
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("submit", onClick, true);
  };
}

const usePreview = () => useSyncExternalStore(subscribe, () => current, () => EMPTY);

export function BuilderHome(props: MarketplaceHomeProps) {
  const preview = usePreview();
  const picked = useRef<string | null>(null);
  useEffect(() => {
    if (preview.selected === picked.current) return;
    picked.current = preview.selected;
    if (preview.selected) document.querySelector(`[data-block="${CSS.escape(preview.selected)}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [preview.selected]);
  return <MarketplaceHome {...props} content={preview.content ?? props.content} selected={preview.selected} />;
}

export function BuilderHeader(props: ComponentProps<typeof MarketHeader>) {
  const preview = usePreview();
  const content = preview.content;
  return <MarketHeader {...props} dealsBar={content ? content.dealsBar : props.dealsBar} dealsBarStyle={content ? content.dealsBarStyle : props.dealsBarStyle} dealsBarId={content?.dealsBarId} selected={preview.selected} />;
}
