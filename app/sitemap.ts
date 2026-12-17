import type { MetadataRoute } from "next";
import { localPath, siteUrl } from "@/lib/site";
import { createPublicClient, supabaseConfigured } from "@/lib/supabase/server";

// Built fresh on every request, so new products, companies, categories and
// buying requests appear in the sitemap as soon as they are published.
export const dynamic = "force-dynamic";
export const revalidate = 0;

type Entry = MetadataRoute.Sitemap[number];

/**
 * One entry per page, English and Arabic. Language alternates (hreflang) are
 * in each page's <head>, so they are left out here: with the xhtml namespace
 * Chrome shows the sitemap as plain text instead of the XML tree.
 */
function both(path: string, opts: Omit<Entry, "url" | "alternates"> = {}): Entry[] {
  return [
    { url: `${siteUrl}${localPath("en", path)}`, ...opts },
    { url: `${siteUrl}${localPath("ar", path)}`, ...opts },
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const out: MetadataRoute.Sitemap = [
    ...both("/", { changeFrequency: "daily", priority: 1 }),
    ...both("/products", { changeFrequency: "daily", priority: 0.9 }),
    ...both("/suppliers", { changeFrequency: "daily", priority: 0.9 }),
    ...both("/buying-requests", { changeFrequency: "daily", priority: 0.8 }),
    ...both("/categories", { changeFrequency: "weekly", priority: 0.8 }),
    ...both("/articles", { changeFrequency: "daily", priority: 0.8 }),
    ...both("/post-request", { changeFrequency: "monthly", priority: 0.6 }),
    ...both("/join", { changeFrequency: "monthly", priority: 0.5 }),
    ...both("/about", { changeFrequency: "monthly", priority: 0.4 }),
    ...both("/terms", { changeFrequency: "yearly", priority: 0.2 }),
    ...both("/privacy", { changeFrequency: "yearly", priority: 0.2 }),
  ];
  if (!supabaseConfigured) return out;

  const sb = createPublicClient();
  // Supabase returns at most 1,000 rows per request, so read in pages.
  // A sitemap file holds up to 50,000 URLs; each page is listed in English and Arabic.
  async function all<T>(query: (from: number, to: number) => PromiseLike<{ data: T[] | null }>, max = 12000): Promise<T[]> {
    const rows: T[] = [];
    for (let from = 0; from < max; from += 1000) {
      const { data } = await query(from, from + 999);
      if (!data?.length) break;
      rows.push(...data);
      if (data.length < 1000) break;
    }
    return rows;
  }
  const [cats, products, companies, rfqs] = await Promise.all([
    all<{ slug: string; updated_at: string }>((a, b) => sb.from("categories").select("slug,updated_at").eq("is_active", true).order("slug").range(a, b)),
    all<{ id: string; updated_at: string }>((a, b) => sb.from("products").select("id,updated_at").eq("status", "published").order("updated_at", { ascending: false }).range(a, b)),
    all<{ id: string; updated_at: string }>((a, b) => sb.from("companies").select("id,updated_at").eq("status", "active").in("kind", ["seller", "both"]).order("updated_at", { ascending: false }).range(a, b), 6000),
    all<{ id: string; updated_at: string }>((a, b) => sb.from("rfqs").select("id,updated_at").eq("status", "open").eq("visibility", "public").order("updated_at", { ascending: false }).range(a, b), 3000),
  ]);
  for (const c of cats) out.push(...both(`/products?category=${c.slug}`, { lastModified: c.updated_at, changeFrequency: "daily", priority: 0.7 }));
  for (const p of products) out.push(...both(`/products/${p.id}`, { lastModified: p.updated_at, changeFrequency: "weekly", priority: 0.7 }));
  for (const c of companies) out.push(...both(`/suppliers/${c.id}`, { lastModified: c.updated_at, changeFrequency: "weekly", priority: 0.7 }));
  for (const r of rfqs) out.push(...both(`/buying-requests/${r.id}`, { lastModified: r.updated_at, changeFrequency: "daily", priority: 0.5 }));

  // Articles: each language has its own slug, so list each live, indexable translation on its own.
  // Topic and category hub pages are listed only when they have at least one live article.
  const now = new Date().toISOString();
  const arts = await all<{ slug: string; language: string; updated_at: string; is_indexable: boolean; article: { updated_at: string; cluster: { slug: string; category_id: string | null; updated_at: string } } }>((a, b) =>
    sb
      .from("blog_article_translations")
      .select("slug,language,updated_at,is_indexable,article:blog_articles!inner(updated_at,cluster:blog_clusters!inner(slug,category_id,updated_at,status))")
      .or(`status.eq.published,and(status.eq.scheduled,scheduled_at.lte.${now})`, { referencedTable: "article" })
      .eq("article.cluster.status", "active")
      .eq("is_indexable", true)
      .order("updated_at", { ascending: false })
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .range(a, b) as any,
  );
  const topics = new Map<string, string>();
  const catIds = new Set<string>();
  for (const t of arts) {
    const last = [t.updated_at, t.article.updated_at].sort().pop();
    out.push({ url: `${siteUrl}${localPath(t.language === "ar" ? "ar" : "en", `/articles/${t.slug}`)}`, lastModified: last, changeFrequency: "weekly", priority: 0.8 });
    const c = t.article.cluster;
    if (!topics.has(c.slug) || (last ?? "") > (topics.get(c.slug) ?? "")) topics.set(c.slug, last ?? c.updated_at);
    if (c.category_id) catIds.add(c.category_id);
  }
  for (const [slug, last] of topics) out.push(...both(`/articles/topic/${slug}`, { lastModified: last, changeFrequency: "weekly", priority: 0.7 }));
  if (catIds.size) {
    const { data: cs } = await sb.from("categories").select("id,slug,parent_id").eq("is_active", true);
    const byId = new Map((cs ?? []).map((c) => [c.id as string, c]));
    const hubs = new Set<string>();
    for (const id of catIds) {
      const c = byId.get(id);
      if (!c) continue;
      hubs.add(c.slug);
      const parent = c.parent_id ? byId.get(c.parent_id) : null;
      if (parent) hubs.add(parent.slug);
    }
    for (const slug of hubs) out.push(...both(`/articles/category/${slug}`, { changeFrequency: "weekly", priority: 0.6 }));
  }
  return out;
}
