// Public article data. Always read with the anonymous client, so row-level security decides what is
// public: drafts, reviews, research notes and keywords can never reach a public page, even when an
// editor is signed in while browsing the site.
import "server-only";
import { cache } from "react";
import type { Lang } from "@/lib/i18n";
import { createPublicClient, supabaseConfigured } from "@/lib/supabase/server";
import { blocksOf, readingMinutes, type Block } from "./markdown";

export const MEDIA_BUCKET = "blog-media";

/** Public address of a file in the article media bucket (or the value itself when it is already a full URL). */
export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return base ? `${base.replace(/\/$/, "")}/storage/v1/object/public/${MEDIA_BUCKET}/${path.split("/").map(encodeURIComponent).join("/")}` : null;
}

export type ClusterRef = {
  id: string;
  slug: string;
  name: string;
  nameAr: string | null;
  categoryId: string | null;
  productName: string | null;
  productNameAr: string | null;
};
export type ArticleCard = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  cover: string | null;
  coverAlt: string;
  date: string;
  readingMinutes: number | null;
  type: string;
  sortOrder: number;
  cluster: ClusterRef;
};

const nowIso = () => new Date().toISOString();
const liveOr = () => `status.eq.published,and(status.eq.scheduled,scheduled_at.lte.${nowIso()})`;

const cardSelect =
  "title,slug,excerpt,cover_image_path,cover_image_alt,reading_time_minutes,article:blog_articles!inner(id,status,article_type,sort_order,published_at,scheduled_at,cluster:blog_clusters!inner(id,slug,name,name_ar,category_id,product_name,product_name_ar,status))";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapCluster(c: any): ClusterRef {
  return { id: c.id, slug: c.slug, name: c.name, nameAr: c.name_ar, categoryId: c.category_id, productName: c.product_name, productNameAr: c.product_name_ar };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapCard(r: any): ArticleCard {
  return {
    id: r.article.id,
    title: r.title,
    slug: r.slug,
    excerpt: r.excerpt ?? "",
    cover: mediaUrl(r.cover_image_path),
    coverAlt: r.cover_image_alt ?? r.title,
    date: r.article.published_at ?? r.article.scheduled_at,
    readingMinutes: r.reading_time_minutes,
    type: r.article.article_type,
    sortOrder: r.article.sort_order,
    cluster: mapCluster(r.article.cluster),
  };
}

export const clusterName = (c: { name: string; nameAr: string | null }, lang: Lang) => (lang === "ar" ? c.nameAr || c.name : c.name);
export const productName = (c: { productName: string | null; productNameAr: string | null }, lang: Lang) =>
  lang === "ar" ? c.productNameAr || c.productName : c.productName || c.productNameAr;

/** Live articles in one language, newest first. Filters: category ids, one cluster, search text. */
export async function listArticles(lang: Lang, opts: { categoryIds?: string[]; clusterId?: string; q?: string; limit?: number; exclude?: string } = {}): Promise<ArticleCard[]> {
  if (!supabaseConfigured) return [];
  const sb = createPublicClient();
  let q = sb
    .from("blog_article_translations")
    .select(cardSelect)
    .eq("language", lang)
    .or(liveOr(), { referencedTable: "article" })
    .eq("article.cluster.status", "active");
  if (opts.categoryIds) {
    if (!opts.categoryIds.length) return [];
    q = q.in("article.cluster.category_id", opts.categoryIds);
  }
  if (opts.clusterId) q = q.eq("article.cluster_id", opts.clusterId);
  if (opts.exclude) q = q.neq("article_id", opts.exclude);
  const text = (opts.q ?? "").replace(/[,()%*\\]/g, " ").trim();
  if (text) q = q.or(`title.ilike.%${text}%,excerpt.ilike.%${text}%,meta_description.ilike.%${text}%`);
  const { data, error } = await q.limit(opts.limit ?? 500);
  if (error || !data) return [];
  return (data as unknown[])
    .map(mapCard)
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}

/** Active clusters (topics) that have at least one live article in this language. */
export const listClusters = cache(async (lang: Lang): Promise<(ClusterRef & { count: number })[]> => {
  const cards = await listArticles(lang);
  const m = new Map<string, ClusterRef & { count: number }>();
  for (const c of cards) {
    const cur = m.get(c.cluster.id);
    if (cur) cur.count++;
    else m.set(c.cluster.id, { ...c.cluster, count: 1 });
  }
  return [...m.values()];
});

export async function getCluster(slug: string): Promise<(ClusterRef & { description: string | null; descriptionAr: string | null; updatedAt: string }) | null> {
  if (!supabaseConfigured) return null;
  const { data } = await createPublicClient()
    .from("blog_clusters")
    .select("id,slug,name,name_ar,category_id,product_name,product_name_ar,description,description_ar,updated_at")
    .eq("slug", slug)
    .eq("status", "active")
    .maybeSingle();
  return data ? { ...mapCluster(data), description: data.description, descriptionAr: data.description_ar, updatedAt: data.updated_at } : null;
}

export type Source = {
  id: string;
  ref_number: number;
  source_title: string;
  source_url: string;
  source_type: string;
  manufacturer_name: string | null;
  product_name: string | null;
  model_name: string | null;
  document_type: string;
  verification_status: string;
  verified_at: string | null;
};
export type Faq = { id: string; question: string; answer: string; sort_order: number };
export type InternalLink = { id: string; target_type: string; target_url: string; anchor_text: string; placement: string | null; sort_order: number };

export type FullArticle = {
  id: string;
  type: string;
  intent: string;
  publishedAt: string;
  updatedAt: string;
  cluster: ClusterRef;
  t: {
    id: string;
    language: Lang;
    title: string;
    slug: string;
    excerpt: string | null;
    meta_description: string | null;
    seo_title: string | null;
    h1: string | null;
    content: Block[] | null;
    secondary_keywords: string[];
    canonical_url: string | null;
    og_title: string | null;
    og_description: string | null;
    cover_image_path: string | null;
    cover_image_alt: string | null;
    author_display_name: string | null;
    last_reviewed_at: string | null;
    reading_time_minutes: number | null;
    is_indexable: boolean;
    updated_at: string;
  };
  /** The same article in the other language (slug), when it is live. */
  other: { language: Lang; slug: string } | null;
  sources: Source[];
  faqs: Faq[];
  links: InternalLink[];
};

const sourceCols = "id,ref_number,source_title,source_url,source_type,manufacturer_name,product_name,model_name,document_type,verification_status,verified_at";
const translationCols =
  "id,article_id,language,title,slug,excerpt,meta_description,seo_title,h1,content,content_markdown,secondary_keywords,canonical_url,og_title,og_description,cover_image_path,cover_image_alt,author_display_name,last_reviewed_at,reading_time_minutes,is_indexable,updated_at";

/**
 * Loads an article with everything shown on its page. `client` defaults to the anonymous client;
 * the editor's preview passes the server client so drafts can be previewed by staff only.
 */
export async function loadArticle(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  sb: any,
  by: { lang: Lang; slug?: string; articleId?: string },
): Promise<FullArticle | null> {
  let q = sb.from("blog_article_translations").select(translationCols).eq("language", by.lang);
  if (by.slug) q = q.eq("slug", by.slug);
  if (by.articleId) q = q.eq("article_id", by.articleId);
  const { data: t } = await q.maybeSingle();
  if (!t) return null;
  t.content = blocksOf(t);
  t.reading_time_minutes ??= t.content.length ? readingMinutes(t.content) : null;
  delete t.content_markdown;
  const [{ data: a }, { data: other }, { data: sources }, { data: faqs }, { data: links }] = await Promise.all([
    sb.from("blog_articles").select("id,article_type,search_intent,status,published_at,scheduled_at,updated_at,cluster:blog_clusters(id,slug,name,name_ar,category_id,product_name,product_name_ar)").eq("id", t.article_id).maybeSingle(),
    sb.from("blog_article_translations").select("language,slug").eq("article_id", t.article_id).neq("language", by.lang).maybeSingle(),
    sb.from("blog_article_sources").select(sourceCols).eq("article_id", t.article_id).order("ref_number"),
    sb.from("blog_article_faqs").select("id,question,answer,sort_order").eq("article_id", t.article_id).eq("language", by.lang).order("sort_order"),
    sb.from("blog_article_internal_links").select("id,target_type,target_url,anchor_text,placement,sort_order").eq("article_id", t.article_id).eq("language", by.lang).order("sort_order"),
  ]);
  if (!a || !a.cluster) return null;
  return {
    id: a.id,
    type: a.article_type,
    intent: a.search_intent,
    publishedAt: a.published_at ?? a.scheduled_at ?? t.updated_at,
    updatedAt: [t.updated_at, a.updated_at].sort().pop(),
    cluster: mapCluster(a.cluster),
    t,
    other: other ? { language: other.language, slug: other.slug } : null,
    sources: sources ?? [],
    faqs: faqs ?? [],
    links: links ?? [],
  };
}

export const getLiveArticle = cache(async (lang: Lang, slug: string) => {
  if (!supabaseConfigured) return null;
  return loadArticle(createPublicClient(), { lang, slug });
});

/** Which language a slug belongs to, for sending visitors who switched language to the right URL. */
export async function findSlugLanguage(slug: string): Promise<{ articleId: string; language: Lang } | null> {
  if (!supabaseConfigured) return null;
  const { data } = await createPublicClient().from("blog_article_translations").select("article_id,language").eq("slug", slug).limit(1).maybeSingle();
  return data ? { articleId: data.article_id, language: data.language } : null;
}

export async function slugIn(articleId: string, lang: Lang): Promise<string | null> {
  const { data } = await createPublicClient().from("blog_article_translations").select("slug").eq("article_id", articleId).eq("language", lang).maybeSingle();
  return data?.slug ?? null;
}

export const typeLabels: Record<string, { en: string; ar: string }> = {
  guide: { en: "Guide", ar: "دليل" },
  comparison: { en: "Comparison", ar: "مقارنة" },
  buying_guide: { en: "Buying guide", ar: "دليل شراء" },
  technical: { en: "Technical", ar: "تقني" },
  application: { en: "Applications", ar: "تطبيقات" },
};
export const intentLabels: Record<string, { en: string; ar: string }> = {
  informational: { en: "Informational", ar: "معلوماتي" },
  commercial: { en: "Commercial", ar: "تجاري" },
  transactional: { en: "Transactional", ar: "شرائي" },
  navigational: { en: "Navigational", ar: "تنقلي" },
};
export const statusLabels: Record<string, { en: string; ar: string }> = {
  draft: { en: "Draft", ar: "مسودة" },
  in_review: { en: "In review", ar: "قيد المراجعة" },
  approved: { en: "Approved", ar: "معتمد" },
  scheduled: { en: "Scheduled", ar: "مجدول" },
  published: { en: "Published", ar: "منشور" },
  archived: { en: "Archived", ar: "مؤرشف" },
  active: { en: "Active", ar: "نشط" },
};
export const sourceTypeLabels: Record<string, { en: string; ar: string }> = {
  official_product_page: { en: "Official product page", ar: "صفحة منتج رسمية" },
  official_pdf: { en: "Official PDF", ar: "ملف PDF رسمي" },
  catalogue: { en: "Catalogue", ar: "كتالوج" },
  official_company_page: { en: "Official company page", ar: "صفحة الشركة الرسمية" },
  authorized_distributor: { en: "Authorized distributor", ar: "موزع معتمد" },
  independent: { en: "Independent source", ar: "مصدر مستقل" },
};
export const docTypeLabels: Record<string, { en: string; ar: string }> = {
  web_page: { en: "Web page", ar: "صفحة ويب" },
  pdf: { en: "PDF", ar: "PDF" },
  datasheet: { en: "Datasheet", ar: "ورقة بيانات" },
  manual: { en: "Manual", ar: "دليل استخدام" },
  catalogue: { en: "Catalogue", ar: "كتالوج" },
};
export const researchLabels: Record<string, { en: string; ar: string }> = {
  not_started: { en: "Not started", ar: "لم يبدأ" },
  in_progress: { en: "In progress", ar: "جارٍ" },
  complete: { en: "Complete", ar: "مكتمل" },
  needs_update: { en: "Needs update", ar: "يحتاج تحديث" },
};
export const verifyLabels: Record<string, { en: string; ar: string }> = {
  verified: { en: "Verified", ar: "تم التحقق" },
  conflicting: { en: "Conflicting", ar: "متعارض" },
  unverified: { en: "Unverified", ar: "غير محقق" },
};
export const pickL = (m: Record<string, { en: string; ar: string }>, k: string | null | undefined, lang: Lang) => (k && m[k] ? m[k][lang] : k ?? "");
