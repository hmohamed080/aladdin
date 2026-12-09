import "server-only";

import { headers } from "next/headers";
import { isViewAsHost } from "@/lib/env/view-as";
import { VIEWABLE_PREFIXES } from "@/lib/admin/view-as/impersonation";
import { ImpersonationBanner } from "./impersonation-banner";

// Every in-app link except the viewable pages looks and behaves disabled, so nothing is clickable only to be redirected.
// Plain CSS in the server HTML: it works before (and without) hydration.
const NOT_VIEWABLE = VIEWABLE_PREFIXES.map((p) => `:not([href^="${p}"])`).join("");
const DISABLED_LINKS_CSS = `a[href^="/"]${NOT_VIEWABLE}{pointer-events:none;opacity:.4;cursor:not-allowed}`;

/**
 * Mounts the view's lifetime guard on the view address only. No database call here: the middleware has already refused any
 * request on that address whose session is not a live audited view, so a page that renders is one.
 */
export async function ImpersonationBannerGate() {
  if (!isViewAsHost((await headers()).get("host"))) return null;
  return (
    <>
      <style>{DISABLED_LINKS_CSS}</style>
      <ImpersonationBanner />
    </>
  );
}
