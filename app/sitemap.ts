import type { MetadataRoute } from "next";
import { localPath, siteUrl } from "@/lib/site";
import { createPublicClient, supabaseConfigured } from "@/lib/supabase/server";

// Rebuilt at most once an hour.
export const revalidate = 3600;

type Entry = MetadataRoute.Sitemap[number];

/** One entry per page, with its Arabic/English twin listed as an alternate. */
function both(path: string, opts: Omit<Entry, "url" | "alternates"> = {}): Entry[] {
  const en = `${siteUrl}${localPath("en", path)}`;
  const ar = `${siteUrl}${localPath("ar", path)}`;
  const alternates = { languages: { en, ar } };
  return [
    { url: en, alternates, ...opts },
    { url: ar, alternates, ...opts },
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const out: MetadataRoute.Sitemap = [
    ...both("/", { changeFrequency: "daily", priority: 1 }),
    ...both("/products", { changeFrequency: "daily", priority: 0.9 }),
    ...both("/suppliers", { changeFrequency: "daily", priority: 0.9 }),
    ...both("/buying-requests", { changeFrequency: "daily", priority: 0.8 }),
    ...both("/categories", { changeFrequency: "weekly", priority: 0.8 }),
    ...both("/post-request", { changeFrequency: "monthly", priority: 0.6 }),
    ...both("/join", { changeFrequency: "monthly", priority: 0.5 }),
    ...both("/about", { changeFrequency: "monthly", priority: 0.4 }),
  ];
  if (!supabaseConfigured) return out;

  const sb = createPublicClient();
  const [cats, products, companies, rfqs] = await Promise.all([
    sb.from("categories").select("slug,updated_at").eq("is_active", true),
    sb.from("products").select("id,updated_at").eq("status", "published").order("updated_at", { ascending: false }).limit(20000),
    sb.from("companies").select("id,updated_at,kind").eq("status", "active").in("kind", ["seller", "both"]).limit(20000),
    sb.from("rfqs").select("id,updated_at").eq("status", "open").eq("visibility", "public").limit(5000),
  ]);
  for (const c of cats.data ?? []) out.push(...both(`/products?category=${c.slug}`, { lastModified: c.updated_at, changeFrequency: "daily", priority: 0.7 }));
  for (const p of products.data ?? []) out.push(...both(`/products/${p.id}`, { lastModified: p.updated_at, changeFrequency: "weekly", priority: 0.7 }));
  for (const c of companies.data ?? []) out.push(...both(`/suppliers/${c.id}`, { lastModified: c.updated_at, changeFrequency: "weekly", priority: 0.7 }));
  for (const r of rfqs.data ?? []) out.push(...both(`/buying-requests/${r.id}`, { lastModified: r.updated_at, changeFrequency: "daily", priority: 0.5 }));
  return out;
}
