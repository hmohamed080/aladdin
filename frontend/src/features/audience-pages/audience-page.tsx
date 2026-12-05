import Image from "next/image";
import Link from "next/link";
import { AUDIENCES, audienceSignUpHref, isChoiceComingSoon, signUpHref, type AudienceSlug } from "@/lib/taxonomy/audiences";
import { bukra, hurme } from "../landing-brand/landing-brand-fonts";
import landing from "../landing-brand/landing-brand.module.css";
import { AUDIENCE_PAGES, type AudiencePageContent } from "../landing-brand/landing-sections";
import styles from "./audience-page.module.css";

/**
 * One audience landing page (Change Proposal §05–§09). Server component, driven entirely by `AudiencePageContent`, so the
 * published copy from the content layer can replace the default without touching this file. Every registration action
 * goes to `/auth/sign-up?type=<choice>` with the account type preselected (sign-up ignores a type that is not open yet,
 * and the path cards say so).
 */
export function AudiencePage({ slug, signedIn = false, content = AUDIENCE_PAGES[slug] }: { slug: AudienceSlug; signedIn?: boolean; content?: AudiencePageContent }) {
  const accounts = AUDIENCES[slug].accounts;
  const joinHref = signedIn ? "/home" : audienceSignUpHref(slug);
  return (
    <div lang="ar" dir="rtl" className={`${landing.page} ${styles.page} ${hurme.variable} ${bukra.variable}`}>
      <header className={styles.bar}>
        <Link href="/" className={styles.brand}><Image src="/landing-brand/mark-cream.png" alt="" width={26} height={40} /><span>علاء الدين</span></Link>
        <nav aria-label="التنقل" className={styles.barNav}>
          <a href="/market">المتجر</a>
          <Link href="/#roles">كل الفئات</Link>
          {signedIn ? <a href="/home" className={styles.barCta}>حسابي</a> : <a href="/auth/sign-in" className={styles.barCta}>دخول</a>}
        </nav>
      </header>

      <main>
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <nav aria-label="مسار التصفح" className={styles.crumbs}><Link href="/#roles">لمن صُممت المنصة</Link><span aria-hidden="true">/</span><span>{content.title}</span></nav>
            <h1>{content.title}</h1>
            <p>{content.intro}</p>
            <a className={landing.btnDark} href={joinHref}>{signedIn ? "حسابي" : content.cta}</a>
          </div>
          <div className={styles.heroImg}><Image src={`/landing-brand/${content.img}.jpg`} alt="" fill priority sizes="(max-width: 900px) 100vw, 480px" /></div>
        </section>

        <section className={styles.block} aria-label="ملخص">
          <dl className={styles.facts}>
            <div><dt>لمن؟</dt><dd>{content.whoFor}</dd></div>
            <div><dt>نوع الحساب</dt><dd>{accounts.map((a) => a.title).join(" · ")}</dd></div>
            <div><dt>احتياجهم</dt><dd>{content.need}</dd></div>
            <div><dt>ماذا يحصلون عليه</dt><dd>{content.gets}</dd></div>
          </dl>
        </section>

        <section className={styles.block}>
          <h2>ما الذي تكسبه</h2>
          <ul className={styles.grid3}>
            {content.benefits.map((b) => <li key={b.title}><h3>{b.title}</h3><p>{b.body}</p></li>)}
          </ul>
        </section>

        <section className={styles.block}>
          <h2>{content.pathTitle}</h2>
          <ul className={styles.paths}>
            {accounts.map((a) => (
              <li key={a.choiceKey}>
                <h3>{a.title}</h3>
                <p>{a.body}</p>
                {isChoiceComingSoon(a.choiceKey) ? <span className={styles.badgePending}>التسجيل يفتح قريبًا</span> : null}
                <a className={styles.btnAccent} href={signedIn ? "/home" : signUpHref(a.choiceKey)}>{signedIn ? "حسابي" : `سجّل كـ ${a.title}`}</a>
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.block}>
          <h2>كيف تعمل المنصة</h2>
          <ol className={styles.steps}>
            {content.how.map((s, i) => <li key={s.title}><b aria-hidden="true">{i + 1}</b><h3>{s.title}</h3><p>{s.body}</p></li>)}
          </ol>
        </section>

        <section className={styles.block}>
          <h2>المزايا</h2>
          <ul className={styles.grid3}>
            {content.features.map((f) => <li key={f.title}><h3>{f.title}</h3><p>{f.body}</p></li>)}
          </ul>
        </section>

        <section className={`${styles.block} ${styles.extra}`}>
          <h2>{content.extra.title}</h2>
          <p>{content.extra.body}</p>
          <ul>{content.extra.points.map((p) => <li key={p}>{p}</li>)}</ul>
        </section>

        <section className={styles.block} aria-labelledby="aud-faq">
          <h2 id="aud-faq">الأسئلة الشائعة</h2>
          <div className={styles.faq}>
            {content.faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
          </div>
        </section>

        <section className={styles.final}>
          <h2>{content.title}</h2>
          <p>{content.intro}</p>
          <a className={styles.btnLight} href={joinHref}>{signedIn ? "حسابي" : content.cta}</a>
        </section>
      </main>

      <footer className={styles.foot}>
        <a href="/legal/privacy">سياسة الخصوصية</a><a href="/legal/terms">شروط الاستخدام</a><a href="/auth/support">تواصل معنا</a>
        <span>© 2026 منصة علاء الدين. جميع الحقوق محفوظة</span>
      </footer>
    </div>
  );
}
