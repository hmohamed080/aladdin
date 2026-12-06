"use client";

import { useCallback, useMemo, useState, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/controls";
import { MonitorIcon, PlusIcon, RedoIcon, SmartphoneIcon, TabletIcon, UndoIcon } from "@/components/ui/icons";
import { Card, SectionTitle } from "@/components/ui/primitives";
import { DEVICES, type Device } from "@/features/marketplace/home/block-style";
import { useI18n } from "@/lib/i18n/context";
import type { PageContent } from "@/lib/site-content/schema";
import { BlockList, blockName, type BlockActions } from "./block-list";
import { Canvas } from "./canvas";
import { DesignPanel } from "./design-panel";
import { ContentField, type Category } from "./fields";
import { TemplatesPanel } from "./templates-panel";
import { redo, undo, type History } from "./history";
import { addableTypes, addBlock, blockList, cleanContent, duplicateBlock, editableFields, moveBlock, removeBlock, resetStyle, sectionOf, setData, setHidden, setStyle, stepBlock, styleOf, typeOf } from "./sections";

const DEVICE_ICON = { desktop: MonitorIcon, tablet: TabletIcon, mobile: SmartphoneIcon };

type Props = {
  history: History<PageContent>;
  setHistory: (update: (h: History<PageContent>) => History<PageContent>) => void;
  /** records one change; changes with the same key in quick succession are one undo step */
  edit: (next: PageContent, key?: string) => void;
  canManage: boolean;
  categories: Category[];
  /** changes with the saved draft, so the preview reloads */
  previewKey: number;
  toolbar: ReactNode;
};

/** The page's sections on one side, the live page in the middle, the picked section's content and design on the other. */
export function PageBuilder({ history, setHistory, edit, canManage, categories, previewKey, toolbar }: Props) {
  const { t } = useI18n();
  const content = history.present;
  const [picked, setPicked] = useState<string | null>(null);
  const [tab, setTab] = useState<"content" | "design">("content");
  const [device, setDevice] = useState<Device>("desktop");
  const selected = picked && blockList(content).includes(picked) ? picked : null;
  const section = selected ? sectionOf(content, selected) : undefined;
  const page = useMemo(() => cleanContent(content), [content]);
  const select = useCallback((id: string) => setPicked(id), []);
  const addable = canManage ? addableTypes(content, new Date()) : [];

  const actions: BlockActions = {
    move: (id, target) => edit(moveBlock(content, id, target)),
    step: (id, by) => edit(stepBlock(content, id, by)),
    hide: (id, hidden) => edit(setHidden(content, id, hidden)),
    duplicate: (id) => {
      const next = duplicateBlock(content, id);
      edit(next.content);
      setPicked(next.id);
    },
    remove: (id) => {
      edit(removeBlock(content, id));
      setPicked(null);
    },
  };
  const shortcuts = (e: KeyboardEvent) => {
    // a text field keeps its own undo
    if (!canManage || !(e.ctrlKey || e.metaKey) || (e.target as Element).closest("input, textarea")) return;
    const key = e.key.toLowerCase();
    if (key !== "z" && key !== "y") return;
    e.preventDefault();
    setHistory(key === "y" || e.shiftKey ? redo : undo);
  };

  return (
    <div className="flex flex-col gap-md" onKeyDown={shortcuts} data-testid="site-builder">
      <Card>
        <div className="flex flex-wrap items-center gap-sm">
          {canManage ? (
            <>
              <Button size="sm" variant="outline" disabled={history.past.length === 0} onClick={() => setHistory(undo)}><UndoIcon size={16} />{t("siteContent.undo")}</Button>
              <Button size="sm" variant="outline" disabled={history.future.length === 0} onClick={() => setHistory(redo)}><RedoIcon size={16} />{t("siteContent.redo")}</Button>
            </>
          ) : null}
          {DEVICES.map((d) => {
            const DeviceIcon = DEVICE_ICON[d];
            return <Button key={d} size="sm" variant={device === d ? "primary" : "ghost"} aria-pressed={device === d} onClick={() => setDevice(d)}><DeviceIcon size={16} />{t(`siteContent.${d}`)}</Button>;
          })}
          <a className="text-label text-fg underline" href="/market?draft=1" target="_blank" rel="noreferrer">{t("siteContent.openPreview")}</a>
          <div className="ms-auto flex flex-wrap items-center gap-sm">{toolbar}</div>
        </div>
      </Card>
      <div className="grid gap-md xl:grid-cols-[16rem_minmax(0,1fr)_19rem]">
        <Card className="self-start">
          <SectionTitle>{t("siteContent.structure")}</SectionTitle>
          <div className="mt-sm">
            <BlockList content={content} selected={selected} onSelect={select} actions={actions} disabled={!canManage} />
          </div>
          {addable.length > 0 ? (
            <div className="mt-md flex flex-col items-start gap-xs">
              <p className="text-label text-fg-muted">{t("siteContent.addSection")}</p>
              {addable.map((type) => (
                <Button key={type} variant="ghost" size="sm" onClick={() => { const next = addBlock(content, type, selected, new Date()); edit(next.content); setPicked(next.id); }}>
                  <PlusIcon size={16} />
                  {t(`siteContent.section.${type}`)}
                </Button>
              ))}
            </div>
          ) : null}
          {canManage ? <TemplatesPanel content={content} selected={selected} edit={edit} onAdded={setPicked} /> : null}
        </Card>
        <div className="min-w-0">
          <Canvas key={previewKey} title={t("siteContent.preview")} page={page} selected={selected} device={device} onSelect={select} />
          <p className="mt-xs text-label text-fg-muted">{t("siteContent.canvasHint")}</p>
        </div>
        <Card className="self-start xl:max-h-[800px] xl:overflow-y-auto">
          {selected ? (
            <div className="flex flex-col gap-md" data-testid="site-inspector">
              <SectionTitle>{blockName(t, content, selected)}</SectionTitle>
              <div className="flex gap-sm" role="group" aria-label={blockName(t, content, selected)}>
                {(["content", "design"] as const).map((name) => <Button key={name} size="sm" variant={tab === name ? "primary" : "outline"} aria-pressed={tab === name} onClick={() => setTab(name)}>{t(`siteContent.tab.${name}`)}</Button>)}
              </div>
              {tab === "design" ? (
                <DesignPanel style={styleOf(content, selected)} disabled={!canManage} onChange={(key, value) => edit(setStyle(content, selected, key, value), `${selected}:${key}`)} onReset={() => edit(resetStyle(content, selected))} />
              ) : section ? (
                <>
                  {editableFields(section).map(([k, v]) => (
                    <ContentField key={`${selected}:${k}`} name={k} value={v} categories={categories} disabled={!canManage} onChange={(next) => edit(setData(content, selected, { ...(section.data as object), [k]: next }), `${selected}:${k}`)} />
                  ))}
                  {typeOf(section) === "flash_window" ? <p className="text-label text-fg-muted" data-testid="flash-hint">{t("siteContent.flashHint")}</p> : null}
                </>
              ) : (
                <p className="text-body text-fg-muted">{t("siteContent.catalogHint")}</p>
              )}
            </div>
          ) : (
            <p className="text-body text-fg-muted">{t("siteContent.pickHint")}</p>
          )}
        </Card>
      </div>
    </div>
  );
}
