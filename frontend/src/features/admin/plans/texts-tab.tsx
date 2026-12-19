"use client";

import { Card } from "@/components/ui/primitives";
import { useI18n } from "@/lib/i18n/context";
import type { PlansDocument } from "@/lib/plans/schema";
import { move } from "./editor-state";
import { AddButton, LField, RowControls } from "./fields";

export function TextsTab({ doc, edit }: { doc: PlansDocument; edit: (next: PlansDocument) => void }) {
  const { t } = useI18n();
  const { page } = doc;
  const patch = (change: Partial<PlansDocument["page"]>) => edit({ ...doc, page: { ...page, ...change } });
  const faqName = (i: number) => `${t("plans.question")} ${i + 1}`;

  return (
    <div className="flex flex-col gap-md">
      <Card>
        <div className="flex flex-col gap-sm">
          <LField label={t("plans.pageTitle")} value={page.title} onChange={(title) => patch({ title })} />
          <LField label={t("plans.pageSubtitle")} value={page.subtitle} onChange={(subtitle) => patch({ subtitle })} />
          <LField label={t("plans.tableTitle")} value={page.tableTitle} onChange={(tableTitle) => patch({ tableTitle })} />
          <LField label={t("plans.faqTitle")} value={page.faqTitle} onChange={(faqTitle) => patch({ faqTitle })} />
        </div>
      </Card>
      {page.faq.map((item, i) => (
        <Card key={i}>
          <div className="flex flex-col gap-sm">
            <div className="self-end">
              <RowControls name={faqName(i)} first={i === 0} last={i === page.faq.length - 1} onMove={(delta) => patch({ faq: move(page.faq, i, delta) })} onDelete={() => patch({ faq: page.faq.filter((_, j) => j !== i) })} />
            </div>
            <LField label={faqName(i)} value={item.q} onChange={(q) => patch({ faq: page.faq.map((x, j) => (j === i ? { ...x, q } : x)) })} />
            <LField label={`${t("plans.answer")} ${i + 1}`} value={item.a} onChange={(a) => patch({ faq: page.faq.map((x, j) => (j === i ? { ...x, a } : x)) })} />
          </div>
        </Card>
      ))}
      <AddButton disabled={page.faq.length >= 20} onClick={() => patch({ faq: [...page.faq, { q: { ar: "", en: "" }, a: { ar: "", en: "" } }] })}>{t("plans.addQuestion")}</AddButton>
      <Card>
        <div className="flex flex-col gap-sm">
          {([["ctaTitle", "title"], ["ctaBody", "body"], ["ctaPrimary", "primary"], ["ctaSecondary", "secondary"]] as const).map(([label, field]) => (
            <LField key={field} label={t(`plans.${label}`)} value={page.cta[field]} onChange={(value) => patch({ cta: { ...page.cta, [field]: value } })} />
          ))}
        </div>
      </Card>
    </div>
  );
}
