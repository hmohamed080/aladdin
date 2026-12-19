import Image from "next/image";
import type { Locale } from "@/lib/i18n/locales";
import { brandCopy } from "./landing-brand-content";
import { SocialIcon } from "./landing-brand-icons";
import { LandingBrandLegalBar } from "./landing-brand-legal-bar";
import { FOOTER_LINKS, SOCIAL_LINKS, onHome } from "./landing-brand-links";
import styles from "./landing-brand.module.css";

/** The desktop footer. `homeHref` is "/" on every page but the landing, so section links lead back to it. */
export function LandingBrandFooter({ locale = "ar", homeHref = "" }: { locale?: Locale; homeHref?: string }) {
  const c = brandCopy(locale);
  return (
    <footer id="footer" className={styles.footer}>
      <div className={styles.footerGrid}>
        <div className={styles.footBrand}>
          <a href={onHome("#top", homeHref)} className={styles.footLogo}><Image className={styles.markLight} src="/landing-brand/mark-navy.png" alt="" width={34} height={52} /><Image className={styles.markDark} src="/landing-brand/mark-cream.png" alt="" width={34} height={52} /><span>{c.brand}</span></a>
          <small>{c.footer.tagline}</small>
        </div>
        <p>{c.footer.about}</p>
        {([[c.footer.quick, c.footer.quickLinks], [c.footer.platform, c.footer.platformLinks], [c.footer.support, c.footer.supportLinks]] as const).map(([title, links]) => (
          <div key={title} className={styles.footCol}><strong>{title}</strong>{links.map((l) => <a key={l} href={onHome(FOOTER_LINKS[l] ?? "#top", homeHref)}>{l}</a>)}</div>
        ))}
        <div className={styles.footCol}>
          <strong>{c.footer.follow}</strong>
          <div className={styles.social}>
            {(["facebook", "instagram", "tiktok"] as const).map((n) => <a key={n} href={SOCIAL_LINKS[n]} target="_blank" rel="noopener noreferrer" aria-label={n}><SocialIcon name={n} /></a>)}
          </div>
        </div>
      </div>
      <LandingBrandLegalBar locale={locale} />
    </footer>
  );
}
