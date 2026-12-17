import "server-only";
import { getCategoryTree, t, type CategoryNode, type CategoryVM } from "@/lib/db";
import type { Lang } from "@/lib/i18n";

export type CatInfo = { sector: CategoryNode; sub: CategoryVM | null };

/** Sector (and sub-category, if any) for a category id. */
export async function categoryById(id: string | null | undefined): Promise<CatInfo | null> {
  if (!id) return null;
  for (const s of await getCategoryTree()) {
    if (s.id === id) return { sector: s, sub: null };
    const sub = s.children.find((c) => c.id === id);
    if (sub) return { sector: s, sub };
  }
  return null;
}

/** Category name and slug for links: the sub-category when there is one, else the sector. */
export function leaf(info: CatInfo | null, lang: Lang): { slug: string; name: string } | null {
  if (!info) return null;
  const c = info.sub ?? info.sector;
  return { slug: c.slug, name: t(c.name, lang) };
}
