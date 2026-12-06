/**
 * The folders of `public/` that `next/image` may serve (next.config.ts) and so the only places a content image may point
 * at: a remote URL or another path would be accepted by a form and then fail to render.
 * `site-media` is not a folder: it is the delivery route of the pictures an Admin uploaded (`/site-media/<uuid>.<ext>`).
 */
export const IMAGE_DIRECTORIES = ["assets", "brand", "demo", "images", "installer-auth", "landing-brand", "preview", "site-media", "_next/static/media"] as const;

/** An uploaded picture: its random id and one of the three stored extensions, nothing else. */
export const SITE_MEDIA_PATH = /^\/site-media\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(png|jpg|webp)$/;

export const siteMediaPath = (id: string, extension: "png" | "jpg" | "webp") => `/site-media/${id}.${extension}`;

export const isRenderableImage = (src: string) =>
  !/\.\.|[?#\\]/.test(src) && IMAGE_DIRECTORIES.some((directory) => src.startsWith(`/${directory}/`))
  && (!src.startsWith("/site-media/") || SITE_MEDIA_PATH.test(src));
