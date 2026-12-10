"use client";

import { useEffect, useState } from "react";
import { StarIcon } from "@/components/ui/icons";
import { useI18n } from "@/lib/i18n/context";
import { submitReviewAction } from "@/server/actions/marketplace-reviews";
import { fmtNum } from "../live/live-copy";
import type { PendingReview } from "../live/public-contract";
import { ratingCopy } from "../live/rating-copy";
import styles from "../live/rating.module.css";

const skipKey = (orderId: string) => `mp-review-skip:${orderId}`;

type Draft = { rating: number; body: string; state: "idle" | "sending" | "done"; error: string | null };

/**
 * After an order is delivered: ask the buyer to rate each product they have not rated yet. Rating is optional: "Skip" hides the
 * prompt for this order on this device (nothing is stored on the server until a rating is sent), and a product that was rated
 * disappears from the list. The database decides who may rate; this only collects stars and an optional comment.
 */
export function ReviewPrompt({ orderId, items }: { orderId: string; items: PendingReview[] }) {
  const { locale } = useI18n();
  const c = ratingCopy[locale].prompt;
  const [skipped, setSkipped] = useState(true); // hidden until the stored choice is known, so a skipped prompt never flashes
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});

  useEffect(() => {
    let was = false;
    try {
      was = window.localStorage.getItem(skipKey(orderId)) === "1";
    } catch {
      /* private mode: the prompt just shows again next time */
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the device's stored choice once after mount
    setSkipped(was);
  }, [orderId]);

  if (skipped || items.length === 0) return null;
  const draftOf = (slug: string): Draft => drafts[slug] ?? { rating: 0, body: "", state: "idle", error: null };
  const patch = (slug: string, next: Partial<Draft>) => setDrafts((d) => ({ ...d, [slug]: { ...draftOf(slug), ...next } }));
  const skip = () => {
    try {
      window.localStorage.setItem(skipKey(orderId), "1");
    } catch {
      /* ignored */
    }
    setSkipped(true);
  };
  const send = async (item: PendingReview) => {
    const d = draftOf(item.slug);
    if (d.rating < 1) return patch(item.slug, { error: c.pickFirst });
    patch(item.slug, { state: "sending", error: null });
    const r = await submitReviewAction({ slug: item.slug, rating: d.rating, body: d.body });
    if (r.ok) return patch(item.slug, { state: "done", error: null });
    patch(item.slug, { state: "idle", error: r.code === "notAllowed" ? c.notAllowed : c.error });
  };

  return (
    <section className={styles.prompt} aria-label={c.title} data-testid="review-prompt">
      <div className={styles.promptHead}>
        <div>
          <h2>{c.title}</h2>
          <p>{c.body}</p>
        </div>
        <button type="button" className={styles.skip} onClick={skip}>
          {c.skip}
        </button>
      </div>
      {items.map((item) => {
        const d = draftOf(item.slug);
        const name = locale === "ar" ? item.name_ar : item.name_en;
        return (
          <div key={item.slug} className={styles.item}>
            <h3>{name}</h3>
            {d.state === "done" ? (
              <p className={styles.note} data-ok="true" role="status">
                {c.thanks}
              </p>
            ) : (
              <>
                <div className={styles.pick} role="radiogroup" aria-label={c.pick(name)}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" role="radio" aria-checked={d.rating === n} aria-label={c.star(fmtNum(n, locale))} data-on={n <= d.rating} onClick={() => patch(item.slug, { rating: n, error: null })}>
                      <StarIcon size={30} />
                    </button>
                  ))}
                </div>
                <label>
                  <span className="sr-only">{c.commentLabel}</span>
                  <textarea className={styles.field} maxLength={2000} placeholder={c.commentPlaceholder} value={d.body} onChange={(e) => patch(item.slug, { body: e.target.value })} />
                </label>
                <div className={styles.actions}>
                  <button type="button" className={styles.send} disabled={d.state === "sending"} onClick={() => send(item)}>
                    {d.state === "sending" ? c.sending : c.send}
                  </button>
                  {d.error ? (
                    <p className={styles.note} data-ok="false" role="alert">
                      {d.error}
                    </p>
                  ) : null}
                </div>
              </>
            )}
          </div>
        );
      })}
    </section>
  );
}
