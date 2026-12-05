"use client";

import { useSyncExternalStore } from "react";

const subscribe = (notify: () => void) => {
  const id = setInterval(notify, 1000);
  return () => clearInterval(id);
};
const snapshot = () => Math.floor(Date.now() / 1000) * 1000;

/** The current time, ticking once a second; `null` on the server and during hydration so markup never mismatches. */
export function useNow(): Date | null {
  const t = useSyncExternalStore(subscribe, snapshot, () => null);
  return t === null ? null : new Date(t);
}
