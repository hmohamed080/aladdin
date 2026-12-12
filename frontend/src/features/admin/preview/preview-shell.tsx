"use client";

import type { ReactNode } from "react";
import { CommandPalette } from "@/features/admin/preview/command-palette";
import type { PaletteItem } from "@/features/admin/preview/command-palette-search";

/**
 * The Admin console's content chrome: the Command Palette around every page. Rendered inside `app/admin/layout.tsx`, so
 * it sits behind the Admin Staff gate; navigation lives in the console rail
 * (components/admin/admin-nav.tsx) and each page still enforces its own permission.
 */
export function PreviewShell({
  children,
  paletteItems,
}: {
  children: ReactNode;
  paletteItems: PaletteItem[];
}) {
  return (
    <div className="flex flex-col gap-lg">
      {/* No trigger here: the header search is the single entry point (see palette-bridge). */}
      <CommandPalette items={paletteItems} />

      {children}
    </div>
  );
}
