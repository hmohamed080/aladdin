"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import { CookieSettingsButton } from "@/features/analytics-consent/cookie-settings-button";
import { SUPPORT_PHONE, SUPPORT_PHONE_E164 } from "@/features/contact/details";
import { useI18n } from "@/lib/i18n/context";
import type { Locale } from "@/lib/i18n/locales";
import { LEGAL_UPDATED_AT, legalDocument, type LegalBlock, type LegalDocumentKey } from "./content";
import { LEGAL_PATHS, legalCopy } from "./copy";
import { LegalIndex } from "./legal-index";
import { LegalText } from "./legal-text";
import { localNumber } from "./return-rules";
import { ReturnTape } from "./return-tape";
import styles from "./legal-document.module.css";

/** The headings carry their number ("3. How to request a return"); the page colours it, and the index leaves it out. */
function splitHeading(heading: string): [string, string] {
  const match = /^([\d٠-٩]+[.)])\s*(.+)$/.exec(heading);
  return match ? [match[1]!, match[2]!] : ["", heading];
}

/** A list whose connecting lines draw themselves the first time it scrolls into view. Without scripts it is simply drawn. */
function DrawnList({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined" || el.getBoundingClientRect().top < window.innerHeight * 0.78) return;
    el.dataset.wait = "";
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      delete el.dataset.wait;
      observer.disconnect();
    }, { rootMargin: "0px 0px -22% 0px" });
    observer.observe(el);
    return () => { observer.disconnect(); delete el.dataset.wait; };
  }, []);
  return <ol ref={ref} className={className}>{children}</ol>;
}

const step = (i: number) => ({ "--i": i }) as CSSProperties;

function Block({ block, locale }: { block: LegalBlock; locale: Locale }) {
  switch (block.kind) {
    case "p": return <p><LegalText text={block.text} /></p>;
    case "key": return <p className={styles.key}><LegalText text={block.text} /></p>;
    case "h3": return <h3>{block.text}</h3>;
    case "list": return <ul className={styles.dots}>{block.items.map((item) => <li key={item}><LegalText text={item} /></li>)}</ul>;
    case "steps":
    case "path": return (
      <DrawnList className={styles.path}>
        {block.items.map((item, i) => {
          const [title, text] = typeof item === "string" ? [null, item] : item;
          return <li key={text} style={step(i)}><span className={styles.number} aria-hidden="true">{localNumber(i + 1, locale)}</span>{title ? <strong>{title}</strong> : null}<p data-plain={title === null}><LegalText text={text} /></p></li>;
        })}
      </DrawnList>
    );
    case "stages": return <DrawnList className={styles.stages}>{block.items.map(([title, text], i) => <li key={title} style={step(i)}><strong>{title}</strong><span>{text}</span></li>)}</DrawnList>;
    case "table": return (
      <table className={styles.table}>
        <thead><tr>{block.head.map((cell) => <th key={cell} scope="col">{cell}</th>)}</tr></thead>
        <tbody>{block.rows.map(([name, value]) => <tr key={name}><td>{name}</td><td>{value}</td></tr>)}</tbody>
      </table>
    );
  }
}

/**
 * A published legal document (Terms of Service, Privacy Policy, Data Deletion Instructions, Refund Policy) in the visitor's
 * locale, inside the landing's header and footer (app/legal/layout.tsx). Public: no session needed (docs/frontend/legal-pages.md).
 */
export function LegalDocumentView({ documentKey }: { documentKey: LegalDocumentKey }) {
  const { locale } = useI18n();
  const doc = legalDocument(documentKey, locale);
  const c = legalCopy(locale);
  const sections = useMemo(() => doc.sections.map((s) => ({ id: s.id, title: splitHeading(s.heading)[1] })), [doc]);
  const others = (Object.keys(LEGAL_PATHS) as LegalDocumentKey[]).filter((key) => key !== documentKey);
  const updated = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "ar-EG", { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${LEGAL_UPDATED_AT[documentKey]}T00:00:00Z`));
  return (
    <main className={styles.root}>
      <div className={styles.heroWrap}>
        <div className={styles.hero}>
          <h1>{doc.title}</h1>
          <p className={styles.date}>{doc.updatedLabel}: <time dateTime={LEGAL_UPDATED_AT[documentKey]}>{updated}</time></p>
          {doc.intro ? <p className={styles.lead}><LegalText text={doc.intro} /></p> : null}
          {documentKey === "refund" ? <ReturnTape locale={locale} /> : null}
        </div>
      </div>

      <div className={styles.doc}>
        <LegalIndex label={doc.contentsLabel} sections={sections} locale={locale} />
        <div>
          {doc.sections.map((section) => {
            const [number, title] = splitHeading(section.heading);
            return (
              <section key={section.id} id={section.id} aria-labelledby={`${section.id}-heading`} className={styles.section}>
                <h2 id={`${section.id}-heading`}>{number ? <><span>{number}</span> </> : null}{title}</h2>
                {section.blocks.map((block, i) => <Block key={i} block={block} locale={locale} />)}
                {documentKey === "privacy" && section.id === "cookies" ? <div className={styles.cookies}><CookieSettingsButton /></div> : null}
              </section>
            );
          })}
          <nav className={styles.others} aria-label={c.others}>
            {others.map((key) => <Link key={key} href={LEGAL_PATHS[key]}>{legalDocument(key, locale).title}</Link>)}
          </nav>
        </div>
      </div>

      <div className={styles.help}>
        <div><h2>{c.helpTitle}</h2><p>{c.helpHours}</p></div>
        <div className={styles.buttons}>
          <Link href="/contact" data-main>{c.contact}</Link>
          <a href={`tel:${SUPPORT_PHONE_E164}`}><bdi dir="ltr">{SUPPORT_PHONE}</bdi></a>
        </div>
      </div>
    </main>
  );
}
