"use client";

import { Card } from "@/components/ui/primitives";
import { useI18n } from "@/lib/i18n/context";
import { formatDateTime } from "@/lib/ui/format";
import { restorePlansAction, unpublishPlansAction, type PlansResult } from "@/server/actions/plans";
import type { PlansState } from "./editor";
import { ReasonDialog } from "./reason-dialog";

export function HistoryTab({ state, canManage, dirty, onResult }: { state: PlansState; canManage: boolean; dirty: boolean; onResult: (result: PlansResult) => void }) {
  const { t, locale } = useI18n();
  return (
    <Card>
      {state.versions.length === 0 ? <p className="text-body text-fg-muted">{t("plans.noVersions")}</p> : null}
      <ul className="flex flex-col gap-sm">
        {state.versions.map((v) => (
          <li key={v.number} className="flex flex-wrap items-center gap-md text-body text-fg">
            <span>{`${t("plans.version", { number: v.number })} · ${formatDateTime(v.publishedAt, locale)}`}</span>
            {canManage ? (
              // restoring replaces the draft, so unsaved edits are saved (or reloaded away) first
              <ReasonDialog trigger={t("plans.restore")} disabled={dirty} run={(reason) => restorePlansAction(v.number, state.draftVersion, reason)} onResult={onResult} />
            ) : null}
          </li>
        ))}
      </ul>
      {canManage && state.published ? (
        <div className="mt-md">
          <ReasonDialog trigger={t("plans.unpublish")} variant="danger" run={(reason) => unpublishPlansAction(reason)} onResult={onResult} />
        </div>
      ) : null}
      <ul className="mt-md flex flex-col gap-xs text-label text-fg-muted">
        {state.events.map((e, i) => <li key={i}>{`${formatDateTime(e.at, locale)} · ${t(`plans.events.${e.action}`)}${e.number ? ` ${e.number}` : ""} · ${e.reason}`}</li>)}
      </ul>
    </Card>
  );
}
