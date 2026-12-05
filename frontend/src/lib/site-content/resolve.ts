/** Reads one section out of a published page; a missing or unparsable one returns null so the caller keeps its shipped default. */
import type { Section } from "./schema";

/** The first valid section of one type from a published page, or null. Callers fall back to their default content. */
export function pickSection<S>(sections: readonly Section[] | null, type: string, parse: (data: unknown) => S | null): S | null {
  for (const section of sections ?? []) {
    if ((section.data as { type?: unknown } | null)?.type !== type) continue;
    const value = parse(section.data);
    if (value) return value;
  }
  return null;
}
