/** What the library and the image fields know about an uploaded picture (no server-only code, safe in the browser). */
export type SiteMediaItem = { id: string; src: string; contentType: string; sizeBytes: number; label: string | null; createdAt: string; inUse: boolean };

export const SITE_MEDIA_MAX_BYTES = 5 * 1024 * 1024;
export const SITE_MEDIA_TYPES = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" } as const;
/** `accept` of the file picker; the server proves the real type from the bytes. */
export const SITE_MEDIA_ACCEPT = "image/png,image/jpeg,image/webp";
