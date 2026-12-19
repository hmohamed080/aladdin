"use client";

import { useId, useState } from "react";
import type { Locale } from "@/lib/i18n/locales";
import { text, type Feature, type Plan, type PlansDocument } from "@/lib/plans/schema";
import { plansCopy } from "./copy";
import { PlanIcon } from "./plan-icon";
import styles from "./plans-page.module.css";

function Cell({ feature, plan, locale }: { feature: Feature; plan: Plan; locale: Locale }) {
  const c = plansCopy(locale);
  const value = feature.values[plan.key];
  if (!value?.included) return <span role="img" aria-label={c.no} className={styles.no}>—</span>;
  if (feature.type === "limit") return <span>{value.limit === null ? c.unlimited : c.upTo(value.limit)}</span>;
  return <span role="img" aria-label={c.yes} className={styles.yes}>✓</span>;
}

/** The comparison table with its feature search. */
export function PlanTable({ title, plans, groups, locale }: { title: string; plans: Plan[]; groups: PlansDocument["groups"]; locale: Locale }) {
  const c = plansCopy(locale);
  const [query, setQuery] = useState("");
  const heading = useId();
  const needle = query.trim().toLocaleLowerCase();
  // both languages are searched, whichever one is on screen
  const shown = groups
    .map((group) => ({ ...group, features: group.features.filter((f) => `${f.title.ar} ${f.title.en}`.toLocaleLowerCase().includes(needle)) }))
    .filter((group) => group.features.length > 0);
  // nothing to compare: no heading and no search, rather than a "not found" for a search nobody made
  if (!groups.some((group) => group.features.length > 0)) return null;

  return (
    <section className={styles.tableSection} aria-labelledby={heading}>
      <div className={styles.tableHead}>
        <h2 id={heading}>{title}</h2>
        <input type="search" className={styles.search} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={c.search} aria-label={c.search} />
      </div>
      {shown.length === 0 ? (
        <p className={styles.empty}>{c.noMatch}</p>
      ) : (
        <div className={styles.scroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">{c.feature}</th>
                {plans.map((plan) => <th key={plan.key} scope="col">{plan.name}</th>)}
              </tr>
            </thead>
            {shown.map((group) => (
              <tbody key={group.key}>
                <tr className={styles.groupRow}>
                  <th scope="rowgroup" colSpan={plans.length + 1}>
                    <span><PlanIcon name={group.icon} size={20} />{text(group.title, locale)}</span>
                  </th>
                </tr>
                {group.features.map((feature) => (
                  <tr key={feature.key}>
                    <th scope="row">{text(feature.title, locale)}</th>
                    {plans.map((plan) => <td key={plan.key}><Cell feature={feature} plan={plan} locale={locale} /></td>)}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      )}
    </section>
  );
}
