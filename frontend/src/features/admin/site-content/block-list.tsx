"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/controls";
import { ChevronDownIcon, ChevronUpIcon, CopyIcon, EyeIcon, EyeOffIcon, GripIcon, TrashIcon } from "@/components/ui/icons";
import { useI18n } from "@/lib/i18n/context";
import type { PageContent } from "@/lib/site-content/schema";
import { blockList, canDuplicate, isCatalogBlock, isHidden, isMovable, sectionOf, typeOf } from "./sections";

export type BlockActions = {
  move: (id: string, target: string) => void;
  step: (id: string, by: -1 | 1) => void;
  hide: (id: string, hidden: boolean) => void;
  duplicate: (id: string) => void;
  remove: (id: string) => void;
};

export function blockName(t: (key: string) => string, content: PageContent, id: string): string {
  if (isCatalogBlock(id)) return t(`siteContent.catalog.${id}`);
  const section = sectionOf(content, id);
  return section ? t(`siteContent.section.${typeOf(section)}`) : id;
}

/** The page's blocks from top to bottom: drag to reorder (or use the arrows), pick one to edit it. */
export function BlockList({ content, selected, onSelect, actions, disabled }: { content: PageContent; selected: string | null; onSelect: (id: string) => void; actions: BlockActions; disabled: boolean }) {
  const { t } = useI18n();
  const [dragged, setDragged] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const end = () => {
    setDragged(null);
    setOver(null);
  };
  const tool = (label: string, icon: ReactNode, run: () => void, danger = false) => (
    <Button variant={danger ? "danger" : "ghost"} size="sm" className="px-1.5" aria-label={label} title={label} onClick={run}>{icon}</Button>
  );
  return (
    <ol className="flex flex-col gap-xs" data-testid="site-block-list">
      {blockList(content).map((id) => {
        const movable = isMovable(content, id) && !disabled;
        const hidden = isHidden(content, id);
        const name = blockName(t, content, id);
        const labelled = (key: string) => `${t(`siteContent.${key}`)}: ${name}`;
        return (
          <li
            key={id}
            data-testid={`site-block-${id}`}
            draggable={movable}
            onDragStart={(e) => {
              setDragged(id);
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", id);
            }}
            onDragOver={(e) => {
              if (!dragged || !isMovable(content, id)) return;
              e.preventDefault();
              setOver(id);
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (dragged) actions.move(dragged, id);
              end();
            }}
            onDragEnd={end}
            className={`rounded-sm border p-xs ${selected === id ? "border-focus" : "border-strong"} ${over === id && dragged !== id ? "bg-surface-2" : ""} ${dragged === id ? "opacity-50" : ""}`}
          >
            <div className="flex items-center gap-sm">
              <GripIcon size={16} className={`shrink-0 text-fg-muted ${movable ? "cursor-grab" : "opacity-30"}`} />
              <button type="button" aria-pressed={selected === id} className={`min-w-0 flex-1 py-xs text-start text-body ${hidden ? "text-fg-muted line-through" : "text-fg"}`} onClick={() => onSelect(id)}>{name}</button>
              {hidden ? <EyeOffIcon size={16} className="shrink-0 text-fg-muted" /> : null}
            </div>
            {selected === id && !disabled ? (
              <div className="flex flex-wrap items-center gap-xs">
                {isMovable(content, id) ? tool(labelled("moveUp"), <ChevronUpIcon size={16} />, () => actions.step(id, -1)) : null}
                {isMovable(content, id) ? tool(labelled("moveDown"), <ChevronDownIcon size={16} />, () => actions.step(id, 1)) : null}
                {tool(labelled(hidden ? "show" : "hide"), hidden ? <EyeIcon size={16} /> : <EyeOffIcon size={16} />, () => actions.hide(id, !hidden))}
                {canDuplicate(content, id) ? tool(labelled("duplicate"), <CopyIcon size={16} />, () => actions.duplicate(id)) : null}
                {isCatalogBlock(id) ? null : tool(labelled("delete"), <TrashIcon size={16} />, () => actions.remove(id), true)}
              </div>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
