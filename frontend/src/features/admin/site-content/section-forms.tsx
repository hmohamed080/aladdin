"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/controls";
import { RedoIcon, UndoIcon } from "@/components/ui/icons";
import { Card, SectionTitle } from "@/components/ui/primitives";
import { useI18n } from "@/lib/i18n/context";
import type { PageContent } from "@/lib/site-content/schema";
import { ContentField, type Category } from "./fields";
import { redo, undo, type History } from "./history";
import { editableFields, setData, typeOf } from "./sections";

type Props = {
  history: History<PageContent>;
  setHistory: (update: (h: History<PageContent>) => History<PageContent>) => void;
  edit: (next: PageContent, key?: string) => void;
  canManage: boolean;
  categories: Category[];
  /** the page as visitors will see it once published, with the saved draft */
  previewHref: string;
  toolbar: ReactNode;
};

/**
 * The landing and audience pages: every section as a form (they have a fixed layout, so there is nothing to re-order),
 * with undo and redo and a link to the saved draft on the real page.
 */
export function SectionForms({ history, setHistory, edit, canManage, categories, previewHref, toolbar }: Props) {
  const { t } = useI18n();
  const content = history.present;
  return (
    <div className="flex flex-col gap-md" data-testid="site-section-forms">
      <Card>
        <div className="flex flex-wrap items-center gap-sm">
          {canManage ? (
            <>
              <Button size="sm" variant="outline" disabled={history.past.length === 0} onClick={() => setHistory(undo)}><UndoIcon size={16} />{t("siteContent.undo")}</Button>
              <Button size="sm" variant="outline" disabled={history.future.length === 0} onClick={() => setHistory(redo)}><RedoIcon size={16} />{t("siteContent.redo")}</Button>
            </>
          ) : null}
          <a className="text-label text-fg underline" href={previewHref} target="_blank" rel="noreferrer">{t("siteContent.openPreview")}</a>
          <div className="ms-auto flex flex-wrap items-center gap-sm">{toolbar}</div>
        </div>
      </Card>
      {content.sections.map((section) => (
        <Card key={section.id}>
          <SectionTitle>{t(`siteContent.section.${typeOf(section)}`)}</SectionTitle>
          <div className="mt-md flex flex-col gap-md">
            {editableFields(section).map(([name, value]) => (
              <ContentField
                key={name}
                name={name}
                value={value}
                categories={categories}
                disabled={!canManage}
                onChange={(next) => edit(setData(content, section.id, { ...(section.data as Record<string, unknown>), [name]: next }), `${section.id}.${name}`)}
              />
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}
