import { brandContent } from "./landing-brand-content";
import { FOOTER_LINKS } from "./landing-brand-links";
import styles from "./landing-brand.module.css";

/** Bottom bar of the footer: the rights line on one side, the legal pages on the other (stacked and centred on phones). */
export function LandingBrandLegalBar({ stacked = false }: { stacked?: boolean }) {
  const { rights, legalLinks } = brandContent.footer;
  return (
    <div className={stacked ? `${styles.legalBar} ${styles.legalBarStacked}` : styles.legalBar}>
      <span>{rights}</span>
      <div className={styles.legalLinks}>
        {legalLinks.map((label) => <a key={label} href={FOOTER_LINKS[label]}>{label}</a>)}
      </div>
    </div>
  );
}
