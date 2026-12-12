import { NextResponse } from "next/server";
import { clientRateLimit } from "@/server/auth/client-rate-limit";
import { loadPublicSellerLogo } from "@/server/media/seller-logo";

export const dynamic = "force-dynamic";

/**
 * `/market/sellers/<slug>/logo` — a public seller's business logo as bytes. The database decides on every request
 * (`marketplace_public_seller_logo_ref`: Marketplace open, enabled public seller, current ready image); anything
 * else is the same 404. The browser may keep it for a few minutes only, so a removed or withdrawn logo disappears
 * quickly; no bucket, key or signed URL ever leaves the server.
 */
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);
const NO_STORE = { "cache-control": "no-store, no-cache, must-revalidate, private", pragma: "no-cache", expires: "0" } as const;

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (slug.length > 120 || !SLUG.test(slug)) return new NextResponse(null, { status: 404, headers: NO_STORE });
  const limited = await clientRateLimit("market-media", request.headers);
  if (limited.outcome === "limited") {
    return new NextResponse(null, { status: 429, headers: { ...NO_STORE, "retry-after": String(limited.retryAfterSeconds ?? 60) } });
  }
  const logo = await loadPublicSellerLogo(slug);
  if (!logo || !ALLOWED.has(logo.mimeType)) return new NextResponse(null, { status: 404, headers: NO_STORE });
  return new NextResponse(logo.bytes, {
    status: 200,
    headers: {
      "content-type": logo.mimeType,
      "cache-control": "private, max-age=300",
      "cdn-cache-control": "no-store",
      "content-security-policy": "sandbox",
      "x-content-type-options": "nosniff",
      "content-disposition": "inline",
      "referrer-policy": "no-referrer",
    },
  });
}
