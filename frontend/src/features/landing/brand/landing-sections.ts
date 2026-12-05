import type { AudienceSlug } from "@/lib/taxonomy/audiences";
import type { IconName } from "./landing-brand-content";

/**
 * CONTENT MODEL for the public landing page (Change Proposal §03–§09, §13).
 *
 * Everything the visitor reads or sees in the hero accordion, the audience cards and the five audience pages is plain,
 * JSON-serialisable data typed here. The defaults below are what ships today; the dynamic-content layer
 * (`lib/site-content`, migration `site_pages`) stores a published override of the SAME shapes per section, so moving a
 * section to the admin builder never requires changing a component.
 */
export type HeroPanel = {
  id: string;
  /** Short title shown on the collapsed panel. */
  title: string;
  /** Headline shown when the panel is open. */
  headline: string;
  body: string;
  cta: { label: string; href: string };
  image: { src: string; alt: string };
};

export type HeroAccordionContent = {
  label: string;
  autoplay: boolean;
  /** Milliseconds each panel stays open while autoplay runs. */
  autoplayMs: number;
  /** Hover opens a panel only after this delay (ms), so passing the pointer across the strip does not flicker. */
  hoverDelayMs: number;
  pause: string;
  play: string;
  /** Clicking the open panel closes it, leaving every panel collapsed. */
  collapsible: boolean;
  /** Index of the panel open on load. */
  startIndex: number;
  /** `auto` = horizontal on wide screens and stacked headers on phones; the others force one layout. */
  layout: "auto" | "horizontal" | "vertical";
  /** Images drift with the pointer inside the open panel (mouse only; off under reduced motion). */
  pointerMotion: boolean;
  /** Corner radius of a panel and the gap between panels, in px. */
  radius: number;
  gap: number;
  panels: HeroPanel[];
};

export type AudienceCardContent = { slug: AudienceSlug; icon: IconName; img: string; title: string; body: string };

export type AudiencePageContent = {
  slug: AudienceSlug;
  title: string;
  intro: string;
  img: string;
  whoFor: string;
  need: string;
  gets: string;
  benefits: { title: string; body: string }[];
  pathTitle: string;
  how: { title: string; body: string }[];
  features: { title: string; body: string }[];
  faq: [string, string][];
  cta: string;
  /** Extra section named in the proposal for this page (verification, ratings, sales team, ...). */
  extra: { title: string; body: string; points: string[] };
};

export const HERO_ACCORDION: HeroAccordionContent = {
  label: "أقسام منصة علاء الدين",
  autoplay: true,
  autoplayMs: 6000,
  hoverDelayMs: 180,
  pause: "إيقاف التشغيل التلقائي",
  play: "تشغيل تلقائي",
  collapsible: false,
  startIndex: 0,
  layout: "auto",
  pointerMotion: true,
  radius: 32,
  gap: 8,
  panels: [
    { id: "marketplace", title: "سوق المنتجات", headline: "كل ما تحتاجه لتشطيب مساحتك", body: "خامات وديكورات من بائعين موثوقين، بأسعار واضحة بالجنيه المصري.", cta: { label: "تسوّق المنتجات", href: "/market" }, image: { src: "/landing-brand/room.jpg", alt: "غرفة معيشة مكتملة التشطيب" } },
    { id: "directory", title: "دليل الشركات", headline: "معارض وشركات موثوقة في مكان واحد", body: "اعثر على المعارض والمصنّعين والموردين وقارن بينهم قبل أن تتواصل.", cta: { label: "تصفح الدليل", href: "#roles" }, image: { src: "/landing-brand/role_company.jpg", alt: "معرض خامات وديكور" } },
    { id: "professionals", title: "المحترفون", headline: "مصممون ومهندسون ومقاولون وحِرفيون", body: "تعرّف على أصحاب الخبرة، وشاهد أعمالهم السابقة، وتواصل معهم مباشرة.", cta: { label: "اعرف المحترفين", href: "/for/professionals" }, image: { src: "/landing-brand/role_design.jpg", alt: "مصمم يراجع مخططات مشروع" } },
    { id: "tools", title: "أدوات ذكية", headline: "بحث ومقارنة وطلبات عروض أسعار", body: "قارن المنتجات والأسعار واطلب عروضًا مخصصة دون وسيط.", cta: { label: "اكتشف الأدوات", href: "#services" }, image: { src: "/landing-brand/devices.jpg", alt: "المنصة على اللابتوب والموبايل" } },
    { id: "join", title: "انضم إلى علاء الدين", headline: "أنشئ حسابك وابدأ مشروعك", body: "سجّل كفرد أو شركة أو محترف في دقائق، واختر الصفحة التي تناسبك.", cta: { label: "ابدأ الآن", href: "#roles" }, image: { src: "/landing-brand/cta.jpg", alt: "فريق يبدأ مشروع تشطيب" } },
  ],
};

export const AUDIENCE_CARDS: AudienceCardContent[] = [
  { slug: "individuals", icon: "home", img: "role_home", title: "الأفراد وأصحاب المشاريع", body: "اكتشف المنتجات، واستلهم الأفكار، وتواصل مع أفضل الشركات والمحترفين لتنفيذ مشروعك." },
  { slug: "companies", icon: "building", img: "role_company", title: "الشركات", body: "المصنّعون والمستوردون: اعرض خطوط إنتاجك أمام سوق التشطيبات كله ووسّع شبكة التوزيع." },
  { slug: "showrooms", icon: "bag", img: "room", title: "المعارض والموردون", body: "اعرض منتجاتك وخدماتك للعملاء، واستقبل الطلبات ووسّع نطاق وصولك في السوق." },
  { slug: "designers-engineers", icon: "compass", img: "role_design", title: "المصممون والمهندسون", body: "اعثر على أحدث الخامات والمنتجات، وتواصل مع موردين موثوقين لتنفيذ تصاميمك باحترافية." },
  { slug: "professionals", icon: "wrench", img: "role_tech", title: "الفنيون والمقاولون", body: "اكتشف فرص عمل ومشاريع جديدة، وتواصل مباشرة مع العملاء والشركات في مجالك." },
];

export const AUDIENCE_PAGES: Record<AudienceSlug, AudiencePageContent> = {
  individuals: {
    slug: "individuals",
    title: "الأفراد وأصحاب المشاريع",
    intro: "اكتشف المنتجات واستلهم الأفكار، وتواصل مع شركات ومحترفين موثوقين لتنفيذ مشروعك.",
    img: "role_home",
    whoFor: "أصحاب المنازل ومشاريع التشطيب.",
    need: "اختيار الخامات بثقة، والعثور على من يركّبها.",
    gets: "تصفح المنتجات، دليل الشركات، المحترفون، ومقارنة الأسعار.",
    benefits: [
      { title: "اختيار بثقة", body: "منتجات وأسعار واضحة من بائعين موثّقين." },
      { title: "تواصل مباشر", body: "راسل الشركة أو المحترف واطلب عرض سعر من حسابك." },
      { title: "كل شيء في مكان واحد", body: "من البحث إلى التنفيذ دون الحاجة إلى وسيط." },
    ],
    pathTitle: "حساب شخصي",
    how: [
      { title: "أنشئ حسابك", body: "سجّل بحساب شخصي في دقائق." },
      { title: "اكتشف وتواصل", body: "تصفح المنتجات والمعارض والمحترفين وراسلهم." },
      { title: "نفّذ مشروعك", body: "قارن العروض واختر الأنسب وابدأ التنفيذ." },
    ],
    features: [
      { title: "منتجات مميزة وتصنيفات", body: "ابدأ من أقسام الخامات والديكور الأكثر طلبًا." },
      { title: "معارض ومحترفون موثّقون", body: "ابحث بالموقع والتخصص وشاهد التوثيق." },
      { title: "مقارنة الأسعار", body: "قارن بين العروض قبل أن تقرر." },
    ],
    faq: [
      ["هل التسجيل مجاني؟", "نعم، إنشاء الحساب الشخصي مجاني."],
      ["كيف أتواصل مع شركة أو محترف؟", "من صفحة المنتج أو الشركة يمكنك مراسلتهم وطلب عرض سعر، وتتابع الرد من حسابك."],
      ["هل أستطيع الشراء من المنصة؟", "تسوّق المنتجات المتاحة في سوق المنتجات، وتظهر الأسعار بالجنيه المصري."],
    ],
    cta: "أنشئ حسابك",
    extra: { title: "العثور على معارض ومحترفين موثّقين", body: "نعرض لك شارة التوثيق والتقييمات حتى تختار بوضوح.", points: ["شارة التوثيق على الملفات المعتمدة", "تقييمات وصور أعمال منفذة", "البحث بالمنطقة والتخصص"] },
  },
  companies: {
    slug: "companies",
    title: "الشركات: المصنّعون والمستوردون",
    intro: "اعرض خطوط إنتاجك أمام سوق التشطيبات كله، وتواصل مع المعارض والموردين ومشتري المشاريع.",
    img: "role_company",
    whoFor: "المصنّعون والمستوردون.",
    need: "ملف علامة تجارية وكتالوج منتجات وشركاء توزيع.",
    gets: "ملف شركة، كتالوج، طلبات عروض أسعار، ووصول أوسع.",
    benefits: [
      { title: "ملف شركة موثّق", body: "قدّم علامتك وأصنافك بصورة احترافية." },
      { title: "كتالوج منتجات", body: "انشر المنتجات والتوافر ليراها الموزّعون والمشترون." },
      { title: "طلبات عروض أسعار", body: "استقبل طلبات التسعير ومتابعتها من حساب واحد." },
    ],
    pathTitle: "مصنّع أم مستورد؟ اختر مسارك",
    how: [
      { title: "سجّل شركتك", body: "اختر مصنّع أو مستورد وأنشئ ملف الشركة." },
      { title: "انشر الكتالوج", body: "أضف المنتجات بصورها ومواصفاتها وأسعارها." },
      { title: "أدر فريق المبيعات", body: "ادعُ أعضاء فريق المبيعات لمتابعة الاستفسارات." },
    ],
    features: [
      { title: "نشر الكتالوج وإدارة فريق المبيعات", body: "الفريق أعضاء داخل حساب شركتك وليس حسابات منفصلة." },
      { title: "الوصول إلى الموزّعين", body: "المعارض والموردون يجدون منتجاتك بالبحث." },
      { title: "طلبات عروض الأسعار", body: "استقبل الطلبات وردّ عليها بعروضك." },
    ],
    faq: [
      ["ما الفرق بين المصنّع والمستورد؟", "المصنّع ينتج الخامات، والمستورد يُدخلها إلى السوق، ولكل منهما ملف ومسار تسجيل."],
      ["كيف يعمل فريق المبيعات؟", "تدعو الشركة أعضاء فريقها إلى حسابها لمتابعة الاستفسارات."],
      ["ما المستندات المطلوبة للتوثيق؟", "تُحدَّد في خطوة توثيق النشاط بعد التسجيل، وتظهر لك قائمة المطلوب هناك."],
    ],
    cta: "سجّل شركتك",
    extra: { title: "التوثيق والمستندات المطلوبة", body: "التوثيق يمنح شركتك شارة ثقة ويفتح مزايا إضافية.", points: ["بيانات النشاط التجاري", "مستندات الترخيص", "مراجعة من فريق المنصة قبل ظهور الشارة"] },
  },
  showrooms: {
    slug: "showrooms",
    title: "المعارض والموردون",
    intro: "اعرض منتجاتك وخدماتك أمام العملاء، واستقبل الطلبات، ووسّع نطاق وصولك في السوق.",
    img: "room",
    whoFor: "المعارض والموردون.",
    need: "واجهة متجر وموقع وعروض، أو طلبات كميات وعروض أسعار.",
    gets: "واجهة موثّقة، منتجات في سوق المنتجات، حملات واستفسارات.",
    benefits: [
      { title: "واجهة متجر موثّقة", body: "ملف معرضك أو شركتك بموقعه وساعات عمله." },
      { title: "منتجات في السوق", body: "اعرض منتجاتك وأسعارك بالجنيه المصري." },
      { title: "حملات وعروض", body: "أطلق العروض والعروض السريعة لتجذب المشترين." },
    ],
    pathTitle: "معرض أم مورّد؟ اختر مسارك",
    how: [
      { title: "افتح واجهتك", body: "سجّل كمعرض أو مورّد وأكمل بيانات النشاط." },
      { title: "أضف المنتجات والعروض", body: "ارفع المنتجات وحدّد الأسعار والعروض." },
      { title: "استقبل الطلبات", body: "تابع الطلبات والاستفسارات مع فريق مبيعاتك." },
    ],
    features: [
      { title: "قوائم المنتجات والعروض والعروض السريعة", body: "أدر كل ما يظهر للمشترين من لوحة واحدة." },
      { title: "فريق مبيعات داخل حسابك", body: "ادعُ أعضاء الفريق لمعالجة الطلبات." },
      { title: "طلبات الجملة وعروض الأسعار", body: "الموردون يستقبلون طلبات الكميات الكبيرة." },
    ],
    faq: [
      ["ما شارة المعرض الموثّق؟", "تظهر بعد مراجعة بيانات النشاط ومستنداته، وتزيد ثقة المشترين."],
      ["كيف أضيف فريق المبيعات؟", "تدعو الأعضاء إلى حساب المعرض أو المورّد بدعوة، ويعملون ضمن صلاحيات تحددها."],
      ["هل يمكنني تحديد أسعار وعروض؟", "نعم، تضيف المنتجات بأسعارها وتدير العروض من لوحتك."],
    ],
    cta: "افتح واجهتك",
    extra: { title: "التوثيق وشارة المعرض الموثّق", body: "المعارض الموثّقة تظهر بشارة ثقة أمام العملاء.", points: ["مراجعة بيانات النشاط", "ظهور الشارة بعد الاعتماد", "أولوية في نتائج البحث للموثّقين"] },
  },
  "designers-engineers": {
    slug: "designers-engineers",
    title: "المصممون والمهندسون",
    intro: "اعثر على أحدث الخامات والمنتجات، وتعاون مع موردين موثوقين لتنفيذ تصاميمك باحترافية.",
    img: "role_design",
    whoFor: "المهندسون والمصممون.",
    need: "تحديد الخامات والحصول عليها من مصادر موثوقة، وعرض الأعمال السابقة.",
    gets: "معرض أعمال، بحث في الخامات، جهات اتصال الموردين وطلبات العملاء.",
    benefits: [
      { title: "ملف مهني ومعرض أعمال", body: "اعرض مشاريعك المنفذة بصورها." },
      { title: "بحث ومقارنة الخامات", body: "قارن المواصفات والأسعار قبل التحديد." },
      { title: "موردون وعملاء", body: "تواصل مع الموردين واستقبل طلبات العملاء." },
    ],
    pathTitle: "حساب مهندس",
    how: [
      { title: "أنشئ ملفك المهني", body: "سجّل كمهندس وأضف تخصصك." },
      { title: "ابحث وقارن", body: "ابحث عن الخامات وقارن بين الموردين." },
      { title: "اعمل مع الموردين والعملاء", body: "تواصل واستقبل الطلبات من حسابك." },
    ],
    features: [
      { title: "بناء الملف المهني ومعرض الأعمال", body: "اعرض أعمالك السابقة لتكسب ثقة العملاء." },
      { title: "البحث في الخامات ومقارنتها", body: "قارن بين المنتجات والعلامات التجارية." },
      { title: "العمل مع الموردين والعملاء", body: "اطلب عروضًا من الموردين وتلقَّ طلبات العملاء." },
    ],
    faq: [
      ["هل هناك حساب خاص بالمصممين؟", "لا. حساب المهندس هو حساب المصممين والمهندسين معًا، ويسجّل به كل منهما."],
      ["هل يمكنني عرض أعمالي؟", "نعم، يضم الملف المهني معرضًا لأعمالك السابقة."],
      ["هل التسجيل متاح الآن؟", "يفتح تسجيل المهندسين قريبًا، وستظهر لك الخيارات المتاحة عند إنشاء الحساب."],
    ],
    cta: "أنشئ ملفك",
    extra: { title: "العمل مع الموردين والعملاء", body: "تواصل مع من يلزمك من الموردين وتلقَّ طلبات العملاء.", points: ["جهات اتصال الموردين", "طلبات العملاء", "عروض الأسعار"] },
  },
  professionals: {
    slug: "professionals",
    title: "الفنيون والمقاولون",
    intro: "اكتشف فرص عمل ومشاريع جديدة، وتواصل مباشرة مع العملاء والشركات في مجالك.",
    img: "role_tech",
    whoFor: "المقاولون والحِرفيون والفنيون.",
    need: "فرص مشاريع وخامات وسجل أعمال، أو وظائف قريبة وملف بسيط على الموبايل.",
    gets: "فرص عمل وتواصل مباشر مع العملاء والشركات.",
    benefits: [
      { title: "فرص عمل ومشاريع", body: "طلبات مناسبة لمجالك ومنطقتك." },
      { title: "تواصل مباشر", body: "تحدّث مع العملاء والشركات دون وسيط." },
      { title: "ثقة وسمعة", body: "توثيق وتقييمات وصور أعمال منفذة." },
    ],
    pathTitle: "مقاول أم حِرفي؟ اختر مسارك",
    how: [
      { title: "سجّل حسابك", body: "اختر مقاول أو حِرفي/فني وأكمل بياناتك." },
      { title: "استقبل الطلبات", body: "تصلك طلبات العمل ويمكنك الرد عليها." },
      { title: "ابنِ سمعتك", body: "اجمع التقييمات وصور الأعمال المنفذة." },
    ],
    features: [
      { title: "استقبال طلبات العمل والرد عليها", body: "تابع الطلبات من هاتفك." },
      { title: "التوثيق والتقييمات", body: "الملف الموثّق وتقييمات العملاء تزيد فرصك." },
      { title: "ملف بسيط على الموبايل", body: "مصمم للحِرفيين على الهاتف." },
    ],
    faq: [
      ["ما الفرق بين المقاول والحِرفي؟", "المقاول ينفذ المشروع كاملًا، والحِرفي ينفذ حرفة بعينها."],
      ["كيف أثبت جودة عملي؟", "بالتوثيق والتقييمات وصور الأعمال المنفذة."],
      ["هل التسجيل متاح الآن؟", "تسجيل الحِرفيين متاح، وتسجيل المقاولين يفتح قريبًا."],
    ],
    cta: "انضم كمحترف",
    extra: { title: "التوثيق والتقييمات", body: "الثقة أساس الحصول على فرص أكثر.", points: ["توثيق الهوية والنشاط", "تقييمات العملاء", "صور الأعمال المنفذة"] },
  },
};
