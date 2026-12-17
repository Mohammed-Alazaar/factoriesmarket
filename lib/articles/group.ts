import "server-only";
import { getCategoryTree, type CategoryNode } from "@/lib/db";
import type { ArticleCard, ClusterRef } from "./data";

export type TopicGroup = { cluster: ClusterRef; articles: ArticleCard[] };
export type SectorGroup = { sector: CategoryNode | null; topics: TopicGroup[]; count: number };

/** Groups articles by sector (top-level category), then by topic/product cluster. Sectors keep the site's category order. */
export async function groupBySector(cards: ArticleCard[]): Promise<SectorGroup[]> {
  const tree = await getCategoryTree();
  const sectorOf = new Map<string, CategoryNode>();
  for (const s of tree) {
    if (s.id) sectorOf.set(s.id, s);
    for (const c of s.children) if (c.id) sectorOf.set(c.id, s);
  }
  const groups = new Map<string, SectorGroup>();
  for (const a of cards) {
    const sector = (a.cluster.categoryId && sectorOf.get(a.cluster.categoryId)) || null;
    const key = sector?.slug ?? "_other";
    const g = groups.get(key) ?? { sector, topics: [], count: 0 };
    let topic = g.topics.find((x) => x.cluster.id === a.cluster.id);
    if (!topic) g.topics.push((topic = { cluster: a.cluster, articles: [] }));
    topic.articles.push(a);
    g.count++;
    groups.set(key, g);
  }
  const order = new Map(tree.map((s, i) => [s.slug, i]));
  for (const g of groups.values()) for (const tp of g.topics) tp.articles.sort((x, y) => x.sortOrder - y.sortOrder || (y.date ?? "").localeCompare(x.date ?? ""));
  return [...groups.values()].sort((a, b) => (order.get(a.sector?.slug ?? "") ?? 999) - (order.get(b.sector?.slug ?? "") ?? 999));
}
