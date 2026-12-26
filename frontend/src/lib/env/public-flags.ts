// The NEXT_PUBLIC release flags read only `process.env`, with no schema. They live apart from `index.ts` because that file builds zod
// schemas at import time: a Client Component importing a flag from it shipped zod (about 56 KB) to every visitor of the Landing.

/**
 * Release flag of the public Marketplace (ADR-0028). Unlike `readPublicEnv` it reads only this one
 * NEXT_PUBLIC_ value and never throws, so Client Components can use it. Only the exact value "true"
 * turns the Marketplace on; anything else keeps it closed.
 */
export function isMarketplacePreviewEnabled(): boolean {
  return process.env.NEXT_PUBLIC_MARKETPLACE_PREVIEW === "true";
}

/**
 * Ordering flag of the public Marketplace. The first launch is browse-only: buyers see products, delivery details and
 * showrooms, but no add-to-cart / cart entry point. Only the exact value "true" shows them (the ordering PR turns it on).
 * Like `isMarketplacePreviewEnabled` it reads only this NEXT_PUBLIC_ value and never throws.
 */
export function isMarketplaceOrderingEnabled(): boolean {
  return process.env.NEXT_PUBLIC_MARKETPLACE_ORDERING === "true";
}

/**
 * Sample campaign content of the Marketplace (offers, countdown, sample cards and category pages), for design review only.
 * It needs the exact value "true" AND either a development build or the isolated preview (`NEXT_PUBLIC_APP_ENV` "staging"),
 * so Production never shows invented offers, even if the flag is set there by mistake.
 */
export function isMarketplaceDemoEnabled(): boolean {
  if (process.env.NEXT_PUBLIC_MARKETPLACE_DEMO !== "true") return false;
  return process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_APP_ENV === "staging";
}
