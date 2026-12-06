/**
 * The folders of `public/` that `next/image` may serve (next.config.ts) and so the only places a content image may point
 * at: a remote URL or another path would be accepted by a form and then fail to render.
 */
export const IMAGE_DIRECTORIES = ["assets", "brand", "demo", "images", "installer-auth", "landing-brand", "preview", "_next/static/media"] as const;

export const isRenderableImage = (src: string) => !/\.\.|[?#\\]/.test(src) &&IMAGE_DIRECTORIES.some((directory) => src.startsWith(`/${directory}/`));
