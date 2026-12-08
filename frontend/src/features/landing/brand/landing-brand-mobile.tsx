import Image from "next/image";
import type { Locale } from "@/lib/i18n/locales";
import type { ThemePreference } from "@/lib/theme/config";
import { AUDIENCE_CARDS_EN, HERO_ACCORDION_EN } from "./landing-sections.en";
import styles from "./landing-brand.module.css";
import { LandingBrandMobileHeader } from "./landing-brand-mobile-header";
import { HeroAccordion } from "./hero-accordion";
import { AUDIENCE_CARDS, HERO_ACCORDION, type AudienceCardContent, type HeroAccordionContent } from "./landing-sections";
import { LandingBrandLegalBar } from "./landing-brand-legal-bar";

/** English for the strings of the mobile mockup, keyed by the Arabic original (the default). */
const MOBILE_EN: Record<string, string> = {
  "لمن صُممت منصة علاء الدين؟": "Who is Aladdin for?",
  "حلول متكاملة لكل من يعمل في عالم التشطيبات والديكور": "Solutions for everyone working in finishing and decor",
  "غرفة طعام بتشطيب حديث": "A modern finished dining room",
  "خدمات المنصة": "Platform services",
  "كل ما تحتاجه لمشروع تشطيب وديكور متكامل": "Everything a finishing and decor project needs",
  "توفير الخامات": "Materials supply",
  "أحدث وأفضل خامات التشطيب.": "The latest and best finishing materials.",
  "التصميم الداخلي": "Interior design",
  "حلول تصميم عصرية تناسب كل المساحات.": "Modern design for every space.",
  "إدارة المشاريع": "Project management",
  "متابعة وتنفيذ باحترافية من البداية للنهاية.": "Professional follow-up from start to finish.",
  "استشارات فنية": "Technical advice",
  "دعم متخصص لاختيار أفضل الحلول.": "Expert help choosing the best solution.",
  "عروض وتوريدات": "Offers and supply",
  "أسعار تنافسية من موردين معتمدين.": "Competitive prices from approved suppliers.",
  "ضمان الجودة": "Quality assurance",
  "خامات موثوقة ومعايير عالية.": "Trusted materials and high standards.",
  "كيف تعمل المنصة؟": "How does it work?",
  "ثلاث خطوات بسيطة للانطلاق": "Three simple steps to get started",
  "أنشئ حسابك": "Create account",
  "سجّل كفرد أو شركة أو محترف في دقائق.": "Register as an individual, company or professional in minutes.",
  "اكتشف وتواصل": "Discover and connect",
  "ابحث عن المنتجات والشركات والمحترفين المناسبين.": "Search for the right products, companies and professionals.",
  "نفّذ مشروعك": "Carry out your project",
  "قارن العروض واختر الأفضل وابدأ بثقة.": "Compare offers, pick the best and start with confidence.",
  "لماذا علاء الدين؟": "Why Aladdin?",
  "مزايا تمنحك تجربة أفضل ونتائج أكثر احترافية": "Advantages that give you a better experience",
  "جودة موثوقة": "Trusted quality",
  "من أفضل الموردين": "From the best suppliers",
  "تنوع كبير": "Wide variety",
  "في الخامات والعلامات": "Of materials and brands",
  "تجربة مؤمّنة": "Secure experience",
  "من الاختيار حتى التنفيذ": "From choice to delivery",
  "دعم متخصص": "Expert support",
  "واستشارات احترافية": "And professional advice",
  "تجربة المنصة": "The platform experience",
  "منصة متكاملة .. في كل مكان": "One platform, everywhere",
  "تصفح المنتجات بسهولة وسرعة": "Browse products quickly and easily",
  "تواصل مباشر مع الموردين": "Contact suppliers directly",
  "إدارة مشروعك من البداية للنهاية": "Manage your project start to finish",
  "المنصة على اللابتوب والموبايل": "The platform on a laptop and a phone",
  "ابدأ مشروعك الآن مع": "Start your project now with",
  "علاء الدين": "Aladdin",
  "اكتشف أحدث الحلول والعلامات للتشطيب والديكور في مكان واحد.": "Discover the latest finishing and decor solutions and brands in one place.",
  "ركن جلوس بتشطيب خشبي": "A seating corner with a wood finish",
  "اكتشف المنتجات": "Discover products",
  "حسابي": "My account",
  "منصة متكاملة تجمع بين المنتجات، الشركات، والمحترفين في عالم التشطيبات والديكور.": "One platform for products, companies and professionals in finishing and decor.",
  "روابط سريعة": "Quick links",
  "الرئيسية": "Home",
  "المتجر": "Market",
  "الشركات والمعارض": "Companies",
  "الأسئلة الشائعة": "FAQ",
  "معلومات": "Information",
  "تواصل معنا": "Contact us",
  "تابعنا على": "Follow us",
};

const translator = (locale: Locale) => (ar: string) => (locale === "en" ? (MOBILE_EN[ar] ?? ar) : ar);

/**
 * Mobile composition of the landing page (≤900px), ported from the approved mobile mockup. It renders its own copy
 * and layout, so the desktop and mobile trees differ only in markup, never in data. Inline styles keep it identical
 * to the mockup; ids are prefixed `m-` so they never collide with the desktop tree.
 */

export function MobileHero({ showCart = false, signedIn = false, locale = "ar", theme = "system", hero }: { showCart?: boolean; signedIn?: boolean; locale?: Locale; theme?: ThemePreference; hero?: HeroAccordionContent }) {
  return (
    <section id="m-top" style={{ padding: "12px 12px 0" }}>
      <div style={{ position: "relative", background: "var(--lb-hero)", border: "1px solid var(--lb-hero-line)", color: "var(--lb-hero-fg)", borderRadius: "28px", overflow: "hidden", paddingBottom: "12px" }}>
        <LandingBrandMobileHeader showCart={showCart} signedIn={signedIn} locale={locale} theme={theme} />
        <HeroAccordion content={locale === "en" ? HERO_ACCORDION_EN : (hero ?? HERO_ACCORDION)} />
      </div>
    </section>
  );
}

export function MobileRoles({ signedIn = false, locale = "ar", cards }: { signedIn?: boolean; locale?: Locale; cards?: AudienceCardContent[] } = {}) {
  void signedIn;
  const m = translator(locale);
  return (
    <section id="m-roles" style={{ padding: "32px 16px 0", display: "flex", flexDirection: "column", gap: "14px" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
        <span style={{ fontSize: "13.5px", fontWeight: 700, color: "var(--lb-terra-text)" }}>{m("لمن صُممت منصة علاء الدين؟")}</span>
        <h2 style={{ margin: 0, fontSize: "20px", lineHeight: 1.45, fontWeight: 800, color: "var(--lb-ink)" }}>{m("حلول متكاملة لكل من يعمل في عالم التشطيبات والديكور")}</h2>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        {(locale === "en" ? AUDIENCE_CARDS_EN : (cards ?? AUDIENCE_CARDS)).map((card) => (
          <a key={card.slug} href={`/for/${card.slug}`} style={{ display: "flex", gap: "10px", alignItems: "center", background: "var(--lb-surface)", border: "1px solid var(--lb-panel-line, transparent)", borderRadius: "16px", padding: "8px", boxShadow: "0 2px 10px color-mix(in srgb, var(--lb-navy) 6%, transparent)" }}>
            <Image src={`/landing-brand/${card.img}.jpg`} width={1000} height={400} sizes="104px" alt="" style={{ flex: "none", width: "104px", height: "74px", borderRadius: "12px", objectFit: "cover", display: "block" }} />
            <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "2px" }}>
              <strong style={{ fontSize: "14.5px", color: "var(--lb-ink)" }}>{card.title}</strong>
              <span style={{ fontSize: "12px", lineHeight: 1.6, color: "var(--lb-ink-2)" }}>{card.body}</span>
            </span>
          </a>
        ))}
      </div>
    </section>
  );
}

export function MobileServices({ locale = "ar" }: { locale?: Locale } = {}) {
  const m = translator(locale);
  return (
<section id="m-services" style={{"padding": "30px 12px 0"}}>
<div style={{"background": "var(--lb-sand-soft)", "borderRadius": "24px", "overflow": "hidden", "display": "flex", "flexDirection": "column"}}>
<div style={{"position": "relative", "height": "134px", "overflow": "hidden"}}>
<Image src="/landing-brand/room.jpg" width={1400} height={519} sizes="100vw" alt={m("غرفة طعام بتشطيب حديث")} style={{"position": "absolute", "inset": "0", "width": "100%", "height": "100%", "objectFit": "cover", "objectPosition": "30% center", "display": "block"}} />
<div style={{"position": "absolute", "inset": "0", "background": `linear-gradient(${locale === "en" ? 90 : 270}deg,var(--lb-sand-soft) 8%,color-mix(in srgb, var(--lb-sand-soft) 88%, transparent) 40%,color-mix(in srgb, var(--lb-sand-soft) 0%, transparent) 72%)`}}></div>
<div style={{"position": "absolute", "inset": "0", "padding": "0 16px", "display": "flex", "flexDirection": "column", "justifyContent": "center", "gap": "3px", "width": "56%"}}><span style={{"fontSize": "12.5px", "fontWeight": "700", "color": "var(--lb-terra-text)"}}>{m("خدمات المنصة")}</span><h2 style={{"margin": "0", "fontSize": "17px", "lineHeight": "1.45", "fontWeight": "800", "color": "var(--lb-ink)"}}>{m("كل ما تحتاجه لمشروع تشطيب وديكور متكامل")}</h2></div>
</div>
<div className={styles.mGridServices} style={{"display": "grid", "gridTemplateColumns": "repeat(3,minmax(0,1fr))", "gap": "8px", "padding": "10px"}}><div style={{"background": "var(--lb-surface)", "borderRadius": "14px", "padding": "12px 6px 12px", "display": "flex", "flexDirection": "column", "alignItems": "center", "textAlign": "center", "gap": "5px"}}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--lb-terra)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{"flex": "none"}}><path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17l9 5 9-5" /></svg><strong style={{"fontSize": "12.5px", "lineHeight": "1.4", "color": "var(--lb-ink)"}}>{m("توفير الخامات")}</strong><span style={{"fontSize": "11px", "lineHeight": "1.55", "color": "var(--lb-ink-2)"}}>{m("أحدث وأفضل خامات التشطيب.")}</span></div><div style={{"background": "var(--lb-surface)", "borderRadius": "14px", "padding": "12px 6px 12px", "display": "flex", "flexDirection": "column", "alignItems": "center", "textAlign": "center", "gap": "5px"}}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--lb-terra)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{"flex": "none"}}><path d="M4 11V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v4M2 11h4v5h12v-5h4v9H2zM4 20v3M20 20v3M6 12h12" /></svg><strong style={{"fontSize": "12.5px", "lineHeight": "1.4", "color": "var(--lb-ink)"}}>{m("التصميم الداخلي")}</strong><span style={{"fontSize": "11px", "lineHeight": "1.55", "color": "var(--lb-ink-2)"}}>{m("حلول تصميم عصرية تناسب كل المساحات.")}</span></div><div style={{"background": "var(--lb-surface)", "borderRadius": "14px", "padding": "12px 6px 12px", "display": "flex", "flexDirection": "column", "alignItems": "center", "textAlign": "center", "gap": "5px"}}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--lb-terra)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{"flex": "none"}}><path d="M4 20h16M6 20v-7h3v7M10.5 20V6h3v14M15 20v-10h3v10" /></svg><strong style={{"fontSize": "12.5px", "lineHeight": "1.4", "color": "var(--lb-ink)"}}>{m("إدارة المشاريع")}</strong><span style={{"fontSize": "11px", "lineHeight": "1.55", "color": "var(--lb-ink-2)"}}>{m("متابعة وتنفيذ باحترافية من البداية للنهاية.")}</span></div><div style={{"background": "var(--lb-surface)", "borderRadius": "14px", "padding": "12px 6px 12px", "display": "flex", "flexDirection": "column", "alignItems": "center", "textAlign": "center", "gap": "5px"}}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--lb-terra)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{"flex": "none"}}><path d="M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v5H4zM17 14h3v5h-3zM20 19c0 2-2 2-5 2" /></svg><strong style={{"fontSize": "12.5px", "lineHeight": "1.4", "color": "var(--lb-ink)"}}>{m("استشارات فنية")}</strong><span style={{"fontSize": "11px", "lineHeight": "1.55", "color": "var(--lb-ink-2)"}}>{m("دعم متخصص لاختيار أفضل الحلول.")}</span></div><div style={{"background": "var(--lb-surface)", "borderRadius": "14px", "padding": "12px 6px 12px", "display": "flex", "flexDirection": "column", "alignItems": "center", "textAlign": "center", "gap": "5px"}}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--lb-terra)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{"flex": "none"}}><path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8zM7.5 7.5v.01" /></svg><strong style={{"fontSize": "12.5px", "lineHeight": "1.4", "color": "var(--lb-ink)"}}>{m("عروض وتوريدات")}</strong><span style={{"fontSize": "11px", "lineHeight": "1.55", "color": "var(--lb-ink-2)"}}>{m("أسعار تنافسية من موردين معتمدين.")}</span></div><div style={{"background": "var(--lb-surface)", "borderRadius": "14px", "padding": "12px 6px 12px", "display": "flex", "flexDirection": "column", "alignItems": "center", "textAlign": "center", "gap": "5px"}}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--lb-terra)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{"flex": "none"}}><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5" /></svg><strong style={{"fontSize": "12.5px", "lineHeight": "1.4", "color": "var(--lb-ink)"}}>{m("ضمان الجودة")}</strong><span style={{"fontSize": "11px", "lineHeight": "1.55", "color": "var(--lb-ink-2)"}}>{m("خامات موثوقة ومعايير عالية.")}</span></div></div>
</div>
</section>
  );
}

export function MobileHow({ locale = "ar" }: { locale?: Locale } = {}) {
  const m = translator(locale);
  return (
<section id="m-how" style={{"padding": "30px 16px 0", "display": "flex", "flexDirection": "column", "gap": "10px"}}>
<span style={{"fontSize": "13px", "fontWeight": "700", "color": "var(--lb-terra-text)"}}>{m("كيف تعمل المنصة؟")}</span>
<div style={{"display": "flex", "gap": "14px", "alignItems": "stretch"}}>

<div style={{"flex": "1", "minWidth": "0", "display": "flex", "flexDirection": "column", "gap": "10px", "justifyContent": "center"}}>
<h2 style={{"margin": "0", "fontSize": "20px", "lineHeight": "1.45", "fontWeight": "800", "color": "var(--lb-ink)"}}>{m("ثلاث خطوات بسيطة للانطلاق")}</h2>
<div style={{"display": "flex", "flexDirection": "column"}}><div style={{"display": "flex", "gap": "10px"}}><div style={{"flex": "none", "display": "flex", "flexDirection": "column", "alignItems": "center"}}><span style={{"width": "28px", "height": "28px", "borderRadius": "50%", "background": "var(--lb-terra)", "color": "var(--lb-navy)", "fontWeight": "800", "fontSize": "14px", "display": "flex", "alignItems": "center", "justifyContent": "center"}}>1</span><span style={{"flex": "1", "width": "0", "borderInlineStart": "2px dotted var(--lb-sand)", "marginTop": "3px"}}></span></div><div style={{"flex": "1", "minWidth": "0", "display": "flex", "flexDirection": "column", "gap": "1px", "padding": "2px 0 10px"}}><strong style={{"fontSize": "13.5px", "color": "var(--lb-ink)"}}>{m("أنشئ حسابك")}</strong><span style={{"fontSize": "11px", "lineHeight": "1.55", "color": "var(--lb-ink-2)"}}>{m("سجّل كفرد أو شركة أو محترف في دقائق.")}</span></div></div><div style={{"display": "flex", "gap": "10px"}}><div style={{"flex": "none", "display": "flex", "flexDirection": "column", "alignItems": "center"}}><span style={{"width": "28px", "height": "28px", "borderRadius": "50%", "background": "var(--lb-terra)", "color": "var(--lb-navy)", "fontWeight": "800", "fontSize": "14px", "display": "flex", "alignItems": "center", "justifyContent": "center"}}>2</span><span style={{"flex": "1", "width": "0", "borderInlineStart": "2px dotted var(--lb-sand)", "marginTop": "3px"}}></span></div><div style={{"flex": "1", "minWidth": "0", "display": "flex", "flexDirection": "column", "gap": "1px", "padding": "2px 0 10px"}}><strong style={{"fontSize": "13.5px", "color": "var(--lb-ink)"}}>{m("اكتشف وتواصل")}</strong><span style={{"fontSize": "11px", "lineHeight": "1.55", "color": "var(--lb-ink-2)"}}>{m("ابحث عن المنتجات والشركات والمحترفين المناسبين.")}</span></div></div><div style={{"display": "flex", "gap": "10px"}}><div style={{"flex": "none", "display": "flex", "flexDirection": "column", "alignItems": "center"}}><span style={{"width": "28px", "height": "28px", "borderRadius": "50%", "background": "var(--lb-terra)", "color": "var(--lb-navy)", "fontWeight": "800", "fontSize": "14px", "display": "flex", "alignItems": "center", "justifyContent": "center"}}>3</span></div><div style={{"flex": "1", "minWidth": "0", "display": "flex", "flexDirection": "column", "gap": "1px", "padding": "2px 0 0"}}><strong style={{"fontSize": "13.5px", "color": "var(--lb-ink)"}}>{m("نفّذ مشروعك")}</strong><span style={{"fontSize": "11px", "lineHeight": "1.55", "color": "var(--lb-ink-2)"}}>{m("قارن العروض واختر الأفضل وابدأ بثقة.")}</span></div></div></div>
</div>
</div>
</section>
  );
}

export function MobileWhy({ locale = "ar" }: { locale?: Locale } = {}) {
  const m = translator(locale);
  return (
<section id="m-why" style={{"padding": "28px 16px 0", "display": "flex", "flexDirection": "column", "gap": "10px"}}>
<div style={{"display": "flex", "flexDirection": "column", "gap": "3px"}}><span style={{"fontSize": "13px", "fontWeight": "700", "color": "var(--lb-terra-text)"}}>{m("لماذا علاء الدين؟")}</span><h2 style={{"margin": "0", "fontSize": "20px", "lineHeight": "1.45", "fontWeight": "800", "color": "var(--lb-ink)"}}>{m("مزايا تمنحك تجربة أفضل ونتائج أكثر احترافية")}</h2></div>
<div className={styles.mGridWhy} style={{"background": "var(--lb-surface)", "border": "1px solid var(--lb-panel-line, transparent)", "borderRadius": "20px", "padding": "14px 0", "display": "grid", "gridTemplateColumns": "repeat(4,minmax(0,1fr))", "boxShadow": "0 2px 12px color-mix(in srgb, var(--lb-navy) 6%, transparent)"}}><div style={{"display": "flex", "flexDirection": "column", "alignItems": "center", "textAlign": "center", "gap": "4px", "padding": "2px 4px", "borderInlineEnd": "1px solid var(--lb-sand-soft)"}}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--lb-terra)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{"flex": "none"}}><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5" /></svg><strong style={{"fontSize": "12px", "lineHeight": "1.4", "color": "var(--lb-ink)"}}>{m("جودة موثوقة")}</strong><span style={{"fontSize": "10.5px", "lineHeight": "1.5", "color": "var(--lb-ink-2)"}}>{m("من أفضل الموردين")}</span></div><div style={{"display": "flex", "flexDirection": "column", "alignItems": "center", "textAlign": "center", "gap": "4px", "padding": "2px 4px", "borderInlineEnd": "1px solid var(--lb-sand-soft)"}}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--lb-terra)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{"flex": "none"}}><path d="M12 3l2.7 5.6 6.3.9-4.5 4.3 1 6.2-5.5-3-5.5 3 1-6.2L3 9.5l6.3-.9z" /></svg><strong style={{"fontSize": "12px", "lineHeight": "1.4", "color": "var(--lb-ink)"}}>{m("تنوع كبير")}</strong><span style={{"fontSize": "10.5px", "lineHeight": "1.5", "color": "var(--lb-ink-2)"}}>{m("في الخامات والعلامات")}</span></div><div style={{"display": "flex", "flexDirection": "column", "alignItems": "center", "textAlign": "center", "gap": "4px", "padding": "2px 4px", "borderInlineEnd": "1px solid var(--lb-sand-soft)"}}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--lb-terra)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{"flex": "none"}}><path d="M13 2L5 14h6l-1 8 8-12h-6z" /></svg><strong style={{"fontSize": "12px", "lineHeight": "1.4", "color": "var(--lb-ink)"}}>{m("تجربة مؤمّنة")}</strong><span style={{"fontSize": "10.5px", "lineHeight": "1.5", "color": "var(--lb-ink-2)"}}>{m("من الاختيار حتى التنفيذ")}</span></div><div style={{"display": "flex", "flexDirection": "column", "alignItems": "center", "textAlign": "center", "gap": "4px", "padding": "2px 4px"}}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--lb-terra)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{"flex": "none"}}><path d="M6 3h12l4 6-10 12L2 9zM2 9h20M9 3l-2 6 5 12 5-12-2-6" /></svg><strong style={{"fontSize": "12px", "lineHeight": "1.4", "color": "var(--lb-ink)"}}>{m("دعم متخصص")}</strong><span style={{"fontSize": "10.5px", "lineHeight": "1.5", "color": "var(--lb-ink-2)"}}>{m("واستشارات احترافية")}</span></div></div>
</section>
  );
}

export function MobileExperience({ locale = "ar" }: { locale?: Locale } = {}) {
  const m = translator(locale);
  return (
<section id="m-experience" style={{"padding": "28px 12px 0"}}>
<div className={styles.mExp} style={{"background": "var(--lb-sand-soft)", "borderRadius": "22px", "overflow": "hidden", "display": "flex", "alignItems": "stretch", "boxShadow": "inset 0 0 0 1px color-mix(in srgb, var(--lb-sand) 12%, transparent)", "minHeight": "150px"}}>
<div style={{"flex": "1 1 54%", "minWidth": "0", "padding": "16px 14px 16px 4px", "paddingInlineStart": "16px", "display": "flex", "flexDirection": "column", "justifyContent": "center", "gap": "9px"}}>
<div style={{"display": "flex", "flexDirection": "column", "gap": "2px"}}><span style={{"fontSize": "12.5px", "fontWeight": "700", "color": "var(--lb-terra-text)"}}>{m("تجربة المنصة")}</span><h2 style={{"margin": "0", "fontSize": "16px", "lineHeight": "1.45", "fontWeight": "800", "color": "var(--lb-ink)"}}>{m("منصة متكاملة .. في كل مكان")}</h2></div>
<div style={{"display": "flex", "flexDirection": "column", "gap": "8px"}}><div style={{"display": "flex", "alignItems": "center", "gap": "8px", "fontSize": "11.5px", "color": "var(--lb-ink)"}}><span style={{"flex": "none", "width": "22px", "height": "22px", "borderRadius": "50%", "background": "var(--lb-surface)", "display": "flex", "alignItems": "center", "justifyContent": "center"}}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--lb-terra)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{"flex": "none"}}><path d="M5 12l4 4 10-10" /></svg></span>{m("تصفح المنتجات بسهولة وسرعة")}</div><div style={{"display": "flex", "alignItems": "center", "gap": "8px", "fontSize": "11.5px", "color": "var(--lb-ink)"}}><span style={{"flex": "none", "width": "22px", "height": "22px", "borderRadius": "50%", "background": "var(--lb-surface)", "display": "flex", "alignItems": "center", "justifyContent": "center"}}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--lb-terra)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{"flex": "none"}}><path d="M5 12l4 4 10-10" /></svg></span>{m("تواصل مباشر مع الموردين")}</div><div style={{"display": "flex", "alignItems": "center", "gap": "8px", "fontSize": "11.5px", "color": "var(--lb-ink)"}}><span style={{"flex": "none", "width": "22px", "height": "22px", "borderRadius": "50%", "background": "var(--lb-surface)", "display": "flex", "alignItems": "center", "justifyContent": "center"}}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--lb-terra)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{"flex": "none"}}><path d="M5 12l4 4 10-10" /></svg></span>{m("إدارة مشروعك من البداية للنهاية")}</div></div>
</div>
<div style={{"flex": "0 0 42%", "minWidth": "0", "display": "flex"}}><Image src="/landing-brand/devices.jpg" width={1400} height={518} sizes="(max-width: 480px) 100vw, 45vw" alt={m("المنصة على اللابتوب والموبايل")} style={{"width": "100%", "height": "100%", "objectFit": "cover", "objectPosition": "center", "display": "block"}} /></div>
</div>
</section>
  );
}

export function MobileCta({ signedIn = false, locale = "ar" }: { signedIn?: boolean; locale?: Locale } = {}) {
  const m = translator(locale);
  return (
<section style={{"padding": "28px 12px 0"}}>
<div style={{"background": "var(--lb-panel, var(--lb-navy))", "border": "1px solid var(--lb-panel-line, transparent)", "color": "var(--lb-cream)", "borderRadius": "24px", "overflow": "hidden"}}>
<div style={{"display": "flex", "alignItems": "center"}}>
<div style={{"flex": "1 1 52%", "minWidth": "0", "padding": "18px 16px 12px", "display": "flex", "flexDirection": "column", "gap": "6px"}}>
<h2 style={{"margin": "0", "fontSize": "19px", "fontWeight": "800", "lineHeight": "1.45", "color": "var(--lb-cream)"}}>{m("ابدأ مشروعك الآن مع")}{" "}<span style={{"color": "var(--lb-sand)", "whiteSpace": "nowrap"}}>{m("علاء الدين")}</span></h2>
<p style={{"margin": "0", "fontSize": "12px", "lineHeight": "1.7", "color": "var(--lb-cream)"}}>{m("اكتشف أحدث الحلول والعلامات للتشطيب والديكور في مكان واحد.")}</p>
</div>
<div style={{"position": "relative", "flex": "1 1 48%", "alignSelf": "stretch", "minHeight": "120px"}}><Image src="/landing-brand/cta.jpg" width={1600} height={593} sizes="60vw" alt={m("ركن جلوس بتشطيب خشبي")} style={{"position": "absolute", "inset": "0", "width": "100%", "height": "100%", "objectFit": "cover", "objectPosition": "15% center", "display": "block"}} /><div style={{"position": "absolute", "inset": "0", "background": `linear-gradient(${locale === "en" ? 90 : 270}deg,var(--lb-panel, var(--lb-navy)) 0%,color-mix(in srgb, var(--lb-panel, var(--lb-navy)) 0%, transparent) 55%)`}}></div></div>
</div>
<div style={{ padding: "4px 14px 16px" }}><div style={{ display: "flex", gap: "8px", }}>
<a href="#market" style={{"flex":"1.1","display":"flex","alignItems":"center","justifyContent":"center","gap":"7px","color":"var(--lb-navy-2)","fontWeight":"800","fontSize":"13.5px","minHeight":"44px","borderRadius":"999px","whiteSpace":"nowrap","backgroundColor":"var(--lb-cream)"}}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--lb-navy-2)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: "none" }}><path d="M6 8h12l1 12H5zM9 8V6a3 3 0 0 1 6 0v2"></path></svg> <span>{m("اكتشف المنتجات")}</span></a>
<a href={signedIn ? "/home" : "/auth/sign-up"} style={{"flex":"1","display":"flex","alignItems":"center","justifyContent":"center","gap":"7px","fontWeight":"700","fontSize":"13.5px","minHeight":"44px","borderRadius":"999px","border":"1px solid var(--lb-sand)","color":"var(--lb-cream)","background":"color-mix(in srgb, var(--lb-navy) 85%, transparent)","whiteSpace":"nowrap"}}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--lb-sand)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: "none", transform: locale === "en" ? "scaleX(-1)" : undefined }}><path d="M19 12H5M11 6l-6 6 6 6"></path></svg> {signedIn ? m("حسابي") : m("أنشئ حسابك")}</a>
</div></div>
</div>
</section>
  );
}

export function MobileFooter({ locale = "ar" }: { locale?: Locale } = {}) {
  const m = translator(locale);
  return (
<footer id="m-footer" style={{"padding": "28px 18px 24px", "display": "flex", "flexDirection": "column", "gap": "20px"}}>
<div style={{"display": "flex", "flexDirection": "column", "gap": "6px"}}><a href="#top" style={{"display": "flex", "alignItems": "center", "gap": "10px"}}><Image className={styles.markLight} src="/landing-brand/mark-navy.png" width={340} height={525} sizes="34px" alt="" style={{"height": "44px", "width": "auto", "flex": "none", "display": "block"}} /><Image className={styles.markDark} src="/landing-brand/mark-cream.png" width={340} height={525} sizes="34px" alt="" style={{"height": "44px", "width": "auto", "flex": "none", "display": "block"}} /><span style={{"fontWeight": "800", "fontSize": "24px", "color": "var(--lb-ink)"}}>{m("علاء الدين")}</span></a><p style={{"margin": "0", "fontSize": "13px", "lineHeight": "1.8", "color": "var(--lb-ink-2)"}}>{m("منصة متكاملة تجمع بين المنتجات، الشركات، والمحترفين في عالم التشطيبات والديكور.")}</p></div>
<div style={{"display": "grid", "gridTemplateColumns": "1fr 1fr", "gap": "18px"}}><div style={{"display": "flex", "flexDirection": "column", "gap": "9px"}}><strong style={{"fontSize": "14px", "color": "var(--lb-ink)"}}>{m("روابط سريعة")}</strong><a href="#top" style={{"fontSize": "13px", "color": "var(--lb-ink-2)"}}>{m("الرئيسية")}</a><a href="/market" style={{"fontSize": "13px", "color": "var(--lb-ink-2)"}}>{m("المتجر")}</a><a href="#m-roles" style={{"fontSize": "13px", "color": "var(--lb-ink-2)"}}>{m("الشركات والمعارض")}</a><a href="#faq" style={{"fontSize": "13px", "color": "var(--lb-ink-2)"}}>{m("الأسئلة الشائعة")}</a></div><div style={{"display": "flex", "flexDirection": "column", "gap": "9px"}}><strong style={{"fontSize": "14px", "color": "var(--lb-ink)"}}>{m("معلومات")}</strong><a href="/auth/support" style={{"fontSize": "13px", "color": "var(--lb-ink-2)"}}>{m("تواصل معنا")}</a></div></div>
<div style={{"display": "flex", "alignItems": "center", "justifyContent": "space-between", "gap": "12px"}}><strong style={{"fontSize": "15px", "color": "var(--lb-ink)"}}>{m("تابعنا على")}</strong><div style={{"display": "flex", "gap": "10px"}}><a href="https://www.facebook.com/Aladdin.com.eg" target="_blank" rel="noopener noreferrer" aria-label="Facebook" style={{"flex": "none", "width": "44px", "height": "44px", "borderRadius": "12px", "border": "1px solid var(--lb-sand)", "background": "var(--lb-surface)", "display": "flex", "alignItems": "center", "justifyContent": "center"}}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--lb-ink)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{"flex": "none"}}><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" /></svg></a><a href="https://www.instagram.com/aladdin.com.eg" target="_blank" rel="noopener noreferrer" aria-label="Instagram" style={{"flex": "none", "width": "44px", "height": "44px", "borderRadius": "12px", "border": "1px solid var(--lb-sand)", "background": "var(--lb-surface)", "display": "flex", "alignItems": "center", "justifyContent": "center"}}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--lb-ink)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{"flex": "none"}}><rect x="2" y="2" width="20" height="20" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M17.5 6.5h.01" /></svg></a><a href="https://www.tiktok.com/@aladdin.com.eg?is_from_webapp=1&sender_device=pc" target="_blank" rel="noopener noreferrer" aria-label="TikTok" style={{"flex": "none", "width": "44px", "height": "44px", "borderRadius": "12px", "border": "1px solid var(--lb-sand)", "background": "var(--lb-surface)", "display": "flex", "alignItems": "center", "justifyContent": "center"}}><svg width="22" height="22" viewBox="0 0 24 24" fill="var(--lb-ink)" aria-hidden="true" style={{"flex": "none"}}><path d="M16.6 5.8A4.3 4.3 0 0 1 15.5 3h-3.1v12.4a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.7a5.7 5.7 0 1 0 4.9 5.7V9.2a7.3 7.3 0 0 0 4.2 1.3V7.4a4.3 4.3 0 0 1-3.1-1.6z" /></svg></a></div></div>
<LandingBrandLegalBar stacked locale={locale} />
</footer>
  );
}

