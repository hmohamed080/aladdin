"use client";

import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/controls";
import { Card } from "@/components/ui/primitives";
import { useI18n } from "@/lib/i18n/context";
import { plansDocumentSchema, type PlansDocument } from "@/lib/plans/schema";
import { publishPlansAction, savePlansDraftAction, type PlansResult } from "@/server/actions/plans";
import { FeaturesTab, type BadLimits } from "./features-tab";
import { HistoryTab } from "./history-tab";
import { PlansTab } from "./plans-tab";
import { PreviewDialog } from "./preview-dialog";
import { ReasonDialog } from "./reason-dialog";
import { TextsTab } from "./texts-tab";

export type PlansState = {
  draftVersion: number;
  draft: PlansDocument;
  published: { number: number; publishedAt: string } | null;
  versions: { number: number; publishedAt: string }[];
  events: { at: string; action: string; number: number | null; reason: string }[];
};

const TABS = ["plans", "features", "texts", "history"] as const;

/** Deep equality that ignores key order: the database returns object keys in its own order. */
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => same((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

/** Draft → preview → publish for the plans page. The server actions validate and the database decides. */
export function PlansEditor({ state, canManage }: { state: PlansState; canManage: boolean }) {
  const { t } = useI18n();
  const [doc, setDoc] = useState(state.draft);
  const [server, setServer] = useState(state.draft);
  const [sent, setSent] = useState<PlansDocument | null>(null);
  const [bad, setBad] = useState<BadLimits>({});
  const [tab, setTab] = useState<(typeof TABS)[number]>("plans");
  const [preview, setPreview] = useState(false);
  const [result, setResult] = useState<PlansResult | null>(null);
  const [pending, start] = useTransition();

  // the draft changed on the server (a save or a restore): show it, unless it is what we just sent and typed on since
  if (!same(server, state.draft)) {
    setServer(state.draft);
    if (!sent || !same(sent, state.draft)) {
      setDoc(state.draft);
      setBad({});
    }
    setSent(null);
  }

  // a wrong limit of a feature or plan that was deleted or switched off since is forgotten
  const features = doc.groups.flatMap((g) => g.features);
  const wrongLimits = Object.keys(bad).filter((id) => {
    const [featureKey, planKey] = id.split("|");
    const feature = features.find((f) => f.key === featureKey);
    return feature?.type === "limit" && feature.values[planKey!]?.included !== false && doc.plans.some((p) => p.key === planKey);
  }).length;
  const dirty = wrongLimits > 0 || !same(doc, state.draft);
  const valid = wrongLimits === 0 && plansDocumentSchema.safeParse(doc).success;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const edit = (next: PlansDocument) => {
    setDoc(next);
    setResult(null);
  };
  const save = () =>
    start(async () => {
      setSent(doc);
      setResult(await savePlansDraftAction(doc, state.draftVersion));
    });

  return (
    <div className="flex flex-col gap-md">
      <Card>
        <p className="text-body text-fg">
          {state.published ? t("plans.publishedVersion", { number: state.published.number }) : t("plans.notPublished")}
          {dirty ? ` · ${t("plans.unsaved")}` : ""}
        </p>
        <p className="mt-xs text-label text-fg-muted">{t("plans.note")}</p>
        <div className="mt-md flex flex-wrap items-center gap-sm">
          {canManage ? <Button type="button" size="sm" onClick={save} disabled={pending || !dirty || !valid}>{t("plans.save")}</Button> : null}
          <Button type="button" size="sm" variant="outline" onClick={() => setPreview(true)}>{t("plans.preview")}</Button>
          {canManage ? (
            <ReasonDialog trigger={t("plans.publish")} variant="accent" disabled={pending || dirty} run={(reason) => publishPlansAction(state.draftVersion, reason)} onResult={setResult} />
          ) : null}
          {canManage && dirty ? <span className="text-label text-fg-muted">{t("plans.saveFirst")}</span> : null}
        </div>
        {result ? (
          <div role="status" className={result.ok ? "mt-md text-body text-success" : "mt-md text-body text-danger"}>
            <p>{t(result.code)}</p>
            {result.issues?.map((issue) => <p key={issue.path} dir="ltr">{issue.path}</p>)}
          </div>
        ) : null}
      </Card>

      <div role="tablist" className="flex flex-wrap gap-sm">
        {TABS.map((name) => (
          <Button key={name} type="button" role="tab" size="sm" variant={tab === name ? "primary" : "ghost"} aria-selected={tab === name} onClick={() => setTab(name)}>
            {t(`plans.tabs.${name}`)}
          </Button>
        ))}
      </div>

      {tab === "history" ? (
        <HistoryTab state={state} canManage={canManage} dirty={dirty} onResult={setResult} />
      ) : (
        <fieldset disabled={!canManage} className="min-w-0">
          {tab === "plans" ? <PlansTab doc={doc} edit={edit} /> : null}
          {tab === "features" ? <FeaturesTab doc={doc} edit={edit} bad={bad} setBad={setBad} /> : null}
          {tab === "texts" ? <TextsTab doc={doc} edit={edit} /> : null}
        </fieldset>
      )}

      {preview ? <PreviewDialog doc={doc} onClose={() => setPreview(false)} /> : null}
    </div>
  );
}
