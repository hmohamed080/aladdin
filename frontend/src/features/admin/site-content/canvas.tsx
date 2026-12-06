"use client";

import { useEffect, useRef, useState } from "react";
import type { Device } from "@/features/marketplace/home/block-style";
import { BUILDER_PAGE, BUILDER_READY, BUILDER_SELECT } from "@/features/marketplace/home/builder-messages";
import type { PageContent } from "@/lib/site-content/schema";

const WIDTH: Record<Device, number> = { desktop: 1280, tablet: 834, mobile: 390 };
const HEIGHT = 760;

/** The live preview: the real Marketplace home in a frame of the device's width, scaled to fit, redrawn on every edit. */
export function Canvas({ title, page, selected, device, onSelect }: { title: string; page: PageContent; selected: string | null; device: Device; onSelect: (id: string) => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(0);
  const [room, setRoom] = useState(0);

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === BUILDER_READY) setReady((n) => n + 1);
      if (event.data?.type === BUILDER_SELECT && typeof event.data.id === "string") onSelect(event.data.id);
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [onSelect]);

  useEffect(() => {
    if (ready) frame.current?.contentWindow?.postMessage({ type: BUILDER_PAGE, page, selected }, window.location.origin);
  }, [ready, page, selected]);

  useEffect(() => {
    const element = box.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => setRoom(entry!.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const width = WIDTH[device];
  const scale = room ? Math.min(1, room / width) : 1;
  return (
    <div ref={box} dir="ltr" className="min-w-0 overflow-hidden" style={{ height: HEIGHT }}>
      <div className="mx-auto" style={{ width: width * scale, height: HEIGHT }}>
        <iframe ref={frame} title={title} src="/market?builder=1" className="rounded-sm border border-strong bg-surface" style={{ width, height: HEIGHT / scale, transform: `scale(${scale})`, transformOrigin: "top left" }} />
      </div>
    </div>
  );
}
