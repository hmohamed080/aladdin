import { StarIcon } from "@/components/ui/icons";
import type { Locale } from "../marketplace-types";
import { fmtNum } from "./live-copy";
import styles from "./rating.module.css";

/** 20600 -> "20.6K" / "٢٠٫٦ ألف": the count on a card stays short. */
export function compactCount(n: number, locale: Locale): string {
  if (n < 1000) return fmtNum(n, locale);
  const k = n / 1000;
  const text = fmtNum(Number(k >= 100 ? Math.round(k) : Math.round(k * 10) / 10), locale);
  return locale === "ar" ? `${text} ألف` : `${text}K`;
}

/** Five stars filled to `value` (0-5, fractions allowed). Decorative: the number next to it carries the meaning. */
export function Stars({ value, size = 18 }: { value: number; size?: number }) {
  const row = (
    <span className={styles.row} aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <StarIcon key={i} size={size} />
      ))}
    </span>
  );
  const pct = Math.max(0, Math.min(5, value)) * 20;
  return (
    <span className={styles.stars} aria-hidden="true">
      {row}
      <span className={styles.fill} style={{ width: `${pct}%` }}>
        {row}
      </span>
    </span>
  );
}

/** ★ 4.7 (20.6K): the rating on a product card. Nothing is shown until somebody has rated the product. */
export function RatingChip({ average, count, locale, label }: { average: number | null | undefined; count: number | undefined; locale: Locale; label: string }) {
  if (!count || average === null || average === undefined) return null;
  return (
    <span className={styles.chip} role="img" aria-label={label}>
      <StarIcon size={14} aria-hidden="true" />
      <span aria-hidden="true">{fmtNum(average, locale)}</span>
      <small aria-hidden="true">({compactCount(count, locale)})</small>
    </span>
  );
}
