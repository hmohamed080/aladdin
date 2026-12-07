import Image from "next/image";
import Link from "next/link";
import { bukra, hurme } from "@/features/landing/brand/landing-brand-fonts";
import landing from "@/features/landing/brand/landing-brand.module.css";
import styles from "@/features/audience-pages/audience-page.module.css";

/** Shown at once while an audience page renders on the server, so moving between the pages never looks stuck. */
export default function AudienceLoading() {
  return (
    <div lang="ar" dir="rtl" className={`${landing.page} ${styles.page} ${hurme.variable} ${bukra.variable}`} aria-busy="true">
      <header className={styles.bar}>
        <Link href="/" className={styles.brand}><Image src="/landing-brand/mark-cream.png" alt="" width={26} height={40} /><span>علاء الدين</span></Link>
      </header>
      <main>
        <div className={`${styles.hero} ${styles.skeleton}`} />
        <div className={`${styles.strip} ${styles.skeleton}`} />
      </main>
    </div>
  );
}
