// Editorial helpers that use the server's secret key. Callers check the user's article role first.
import "server-only";
import { notFound } from "next/navigation";
import { getAccount, type Account } from "@/lib/account";
import type { Lang } from "@/lib/i18n";
import { db, requireAccount } from "@/lib/session";
import { blocksOf, extractClaims } from "./markdown";
import { checkArticle, type Check, type ReadyTranslation } from "./readiness";

export type ArticleRole = "admin" | "reviewer" | "writer";
export type Staff = Account & { articleRole: ArticleRole };

export async function articleRole(acc: Account | null): Promise<ArticleRole | null> {
  if (!acc) return null;
  if (acc.isAdmin) return "admin";
  const { data } = await db().from("article_staff").select("role").eq("user_id", acc.userId).maybeSingle();
  return (data?.role as ArticleRole) ?? null;
}

export const canReview = (r: ArticleRole | null) => r === "admin" || r === "reviewer";

/** Signed-in admin, reviewer or writer; everyone else gets a 404. */
export async function requireStaff(lang: Lang, need: "write" | "review" | "admin" = "write"): Promise<Staff> {
  const acc = await requireAccount(lang, "/editorial");
  const role = await articleRole(acc);
  if (!role) notFound();
  if (need === "review" && !canReview(role)) notFound();
  if (need === "admin" && role !== "admin") notFound();
  return { ...acc, articleRole: role };
}

/** Same check for server actions (no redirects): returns null when not allowed. */
export async function staffOrNull(need: "write" | "review" | "admin" = "write"): Promise<Staff | null> {
  const acc = await getAccount();
  const role = await articleRole(acc);
  if (!acc || !role) return null;
  if (need === "review" && !canReview(role)) return null;
  if (need === "admin" && role !== "admin") return null;
  return { ...acc, articleRole: role };
}

// ---------------------------------------------------------------- internal links
export const staticPages = ["/", "/products", "/suppliers", "/buying-requests", "/post-request", "/join", "/categories", "/about", "/articles"];
export const linkTypes = ["category", "product", "supplier", "article", "buying_request", "page"] as const;
export type LinkType = (typeof linkTypes)[number];
const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Turns what the editor typed (slug, id or path) into a verified internal URL, or null when the page does not exist. */
export async function resolveLink(type: LinkType, value: string, lang: Lang): Promise<{ id: string | null; url: string } | null> {
  const v = value.trim();
  const sb = db();
  const idOf = (s: string) => {
    const m = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i.exec(s);
    return m ? m[1] : null;
  };
  switch (type) {
    case "page": {
      const p = v.replace(/^https?:\/\/[^/]+/, "").replace(/^\/ar(?=\/|$)/, "") || "/";
      return staticPages.includes(p) ? { id: null, url: p } : null;
    }
    case "category": {
      const id = uuidRe.test(v) ? v : null;
      const slug = /category=([\w-]+)/.exec(v)?.[1] ?? v.replace(/^.*\//, "");
      const base = sb.from("categories").select("id,slug").eq("is_active", true);
      const { data } = await (id ? base.eq("id", id) : base.eq("slug", slug)).maybeSingle();
      return data ? { id: data.id, url: `/products?category=${data.slug}` } : null;
    }
    case "product": {
      const id = idOf(v);
      if (!id) return null;
      const { data } = await sb.from("products").select("id").eq("id", id).eq("status", "published").maybeSingle();
      return data ? { id: data.id, url: `/products/${data.id}` } : null;
    }
    case "supplier": {
      const id = idOf(v);
      if (!id) return null;
      const { data } = await sb.from("companies").select("id").eq("id", id).eq("status", "active").in("kind", ["seller", "both"]).maybeSingle();
      return data ? { id: data.id, url: `/suppliers/${data.id}` } : null;
    }
    case "buying_request": {
      const id = idOf(v);
      if (!id) return null;
      const { data } = await sb.from("rfqs").select("id").eq("id", id).eq("status", "open").eq("visibility", "public").maybeSingle();
      return data ? { id: data.id, url: `/buying-requests/${data.id}` } : null;
    }
    case "article": {
      // by article id, or by a slug in this language (the linked article must be live)
      const id = idOf(v);
      let q = sb.from("blog_article_translations").select("article_id,slug,article:blog_articles!inner(status,scheduled_at)").eq("language", lang);
      q = id ? q.eq("article_id", id) : q.eq("slug", decodeURIComponent(v.replace(/^.*\/articles\//, "")).normalize("NFC"));
      const { data } = await q.maybeSingle();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const a = data?.article as any;
      const live = a && (a.status === "published" || (a.status === "scheduled" && a.scheduled_at <= new Date().toISOString()));
      return data && live ? { id: data.article_id, url: `/articles/${data.slug}` } : null;
    }
  }
}

export async function linkStillValid(l: { target_type: string; target_id: string | null; target_url: string; language: string }): Promise<boolean> {
  const value = l.target_id ?? l.target_url;
  const r = await resolveLink(l.target_type as LinkType, value, l.language as Lang);
  return Boolean(r);
}

// ---------------------------------------------------------------- claims
/** Rebuilds the claim-to-source table from the [^n] citations in both translations. */
export async function rebuildClaims(articleId: string) {
  const sb = db();
  const [{ data: ts }, { data: sources }] = await Promise.all([
    sb.from("blog_article_translations").select("language,content,content_markdown").eq("article_id", articleId),
    sb.from("blog_article_sources").select("id,ref_number").eq("article_id", articleId),
  ]);
  const byNum = new Map((sources ?? []).map((s) => [s.ref_number as number, s.id as string]));
  const rows = (ts ?? []).flatMap((t) =>
    extractClaims(blocksOf(t))
      .filter((c) => byNum.has(c.n))
      .map((c) => ({ article_id: articleId, source_id: byNum.get(c.n)!, language: t.language, claim_text: c.text, section_identifier: c.section, position: c.position })),
  );
  await sb.from("blog_article_claim_sources").delete().eq("article_id", articleId);
  if (rows.length) await sb.from("blog_article_claim_sources").insert(rows);
}

// ---------------------------------------------------------------- readiness
export async function readiness(articleId: string, opts: { forPublish?: boolean } = {}): Promise<{ checks: Check[]; status: string } | null> {
  const sb = db();
  const { data: a } = await sb.from("blog_articles").select("id,status,primary_keyword,reviewer_id,cluster_id").eq("id", articleId).maybeSingle();
  if (!a) return null;
  const [{ data: ts }, { data: sources }, { data: links }, dup] = await Promise.all([
    sb.from("blog_article_translations").select("language,title,slug,seo_title,meta_description,h1,excerpt,content,content_markdown,cover_image_path,cover_image_alt,canonical_url").eq("article_id", articleId),
    sb.from("blog_article_sources").select("ref_number,verification_status,source_url,source_type").eq("article_id", articleId),
    sb.from("blog_article_internal_links").select("target_type,target_id,target_url,language").eq("article_id", articleId),
    a.primary_keyword
      ? sb.from("blog_article_keywords").select("target_article_id").eq("keyword_type", "primary").ilike("keyword", a.primary_keyword.replace(/[%_\\]/g, "\\$&")).not("target_article_id", "is", null).neq("target_article_id", articleId).limit(1)
      : Promise.resolve({ data: [] }),
  ]);
  const valid = await Promise.all((links ?? []).map(linkStillValid));
  const checks = checkArticle(
    {
      primary_keyword: a.primary_keyword,
      translations: (ts ?? []).map((t) => ({ ...t, content: blocksOf(t) })) as ReadyTranslation[],
      sources: sources ?? [],
      brokenLinks: valid.filter((v) => !v).length,
      duplicatePrimary: Boolean(dup.data?.length),
      reviewed: Boolean(a.reviewer_id) && ["approved", "scheduled", "published"].includes(a.status),
    },
    { forPublish: opts.forPublish ?? true },
  );
  return { checks, status: a.status };
}
