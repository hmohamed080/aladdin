/**
 * The five landing-page audiences (Change Proposal §04) and how each maps onto the canonical registration choices.
 *
 * This is a PRESENTATION grouping only. It adds no account type and changes nothing in the database: every `choiceKey`
 * below is an existing key of `REGISTRATION_ORDER` in `accounts.ts`. Sign-up still ignores a choice that is "coming
 * soon" (see `app/auth/sign-up/page.tsx`), so `audienceSignUpHref` is safe to hand out for every audience.
 */
import { CHOICES_BY_KEY } from "@/lib/onboarding/account-types";

export const AUDIENCE_SLUGS = ["individuals", "companies", "showrooms", "designers-engineers", "professionals"] as const;
export type AudienceSlug = (typeof AUDIENCE_SLUGS)[number];

export type AudienceAccount = {
  /** Registration choice key (`?type=` on `/auth/sign-up`). */
  choiceKey: string;
  title: string;
  body: string;
};

export type AudienceDef = {
  slug: AudienceSlug;
  /** Account types the audience groups, in the order the "choose your path" step offers them. */
  accounts: readonly AudienceAccount[];
};

export const AUDIENCES: Record<AudienceSlug, AudienceDef> = {
  individuals: {
    slug: "individuals",
    accounts: [{ choiceKey: "end_consumer", title: "حساب شخصي", body: "لأصحاب المنازل والمشاريع الذين يبحثون عن منتجات ومحترفين." }],
  },
  companies: {
    slug: "companies",
    accounts: [
      { choiceKey: "manufacturer", title: "مصنّع", body: "ينتج الخامات. يحتاج ملف علامة، وكتالوج منتجات، وشركاء توزيع." },
      { choiceKey: "importer", title: "مستورد", body: "يُدخل الخامات إلى السوق. يحتاج عرض الأصناف والتوافر والوصول إلى الموزّعين." },
    ],
  },
  showrooms: {
    slug: "showrooms",
    accounts: [
      { choiceKey: "showroom_dealer", title: "معرض", body: "يعرض ويبيع للزوار. يحتاج واجهة متجر وموقعًا وعروضًا." },
      { choiceKey: "supplier", title: "مورّد", body: "يورّد الخامات بالجملة. يحتاج طلبات كميات وعروض أسعار." },
    ],
  },
  "designers-engineers": {
    slug: "designers-engineers",
    accounts: [{ choiceKey: "engineer", title: "مهندس / مصمم", body: "يحدد الخامات ويستوردها من مصادر موثوقة ويعرض أعماله السابقة." }],
  },
  professionals: {
    slug: "professionals",
    accounts: [
      { choiceKey: "contractor", title: "مقاول", body: "ينفذ المشروع كاملًا. يحتاج فرص مشاريع وخامات وسجل أعمال." },
      { choiceKey: "installer_technician", title: "حِرفي / فني", body: "ينفذ حرفة بعينها. يحتاج فرص عمل قريبة وملفًا بسيطًا على الموبايل." },
    ],
  },
};

export function isAudienceSlug(value: string): value is AudienceSlug {
  return (AUDIENCE_SLUGS as readonly string[]).includes(value);
}

/** `/auth/sign-up` with the account type preselected; `next` is never set here. */
export function signUpHref(choiceKey?: string): string {
  return choiceKey ? `/auth/sign-up?type=${encodeURIComponent(choiceKey)}` : "/auth/sign-up";
}

/** The path a visitor takes from an audience page: the first account the audience offers. */
export function audienceSignUpHref(slug: AudienceSlug): string {
  return signUpHref(AUDIENCES[slug].accounts[0]?.choiceKey);
}

/** True when registration for this choice is not open yet (sign-up ignores the preselection and shows its own list). */
export function isChoiceComingSoon(choiceKey: string): boolean {
  return CHOICES_BY_KEY[choiceKey]?.comingSoon === true;
}
