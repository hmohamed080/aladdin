import type { Locale } from "../marketplace-types";
import { fmtNum } from "./live-copy";
import type { PublicReviews } from "./public-contract";
import { Stars } from "./rating";
import { ratingCopy } from "./rating-copy";
import styles from "./rating.module.css";

const when = (iso: string, locale: Locale) =>
  new Intl.DateTimeFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-EG", { year: "numeric", month: "short", day: "numeric" }).format(new Date(iso));

/** The reviews of a product: the average with a 1-5 distribution, then the newest reviews (first name only, verified purchase). */
export function ReviewsSection({ id, className, reviews, locale }: { id: string; className?: string; reviews: PublicReviews | null; locale: Locale }) {
  const c = ratingCopy[locale];
  const heading = <h2>{c.reviews}</h2>;
  if (!reviews || reviews.count === 0 || reviews.average === null) {
    return (
      <section id={id} className={className} style={{ scrollMarginBlockStart: 96 }} aria-label={c.reviews}>
        {heading}
        <p className={styles.empty}>{c.empty}</p>
      </section>
    );
  }
  return (
    <section id={id} className={className} style={{ scrollMarginBlockStart: 96 }} aria-label={c.reviews}>
      {heading}
      <div className={styles.split}>
      <div className={styles.summary}>
        <div className={styles.big}>
          <strong>{fmtNum(reviews.average, locale)}</strong>
          <Stars value={reviews.average} size={22} />
          <span>{c.basedOn(fmtNum(reviews.count, locale))}</span>
        </div>
        <ul className={styles.bars}>
          {(["5", "4", "3", "2", "1"] as const).map((star) => (
            <li key={star}>
              <span>{fmtNum(Number(star), locale)}</span>
              <span className={styles.track}>
                <i style={{ width: `${(reviews.distribution[star] / reviews.count) * 100}%` }} />
              </span>
              <span>{fmtNum(reviews.distribution[star], locale)}</span>
            </li>
          ))}
        </ul>
      </div>
      <ul className={styles.list}>
        {reviews.items.map((r) => (
          <li key={r.id}>
            <span className={styles.meta}>
              <Stars value={r.rating} size={16} />
              <span className="sr-only">{c.starsLabel(fmtNum(r.rating, locale))}</span>
              <span>{r.buyer}</span>
              {r.verified ? <span className={styles.verified}>{c.verified}</span> : null}
              <time dateTime={r.created_at}>{when(r.created_at, locale)}</time>
            </span>
            {r.title ? <h3 className={styles.rTitle}>{r.title}</h3> : null}
            {r.body ? <p className={styles.rBody}>{r.body}</p> : null}
          </li>
        ))}
      </ul>
      </div>
    </section>
  );
}
