/**
 * "Move the design": a page is exported to a file in one environment and imported as a DRAFT in another. The file holds
 * only page content, so no environment needs credentials for another and nothing goes live without a publish there.
 */
import { z } from "zod";
import { pageContentSchema, type PageContent } from "./schema";

const fileSchema = z.object({ aladdinSitePage: z.literal(1), key: z.string(), content: pageContentSchema });

export function toPageFile(key: string, content: PageContent): string {
  return JSON.stringify({ aladdinSitePage: 1, key, content }, null, 2);
}

/** The content of an exported file for this page, or null when the text is not such a file. */
export function readPageFile(key: string, text: string): PageContent | null {
  try {
    const parsed = fileSchema.safeParse(JSON.parse(text));
    return parsed.success && parsed.data.key === key ? parsed.data.content : null;
  } catch {
    return null;
  }
}
