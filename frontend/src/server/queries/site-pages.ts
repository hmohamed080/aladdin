import "server-only";
import type { AudienceCardContent, AudiencePageContent, HeroAccordionContent } from "@/features/landing/brand/landing-sections";
import { toAudience, toLanding } from "@/lib/site-content/landing-content";
import { getServerSupabase } from "@/lib/supabase/server";
import type { AudienceSlug } from "@/lib/taxonomy/audiences";

type Source = "shipped" | "published" | "draft";

/**
 * The stored content of one page: the saved draft when it is asked for and the reader may see drafts (the database decides),
 * else the published version, else nothing (the caller keeps its built-in content). Every read degrades to nothing.
 */
async function storedPage(key: string, draft: boolean): Promise<{ raw: unknown; source: Source }> {
  const supabase = await getServerSupabase();
  if (draft) {
    const { data, error } = await supabase.rpc("admin_site_page", { p_key: key });
    const raw = error ? null : (data as { draft?: unknown } | null)?.draft;
    if (raw) return { raw, source: "draft" };
  }
  const { data, error } = await supabase.rpc("site_published_page", { p_key: key });
  const raw = error ? null : (data as { content?: unknown } | null)?.content;
  return raw ? { raw, source: "published" } : { raw: null, source: "shipped" };
}

export async function loadLandingSite(draft = false): Promise<{ hero: HeroAccordionContent | null; cards: AudienceCardContent[] | null }> {
  const { raw } = await storedPage("landing", draft);
  return raw ? toLanding(raw) : { hero: null, cards: null };
}

export async function loadAudienceSite(slug: AudienceSlug, draft = false): Promise<AudiencePageContent | null> {
  const { raw } = await storedPage(`audience:${slug}`, draft);
  return raw ? toAudience(slug, raw) : null;
}
