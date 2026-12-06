"use client";

import { Button } from "@/components/ui/controls";
import { PlusIcon } from "@/components/ui/icons";
import { useI18n } from "@/lib/i18n/context";
import type { PageContent } from "@/lib/site-content/schema";
import { addPreset, applyTemplate, availablePresets, TEMPLATES } from "./presets";

/** Ready-made sections to add and whole-page layouts to apply; both land in the draft as one undo step. */
export function TemplatesPanel({ content, selected, edit, onAdded }: { content: PageContent; selected: string | null; edit: (next: PageContent) => void; onAdded: (id: string | null) => void }) {
  const { t } = useI18n();
  const presets = availablePresets(content, new Date());
  return (
    <div className="mt-md flex flex-col gap-md" data-testid="site-templates">
      {presets.length > 0 ? (
        <div className="flex flex-col items-start gap-xs">
          <p className="text-label text-fg-muted">{t("siteContent.presets.title")}</p>
          {presets.map((preset) => (
            <Button key={preset.id} variant="ghost" size="sm" onClick={() => { const next = addPreset(content, preset.id, selected, new Date()); edit(next.content); onAdded(next.id); }}>
              <PlusIcon size={16} />
              {t(`siteContent.presets.${preset.id}`)}
            </Button>
          ))}
        </div>
      ) : null}
      <div className="flex flex-col items-start gap-xs">
        <p className="text-label text-fg-muted">{t("siteContent.templates.title")}</p>
        <p className="text-label text-fg-muted">{t("siteContent.templates.hint")}</p>
        {TEMPLATES.map((template) => (
          <Button key={template.id} variant="outline" size="sm" title={t(`siteContent.templates.${template.id}.about`)} onClick={() => edit(applyTemplate(content, template.id))}>
            {t(`siteContent.templates.${template.id}.name`)}
          </Button>
        ))}
      </div>
    </div>
  );
}
