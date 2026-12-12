import Image from "next/image";
import Link from "next/link";
import { AUDIENCE_SLUGS, AUDIENCES, isChoiceComingSoon, signUpHref, type AudienceSlug } from "@/lib/taxonomy/audiences";
import { bukra, hurme } from "../landing/brand/landing-brand-fonts";
import landing from "../landing/brand/landing-brand.module.css";
import { BrandIcon } from "../landing/brand/landing-brand-icons";
import { AUDIENCE_CARDS, AUDIENCE_PAGES, type AudiencePageContent } from "../landing/brand/landing-sections";
import styles from "./audience-page.module.css";
import { HowShowcase } from "./how-showcase";
import { ACCOUNT_DETAILS, ACCOUNTS_COPY, AUDIENCE_DIFFERENCE, DIFFERENCE_COPY, PLATFORM_ABOUT } from "./platform-copy";
import { Reveal } from "./reveal";

/** The page-to-page nav uses the same audience names as the cards on the landing page (one source). */
const NAV = AUDIENCE_CARDS.map((c) => ({ slug: c.slug, label: c.title }));
/** The generated photo for each audience page, then the rest of the set for the showcase cards. */
const AUDIENCE_IMG = (slug: AudienceSlug) => `aud-${slug}`;
const THUMBS = ["role_home", "room", "role_company", "role_design"] as const;

/**
 * One audience landing page. Server component, driven entirely by `AudiencePageContent`, so the published copy from the
 * content layer can replace the default without touching this file. Layout: video hero, tag strip, benefits with photo,
 * what the platform is, how it differs, how-it-works with a showcase card, trust headline, FAQ, closing call to action.
 */
export function AudiencePage({ slug, signedIn = false, content = AUDIENCE_PAGES[slug] }: { slug: AudienceSlug; signedIn?: boolean; content?: AudiencePageContent }) {
  const accounts = AUDIENCES[slug].accounts;
  // Registration is "coming soon" only when every account of the page is; otherwise sign up goes to the first open one.
  const openAccounts = accounts.filter((a) => !isChoiceComingSoon(a.choiceKey));
  const open = openAccounts[0];
  const tag = accounts.map((a) => a.title).join(" · ");
  const comingSoon = open === undefined;
  return (
    <div lang="ar" dir="rtl" className={`${landing.page} ${styles.page} ${hurme.variable} ${bukra.variable}`}>
      <header className={styles.bar}>
        <Link href="/" className={styles.brand}><Image src="/landing-brand/mark-cream.png" alt="" width={26} height={40} /><span>علاء الدين</span></Link>
        <nav aria-label="فئات المنصة" className={styles.audNav}>
          {NAV.map((n) => <Link key={n.slug} href={`/for/${n.slug}`} aria-current={n.slug === slug ? "page" : undefined}>{n.label}</Link>)}
        </nav>
        <nav aria-label="التنقل" className={styles.barNav}>
          <Link href="/market">المتجر</Link>
          {signedIn ? <a href="/home" className={styles.barCta}>حسابي</a> : <a href="/auth/sign-in" className={styles.barCta}>دخول</a>}
        </nav>
      </header>

      <main>
        <section className={styles.hero}>
          <Reveal soft className={styles.heroCopy}>
            <span className={styles.tag}>{tag.startsWith("حساب") ? tag : `حساب ${tag}`}</span>
            <h1>{content.title}</h1>
            <p>{content.intro}</p>
            <a className={styles.btnAccent} href="#how">كيف تعمل المنصة؟</a>
          </Reveal>
          <Reveal soft className={styles.heroMedia}>
            <Image src={`/landing-brand/${AUDIENCE_IMG(slug)}.jpg`} alt="" fill priority sizes="(max-width: 900px) 100vw, 560px" />
            <span className={styles.play} aria-hidden="true"><BrandIcon name="play" size={28} /></span>
            <span className={styles.time} aria-hidden="true">00:35</span>
          </Reveal>
        </section>

        <Reveal as="section" className={styles.strip}>
          <strong>{content.whoFor}</strong>
          {comingSoon ? <span className={styles.badgePending}>التسجيل يفتح قريبًا</span> : null}
        </Reveal>

        <section className={styles.about} aria-labelledby="aud-about">
          <Reveal className={styles.aboutCopy}>
            <h2 id="aud-about">{PLATFORM_ABOUT.title}</h2>
            <p>{PLATFORM_ABOUT.body}</p>
          </Reveal>
          <ul className={styles.pillars}>
            {PLATFORM_ABOUT.pillars.map((pl, i) => <Reveal as="li" key={pl.title} delay={i * 90}><h3>{pl.title}</h3><p>{pl.body}</p></Reveal>)}
          </ul>
        </section>

        <section className={styles.accounts} aria-labelledby="aud-accounts">
          <h2 id="aud-accounts">{accounts.length > 1 ? ACCOUNTS_COPY.many : ACCOUNTS_COPY.one}</h2>
          <ul>
            {accounts.map((a, i) => {
              const detail = ACCOUNT_DETAILS[a.choiceKey];
              return (
                <Reveal as="li" key={a.choiceKey} delay={i * 90}>
                  <div className={styles.accountHead}>
                    <h3>{a.title}</h3>
                    {isChoiceComingSoon(a.choiceKey) ? <span className={styles.badgePending}>{ACCOUNTS_COPY.soon}</span> : null}
                  </div>
                  <p>{a.body}</p>
                  {detail ? <p className={styles.accountDoes}>{detail.does}</p> : null}
                  {detail?.kinds ? <ul className={styles.kinds} aria-label={ACCOUNTS_COPY.kindsLabel}>{detail.kinds.map((k) => <li key={k}>{k}</li>)}</ul> : null}
                </Reveal>
              );
            })}
          </ul>
        </section>

        <section className={styles.benefits}>
          <div className={styles.benefitsCopy}>
            <h2>ما الذي تكسبه؟</h2>
            <ul>
              {content.benefits.map((b, i) => <Reveal as="li" key={b.title} delay={i * 120}><h3>{b.title}</h3><p>{b.body}</p></Reveal>)}
            </ul>
          </div>
          <Reveal className={styles.benefitsImg}><Image src={`/landing-brand/${AUDIENCE_IMG(slug)}.jpg`} alt="" fill sizes="(max-width: 900px) 100vw, 520px" /></Reveal>
        </section>

        <section className={styles.diff} aria-labelledby="aud-diff">
          <h2 id="aud-diff">{DIFFERENCE_COPY.title}</h2>
          <div className={styles.diffHead} aria-hidden="true"><span>{DIFFERENCE_COPY.withoutLabel}</span><span>{DIFFERENCE_COPY.withLabel}</span></div>
          <ul>
            {AUDIENCE_DIFFERENCE[slug].map((row, i) => (
              <Reveal as="li" key={row.with} delay={i * 90}>
                <p className={styles.diffWithout}><span className={styles.srOnly}>{DIFFERENCE_COPY.withoutLabel}: </span>{row.without}</p>
                <p className={styles.diffWith}><span className={styles.srOnly}>{DIFFERENCE_COPY.withLabel}: </span>{row.with}</p>
              </Reveal>
            ))}
          </ul>
        </section>

        <HowShowcase steps={content.how} images={[AUDIENCE_IMG(slug), ...AUDIENCE_SLUGS.filter((a) => a !== slug).map(AUDIENCE_IMG)]} thumbs={[...THUMBS]} cta="تصفح المنصة" ctaHref="/market" />

        <Reveal as="section" className={styles.trust}>
          <h2>{content.extra.title}</h2>
          <p>{content.extra.body}</p>
          <ul className={styles.trustPoints}>{content.extra.points.map((pt) => <li key={pt}>{pt}</li>)}</ul>
        </Reveal>

        <section className={styles.faqWrap} aria-labelledby="aud-faq">
          <h2 id="aud-faq">الأسئلة الشائعة</h2>
          <div className={styles.faq}>
            {content.faq.map(([q, a], i) => <Reveal as="details" key={q} delay={i * 90}><summary>{q}</summary><p>{a}</p></Reveal>)}
          </div>
        </section>

        <Reveal as="section" className={styles.final}>
          <h2>{content.cta}</h2>
          <p>{content.intro}</p>
          <div className={styles.finalActions}>
            {/* One action per open account type: a visitor of a multi-account page (importer, distributor...) must be able to pick their own. */}
            {comingSoon || signedIn ? null : openAccounts.length > 1
              ? openAccounts.map((a) => <a key={a.choiceKey} className={styles.btnLight} href={signUpHref(a.choiceKey)}>{`${content.cta}: ${a.title}`}</a>)
              : <a className={styles.btnLight} href={signUpHref(open?.choiceKey)}>{content.cta}</a>}
            <Link className={comingSoon || signedIn ? styles.btnLight : styles.btnGhost} href="/market">تصفح المنصة</Link>
          </div>
        </Reveal>
      </main>

      <footer className={styles.foot}>
        <a href="/legal/privacy">سياسة الخصوصية</a><a href="/legal/terms">شروط الاستخدام</a><a href="/auth/support">تواصل معنا</a>
        <span>© 2026 منصة علاء الدين. جميع الحقوق محفوظة</span>
      </footer>
    </div>
  );
}
