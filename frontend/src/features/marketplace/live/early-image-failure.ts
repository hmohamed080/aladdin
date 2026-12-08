/** A server-rendered image that failed before React attached its handlers never fires `onError`: ask it again. */
export function catchEarlyFailure(img: HTMLImageElement | null, onBroken: () => void) {
  if (img?.complete && img.naturalWidth === 0) img.decode?.().catch(onBroken);
}
