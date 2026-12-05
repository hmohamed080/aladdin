"use client";

import { useState } from "react";
import type { Locale } from "@/lib/i18n/locales";
import { brandCopy } from "./landing-brand-content";
import styles from "./landing-brand.module.css";

export function LandingBrandFaq({ locale = "ar" }: { locale?: Locale } = {}) {
  const [open, setOpen] = useState(-1);
  return (
    <div className={styles.faqList}>
      {brandCopy(locale).faq.items.map(([q, a], i) => (
        <div key={q} className={styles.faqItem}>
          <button type="button" id={`faq-q-${i}`} aria-expanded={open === i} aria-controls={`faq-a-${i}`} onClick={() => setOpen(open === i ? -1 : i)}>
            <span>{q}</span><span aria-hidden="true">{open === i ? "−" : "+"}</span>
          </button>
          {open === i ? <p id={`faq-a-${i}`} role="region" aria-labelledby={`faq-q-${i}`}>{a}</p> : null}
        </div>
      ))}
    </div>
  );
}
