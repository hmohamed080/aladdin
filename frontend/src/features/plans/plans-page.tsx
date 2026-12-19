import type { Locale } from "@/lib/i18n/locales";
import { text, type PlansDocument } from "@/lib/plans/schema";
import { plansCopy } from "./copy";
import { PlanIcon } from "./plan-icon";
import { PlanTable } from "./plan-table";
import styles from "./plans-page.module.css";

/**
 * The body of /plans: plan cards, comparison table, questions and the closing banner. The landing colours come from the
 * surface around it, so the Admin preview shows the same page. No state of its own, so it renders on both sides.
 */
export function PlansPage({ doc, locale, signedIn }: { doc: PlansDocument | null; locale: Locale; signedIn: boolean }) {
  const c = plansCopy(locale);
  if (!doc) {
    return (
      <main className={styles.main}>
        <div className={styles.intro}>
          <h1>{c.heading}</h1>
          <p>{c.soon}</p>
        </div>
      </main>
    );
  }
  const plans = doc.plans.filter((plan) => plan.status !== "hidden");
  const joinHref = signedIn ? "/home" : "/auth/sign-up";
  const { page } = doc;

  return (
    <main className={styles.main}>
      <div className={styles.intro}>
        <h1>{text(page.title, locale)}</h1>
        <p>{text(page.subtitle, locale)}</p>
      </div>

      <ul className={styles.cards} aria-label={c.plans}>
        {plans.map((plan) => (
          <li key={plan.key} className={styles.card} data-available={plan.status === "available"}>
            <span className={styles.cardIcon}><PlanIcon name={plan.icon} /></span>
            <h2>{plan.name}</h2>
            <ul className={styles.bullets}>
              {plan.bullets.map((bullet, i) => <li key={i}>{text(bullet, locale)}</li>)}
            </ul>
            {plan.status === "available" ? (
              <a className={styles.primary} href={joinHref}>{c.start}</a>
            ) : (
              <button type="button" className={styles.soon} disabled>{c.soon}</button>
            )}
          </li>
        ))}
      </ul>

      <PlanTable title={text(page.tableTitle, locale)} plans={plans} groups={doc.groups} locale={locale} />

      {page.faq.length > 0 ? (
        <section className={styles.faq}>
          <h2>{text(page.faqTitle, locale)}</h2>
          {page.faq.map((item, i) => (
            <details key={i}>
              <summary>{text(item.q, locale)}</summary>
              <p>{text(item.a, locale)}</p>
            </details>
          ))}
        </section>
      ) : null}

      <section className={styles.cta}>
        <h2>{text(page.cta.title, locale)}</h2>
        <p>{text(page.cta.body, locale)}</p>
        <div>
          <a className={styles.primary} href={joinHref}>{text(page.cta.primary, locale)}</a>
          <a className={styles.outline} href="/auth/support">{text(page.cta.secondary, locale)}</a>
        </div>
      </section>
    </main>
  );
}
