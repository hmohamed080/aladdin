import type { CSSProperties, ReactNode } from "react";
import type { BlockStyle } from "./block-style";
import styles from "./block-frame.module.css";

const SURFACE = { navy: "var(--landing-navy)", cream: "var(--landing-cream)", sand: "var(--landing-sand)", terra: "var(--landing-terra)", raised: "var(--landing-raised)" } as const;
const SHADOW = { none: "none", sm: "0 1px 2px color-mix(in srgb, var(--landing-navy) 8%, transparent)", md: "0 8px 24px color-mix(in srgb, var(--landing-navy) 12%, transparent)" } as const;

/** The data attributes and variables a block's design settings turn into. */
export function frameProps(style: BlockStyle = {}) {
  const px = (n: number | undefined) => (n === undefined ? undefined : `${n}px`);
  const vars: Record<string, string | undefined> = {
    "--b-bg": style.background && SURFACE[style.background],
    "--b-fg": style.color && SURFACE[style.color],
    "--b-radius": px(style.radius),
    "--b-shadow": style.shadow && SHADOW[style.shadow],
    "--b-py": px(style.paddingY),
    "--b-px": px(style.paddingX),
    "--b-before": px(style.spaceBefore),
    "--b-after": px(style.spaceAfter),
    "--b-title": px(style.titleSize),
    "--b-width": style.width === undefined ? undefined : `${style.width}%`,
  };
  const set = (v: unknown) => (v === undefined ? undefined : "");
  return {
    style: Object.fromEntries(Object.entries(vars).filter(([, v]) => v !== undefined)) as CSSProperties,
    "data-bg": set(style.background),
    "data-fg": set(style.color),
    "data-radius": set(style.radius),
    "data-shadow": set(style.shadow),
    "data-py": set(style.paddingY),
    "data-px": set(style.paddingX),
    "data-title": set(style.titleSize),
    "data-align": style.align,
    "data-hide": style.hideOn?.length ? style.hideOn.join(" ") : undefined,
  };
}

/**
 * Wraps one block. A visitor gets a wrapper only when the block has design settings; the builder preview always does, so
 * the block can be picked (`selected` is the picked block's id, undefined outside the builder).
 */
export function BlockFrame({ id, style, selected, empty, children }: { id: string; style?: BlockStyle; selected?: string | null; /** builder only: what to show when the block has nothing to draw */ empty?: string; children: ReactNode }) {
  const builder = selected !== undefined;
  if (!builder && (!children || !style || Object.keys(style).length === 0)) return <>{children}</>;
  const { style: vars, ...data } = frameProps(style);
  return (
    <div className={builder ? `${styles.frame} ${styles.pick}` : styles.frame} style={vars} {...data} data-block={id} data-selected={selected === id ? "" : undefined}>
      {children || <p className={styles.empty}>{empty ?? id}</p>}
    </div>
  );
}
