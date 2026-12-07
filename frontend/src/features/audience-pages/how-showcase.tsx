"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { BrandIcon } from "../landing/brand/landing-brand-icons";
import styles from "./audience-page.module.css";
import { Reveal } from "./reveal";

type Step = { title: string; body: string };

/**
 * "How the platform works": three steps on a curved timeline, each paired with a showcase card. The cards slide as the
 * active step changes (click a step, use the arrow, or let it advance by itself; autoplay stops on hover, focus and for
 * visitors who prefer reduced motion).
 */
export function HowShowcase({ steps, images, thumbs, cta, ctaHref }: { steps: Step[]; images: string[]; thumbs: string[]; cta: string; ctaHref: string }) {
  const count = steps.length;
  // `pos` only ever grows or shrinks by whole slides; the visible step is pos modulo count. After the last card the first one
  // slides in from the same side instead of the whole row rewinding.
  const [pos, setPos] = useState(Math.min(1, count - 1));
  const [paused, setPaused] = useState(false);
  const mod = (n: number) => ((n % count) + count) % count;
  const active = mod(pos);

  useEffect(() => {
    if (paused || count < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setPos((p) => p + 1), 5000);
    return () => window.clearInterval(id);
  }, [paused, count]);

  const goTo = (i: number) => setPos((p) => {
    const delta = mod(i - p);
    return p + (delta > count / 2 ? delta - count : delta);
  });
  const next = () => setPos((p) => p + 1);
  // The cards on screen: the previous one just out of view, the active one, and the next two.
  const visible = [pos - 1, pos, pos + 1, pos + 2];

  return (
    <Reveal className={styles.how} id="how" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <div className={styles.howCopy}>
        <h2>كيف تعمل المنصة؟</h2>
        <div className={styles.timeline}>
          <svg className={styles.curve} viewBox="0 0 36 100" preserveAspectRatio="none" aria-hidden="true">
            <path d="M4 16.67 Q60 50 4 83.33" fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          </svg>
          <ol>
            {steps.map((s, i) => (
              <li key={s.title} className={`${i === active ? styles.stepOn : ""} ${i === 1 ? styles.stepMid : ""}`}>
                <button type="button" onClick={() => goTo(i)} aria-current={i === active ? "step" : undefined}>
                  <span className={styles.dot} aria-hidden="true" />
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className={styles.carousel}>
        <div className={styles.track}>
          {visible.map((j) => {
            const m = mod(j);
            const s = steps[m];
            if (!s) return null;
            const on = j === pos;
            return (
              <article key={j} className={`${styles.slide} ${on ? styles.slideOn : ""}`} style={{ ["--o" as string]: j - pos }} aria-hidden={on ? undefined : true}>
                <div className={styles.slideImg}><Image src={`/landing-brand/${images[m % images.length]}.jpg`} alt="" fill sizes="(max-width: 800px) 80vw, 340px" /></div>
                <strong>{s.title}</strong>
                <span>{s.body}</span>
                <div className={styles.thumbs}>
                  {thumbs.map((t) => <span key={t}><Image src={`/landing-brand/${t}.jpg`} alt="" fill sizes="90px" /></span>)}
                </div>
                <a className={styles.btnAccent} href={ctaHref} tabIndex={on ? undefined : -1}>{cta}</a>
              </article>
            );
          })}
        </div>
        <button type="button" className={styles.arrow} onClick={next} aria-label="الخطوة التالية"><BrandIcon name="chevron" size={20} strokeWidth={2.4} /></button>
      </div>
    </Reveal>
  );
}
