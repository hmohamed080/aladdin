import { NextResponse } from "next/server";
import { clientRateLimit } from "@/server/auth/client-rate-limit";
import { loadPublicMarketplacePdf } from "@/server/media/marketplace-pdf-bytes";

export const dynamic = "force-dynamic";

/**
 * `/market/pdf/<product slug>` — the only browser-facing contract for the optional PDF of a Marketplace product
 * (same byte-proxy shape as `/market/media/<imageId>`). Every request re-runs the publication test in the database
 * (`marketplace_public_pdf_ref`): unpublishing the product, suspending the seller, deleting the PDF from the gallery
 * or removing it from the product makes the very next request 404, so nothing is cached. The browser receives
 * bytes only: no bucket, key, signed URL or credential. The type was verified from the stored bytes at upload and
 * `nosniff` is set, so the browser's PDF viewer can open it inline.
 */
const SLUG = /^[a-z0-9-]{1,120}$/;

const NO_STORE = {
  "cache-control": "no-store, no-cache, must-revalidate, private",
  pragma: "no-cache",
  expires: "0",
} as const;

function notFound() {
  return new NextResponse(null, { status: 404, headers: NO_STORE });
}

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!SLUG.test(slug)) return notFound();
  const limited = await clientRateLimit("market-media", request.headers);
  if (limited.outcome === "limited") {
    return new NextResponse(null, { status: 429, headers: { ...NO_STORE, "retry-after": String(limited.retryAfterSeconds ?? 60) } });
  }
  let pdf;
  try {
    pdf = await loadPublicMarketplacePdf(slug);
  } catch {
    return notFound(); // missing service configuration or a storage failure: same answer as "not published"
  }
  if (!pdf) return notFound();
  return new NextResponse(pdf.bytes, {
    status: 200,
    headers: {
      "content-type": "application/pdf",
      ...NO_STORE,
      "cdn-cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "content-disposition": "inline",
      "referrer-policy": "no-referrer",
    },
  });
}
