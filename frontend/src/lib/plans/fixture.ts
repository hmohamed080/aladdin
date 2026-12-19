import type { PlansDocument } from "./schema";

const l = (ar: string, en = "") => ({ ar, en });
const yes = (limit: number | null = null) => ({ included: true, limit });
const no = { included: false, limit: null };

/** A small valid document for tests and previews. Not the published content: that lives in the database. */
export const plansFixture: PlansDocument = {
  schema: 1,
  page: {
    title: l("اختر الباقة المناسبة لنشاطك", "Choose your plan"),
    subtitle: l("خطط مرنة تناسب احتياجاتك.", "Flexible plans."),
    tableTitle: l("تفاصيل الباقات", "Plan details"),
    faqTitle: l("الأسئلة الشائعة", "Frequently asked questions"),
    faq: [{ q: l("هل أقدر أبدأ مجانًا؟", "Can I start for free?"), a: l("أيوه.", "Yes.") }],
    cta: {
      title: l("ابدأ الآن مع علاء الدين", "Start today"),
      body: l("اعرض منتجاتك.", "Show your products."),
      primary: l("ابدأ مجانًا", "Start for free"),
      secondary: l("تواصل معنا", "Contact us"),
    },
  },
  plans: [
    { key: "free", name: "Aladdin Free", status: "available", icon: "box", bullets: [l("عرض حتى 10 منتجات")] },
    { key: "plus", name: "Aladdin Plus", status: "coming_soon", icon: "layers", bullets: [l("منتجات أكثر")] },
    { key: "old", name: "Aladdin Old", status: "hidden", icon: "gem", bullets: [] },
  ],
  groups: [
    {
      key: "products",
      title: l("المنتجات", "Products"),
      icon: "box",
      features: [
        { key: "product_count", title: l("عدد المنتجات المعروضة", "Products listed"), type: "limit", values: { free: yes(10), plus: yes(), old: yes(5) } },
        { key: "product_images", title: l("صور متعددة لكل منتج", "Multiple photos"), type: "check", values: { free: no, plus: yes() } },
      ],
    },
    {
      key: "reports",
      title: l("التقارير"),
      icon: "chart",
      features: [{ key: "sales_reports", title: l("تقارير المبيعات"), type: "check", values: { plus: yes() } }],
    },
  ],
};
