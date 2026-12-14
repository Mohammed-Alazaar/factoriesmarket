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
    ...both("/blog", { changeFrequency: "daily", priority: 0.8 }),
    ...both("/post-request", { changeFrequency: "monthly", priority: 0.6 }),
    ...both("/join", { changeFrequency: "monthly", priority: 0.5 }),
    ...both("/about", { changeFrequency: "monthly", priority: 0.4 }),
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
  const [cats, products, companies, rfqs, posts] = await Promise.all([
    all<{ slug: string; updated_at: string }>((a, b) => sb.from("categories").select("slug,updated_at").eq("is_active", true).order("slug").range(a, b)),
    all<{ id: string; updated_at: string }>((a, b) => sb.from("products").select("id,updated_at").eq("status", "published").order("updated_at", { ascending: false }).range(a, b)),
    all<{ id: string; updated_at: string }>((a, b) => sb.from("companies").select("id,updated_at").eq("status", "active").in("kind", ["seller", "both"]).order("updated_at", { ascending: false }).range(a, b), 6000),
    all<{ id: string; updated_at: string; slug: string }>((a, b) => sb.from("rfqs").select("id,updated_at").eq("status", "open").eq("visibility", "public").order("updated_at", { ascending: false }).range(a, b), 3000),
    all<{ slug: string; updated_at: string; published_at: string }>((a, b) => sb.from("blog_posts").select("slug,updated_at,published_at").eq("status", "published").eq("noindex", false).not("published_at", "is", null).lte("published_at", new Date().toISOString()).order("published_at", { ascending: false }).range(a, b), 12000),
  ]);
  for (const c of cats) out.push(...both(`/products?category=${c.slug}`, { lastModified: c.updated_at, changeFrequency: "daily", priority: 0.7 }));
  for (const p of products) out.push(...both(`/products/${p.id}`, { lastModified: p.updated_at, changeFrequency: "weekly", priority: 0.7 }));
  for (const c of companies) out.push(...both(`/suppliers/${c.id}`, { lastModified: c.updated_at, changeFrequency: "weekly", priority: 0.7 }));
  for (const r of rfqs) out.push(...both(`/buying-requests/${r.id}`, { lastModified: r.updated_at, changeFrequency: "daily", priority: 0.5 }));
  for (const p of posts) out.push(...both(`/blog/${p.slug}`, { lastModified: p.updated_at, changeFrequency: "monthly", priority: 0.7 }));
  return out;
}
