"use server";

// Server actions for the Articles editorial desk. Every action checks the user's article role first,
// validates input on the server and writes with the server key. Nothing here makes a draft public:
// only Publish (or a schedule that a reviewer set) does.
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { autoExcerpt, parseMarkdown, readingMinutes, reservedSlugs, slugify, slugPattern, type Block } from "@/lib/articles/markdown";
import { blockers } from "@/lib/articles/readiness";
import { canReview, readiness, rebuildClaims, resolveLink, staffOrNull, linkTypes, type LinkType, type Staff } from "@/lib/articles/server";
import { MEDIA_BUCKET, mediaUrl } from "@/lib/articles/data";
import { href, type Lang } from "@/lib/i18n";
import { audit, db, isUuid, langOf, num, str } from "@/lib/session";
import { uploadToCloudinary } from "@/lib/cloudinary";
import { removeImages } from "@/lib/storage";
import { createAdminClient } from "@/lib/supabase/server";

const oneOf = <T extends string>(v: string, list: readonly T[]): T | null => ((list as readonly string[]).includes(v) ? (v as T) : null);
const nul = (v: string) => (v ? v : null);
const csv = (v: string) => [...new Set(v.split(/[,،\n]/).map((s) => s.trim()).filter(Boolean))];
const LANGS = ["en", "ar"] as const;

function go(lang: Lang, path: string, q: Record<string, string> = {}): never {
  const qs = new URLSearchParams(q).toString();
  redirect(`${href(lang, path)}${qs ? `?${qs}` : ""}`);
}

function done() {
  revalidatePath("/", "layout");
}

async function staff(f: FormData, need: "write" | "review" | "admin" = "write"): Promise<{ lang: Lang; me: Staff }> {
  const lang = langOf(f);
  const me = await staffOrNull(need);
  if (!me) go(lang, "/editorial", { err: "forbidden" });
  return { lang, me };
}

/** Writers may not change articles that a reviewer has already approved, scheduled or published. */
async function editable(me: Staff, articleId: string) {
  const { data } = await db().from("blog_articles").select("status").eq("id", articleId).maybeSingle();
  if (!data) return null;
  if (!canReview(me.articleRole) && ["approved", "scheduled", "published"].includes(data.status)) return null;
  return data.status as string;
}

// ---------------------------------------------------------------- clusters
const researchStatuses = ["not_started", "in_progress", "complete", "needs_update"] as const;

export async function saveCluster(f: FormData) {
  const { lang, me } = await staff(f);
  const id = str(f, "id");
  const name = str(f, "name");
  if (!name) go(lang, id ? `/editorial/clusters/${id}` : "/editorial/clusters", { err: "name" });
  const slug = slugify(str(f, "slug") || str(f, "product_name") || name).replace(/[^a-z0-9-]/g, "").replace(/^-+|-+$/g, "");
  const category = str(f, "category_id");
  const status = oneOf(str(f, "status"), ["draft", "active", "archived"] as const) ?? "draft";
  if (status !== "draft" && !canReview(me.articleRole)) go(lang, id ? `/editorial/clusters/${id}` : "/editorial/clusters", { err: "forbidden" });
  const row = {
    name,
    name_ar: nul(str(f, "name_ar")),
    slug: slug || `topic-${Date.now()}`,
    description: nul(str(f, "description")),
    description_ar: nul(str(f, "description_ar")),
    category_id: isUuid(category) ? category : null,
    product_name: nul(str(f, "product_name")),
    product_name_ar: nul(str(f, "product_name_ar")),
    product_synonyms: csv(str(f, "product_synonyms")),
    target_audience: nul(str(f, "target_audience")),
    research_status: oneOf(str(f, "research_status"), researchStatuses) ?? "not_started",
    status,
    sort_order: num(f, "sort_order") ?? 0,
  };
  const sb = db();
  const res = id && isUuid(id) ? await sb.from("blog_clusters").update(row).eq("id", id).select("id").single() : await sb.from("blog_clusters").insert(row).select("id").single();
  if (res.error) go(lang, id ? `/editorial/clusters/${id}` : "/editorial/clusters", { err: res.error.code === "23505" ? "slugTaken" : "save" });
  await audit(me.userId, id ? "update_article_cluster" : "create_article_cluster", "blog_cluster", res.data.id, { name, status });
  done();
  go(lang, `/editorial/clusters/${res.data.id}`, { ok: "saved" });
}

export async function deleteCluster(f: FormData) {
  const { lang, me } = await staff(f, "review");
  const id = str(f, "id");
  const { count } = await db().from("blog_articles").select("id", { count: "exact", head: true }).eq("cluster_id", id);
  if (count) go(lang, `/editorial/clusters/${id}`, { err: "clusterHasArticles" });
  await db().from("blog_clusters").delete().eq("id", id);
  await audit(me.userId, "delete_article_cluster", "blog_cluster", id);
  done();
  go(lang, "/editorial/clusters", { ok: "deleted" });
}

/** Reorder articles and change their priority from the cluster page. */
export async function reorderArticles(f: FormData) {
  const { lang } = await staff(f);
  const cluster = str(f, "cluster_id");
  const sb = db();
  const ids = f.getAll("article_id").map(String).filter(isUuid);
  await Promise.all(
    ids.map((id) =>
      sb
        .from("blog_articles")
        .update({ sort_order: num(f, `order_${id}`) ?? 0, priority: Math.min(5, Math.max(1, num(f, `priority_${id}`) ?? 3)) })
        .eq("id", id)
        .eq("cluster_id", cluster),
    ),
  );
  done();
  go(lang, `/editorial/clusters/${cluster}`, { ok: "saved" });
}

// ---------------------------------------------------------------- keywords
const kwTypes = ["primary", "secondary", "synonym", "brand", "model", "technical", "long_tail"] as const;
const intents = ["informational", "commercial", "transactional", "navigational"] as const;

export async function saveKeyword(f: FormData) {
  const { lang } = await staff(f);
  const cluster = str(f, "cluster_id");
  const keyword = str(f, "keyword");
  const back = str(f, "back") || `/editorial/clusters/${cluster}`;
  if (!isUuid(cluster) || !keyword) go(lang, back, { err: "keyword" });
  const volume = num(f, "search_volume");
  const kd = num(f, "keyword_difficulty");
  const source = str(f, "source");
  if ((volume !== null || kd !== null) && !source) go(lang, back, { err: "metricSource" });
  const target = str(f, "target_article_id");
  const row = {
    cluster_id: cluster,
    keyword,
    language: oneOf(str(f, "language"), LANGS) ?? "en",
    keyword_type: oneOf(str(f, "keyword_type"), kwTypes) ?? "secondary",
    search_intent: oneOf(str(f, "search_intent"), intents),
    target_article_id: isUuid(target) ? target : null,
    search_volume: volume,
    keyword_difficulty: kd,
    source: nul(source),
    notes: nul(str(f, "notes")),
  };
  const id = str(f, "id");
  const sb = db();
  const res = isUuid(id) ? await sb.from("blog_article_keywords").update(row).eq("id", id) : await sb.from("blog_article_keywords").insert(row);
  if (res.error) go(lang, back, { err: res.error.code === "23505" ? "primaryTaken" : "save" });
  go(lang, back, { ok: "saved" });
}

export async function deleteKeyword(f: FormData) {
  const { lang } = await staff(f);
  await db().from("blog_article_keywords").delete().eq("id", str(f, "id"));
  go(lang, str(f, "back") || "/editorial/keywords", { ok: "deleted" });
}

// ---------------------------------------------------------------- articles
const articleTypes = ["guide", "comparison", "buying_guide", "technical", "application"] as const;

export async function createArticle(f: FormData) {
  const { lang, me } = await staff(f);
  const cluster = str(f, "cluster_id");
  if (!isUuid(cluster)) go(lang, "/editorial/clusters", { err: "save" });
  const kw = str(f, "primary_keyword");
  const sb = db();
  const { count } = await sb.from("blog_articles").select("id", { count: "exact", head: true }).eq("cluster_id", cluster);
  const { data, error } = await sb
    .from("blog_articles")
    .insert({
      cluster_id: cluster,
      article_type: oneOf(str(f, "article_type"), articleTypes) ?? "guide",
      search_intent: oneOf(str(f, "search_intent"), intents) ?? "informational",
      primary_keyword: nul(kw),
      priority: Math.min(5, Math.max(1, num(f, "priority") ?? 3)),
      sort_order: (count ?? 0) + 1,
      author_id: me.userId,
    })
    .select("id")
    .single();
  if (error) go(lang, `/editorial/clusters/${cluster}`, { err: error.code === "23505" ? "primaryTaken" : "save" });
  const title = str(f, "title");
  const tl = oneOf(str(f, "title_language"), LANGS) ?? "en";
  if (title) await sb.from("blog_article_translations").insert({ article_id: data.id, language: tl, title, slug: await freeSlug(slugify(title) || `article-${data.id.slice(0, 8)}`, tl, data.id) });
  await audit(me.userId, "create_article", "blog_article", data.id, { cluster, primary_keyword: kw });
  done();
  go(lang, `/editorial/articles/${data.id}`, { tab: tl, ok: "created" });
}

async function freeSlug(base: string, language: string, articleId: string): Promise<string> {
  let slug = reservedSlugs.includes(base) ? `${base}-guide` : base;
  for (let n = 2; n < 50; n++) {
    const { data } = await db().from("blog_article_translations").select("article_id").eq("language", language).eq("slug", slug).maybeSingle();
    if (!data || data.article_id === articleId) return slug;
    slug = `${base}-${n}`;
  }
  return `${base}-${articleId.slice(0, 6)}`;
}

export async function saveArticleMeta(f: FormData) {
  const { lang, me } = await staff(f);
  const id = str(f, "id");
  if (!(await editable(me, id))) go(lang, `/editorial/articles/${id}`, { err: "locked" });
  const cluster = str(f, "cluster_id");
  const patch = {
    article_type: oneOf(str(f, "article_type"), articleTypes) ?? "guide",
    search_intent: oneOf(str(f, "search_intent"), intents) ?? "informational",
    primary_keyword: nul(str(f, "primary_keyword")),
    priority: Math.min(5, Math.max(1, num(f, "priority") ?? 3)),
    sort_order: num(f, "sort_order") ?? 0,
    ...(isUuid(cluster) ? { cluster_id: cluster } : {}),
  };
  const { error } = await db().from("blog_articles").update(patch).eq("id", id);
  if (error) go(lang, `/editorial/articles/${id}`, { err: error.code === "23505" ? "primaryTaken" : "save" });
  done();
  go(lang, `/editorial/articles/${id}`, { tab: str(f, "tab") || "en", ok: "saved" });
}

/** Addresses of this article's own uploaded images: covers, and images in the current text and older revisions. */
async function articleImages(articleId: string): Promise<string[]> {
  const [{ data: ts }, { data: rs }] = await Promise.all([
    db().from("blog_article_translations").select("cover_image_path,content_markdown").eq("article_id", articleId),
    db().from("blog_article_revisions").select("content_snapshot").eq("article_id", articleId),
  ]);
  const texts = [...(ts ?? []).map((t) => t.content_markdown), ...(rs ?? []).map((r) => (r.content_snapshot as { content_markdown?: string } | null)?.content_markdown)];
  const inText = texts.flatMap((x) => String(x ?? "").match(/https:\/\/[^\s"()<>|\]]+/g) ?? []);
  return [...new Set([...(ts ?? []).map((t) => mediaUrl(t.cover_image_path)), ...inText])].filter((u): u is string => Boolean(u?.includes(`/articles/${articleId}/`)));
}

/** Removes the article's image files that no article (or older revision) uses any more. */
async function removeUnusedImages(urls: string[], articleId: string) {
  const unused: string[] = [];
  for (const url of urls) {
    // The file name is unique, and matches both a full address and a path inside the bucket.
    const like = `%${url.slice(url.lastIndexOf("/") + 1).replace(/[\\%_]/g, "\\$&")}%`;
    const uses = await Promise.all([
      db().from("blog_article_translations").select("id").ilike("cover_image_path", like).limit(1),
      db().from("blog_article_translations").select("id").ilike("content_markdown", like).limit(1),
      db().from("blog_article_revisions").select("id").ilike("content_snapshot->>content_markdown", like).limit(1),
    ]);
    if (uses.every((u) => !u.error && !u.data?.length)) unused.push(url);
  }
  removeImages(unused, `articles/${articleId}`, MEDIA_BUCKET);
}

export async function deleteArticle(f: FormData) {
  const { lang, me } = await staff(f);
  const id = str(f, "id");
  const { data: a } = await db().from("blog_articles").select("cluster_id,status,published_at,author_id").eq("id", id).maybeSingle();
  if (!a) go(lang, "/editorial");
  const images = await articleImages(id);
  const neverPublished = a.status === "draft" && !a.published_at;
  if (me.articleRole === "admin" && !neverPublished) {
    // Admins may delete any article permanently (the button asks them to confirm first).
    const { error } = await db().rpc("admin_delete_article", { a_id: id });
    if (error) go(lang, `/editorial/articles/${id}`, { err: error.code === "PGRST202" ? "needMigration008" : "deleteFailed" });
    await audit(me.userId, "delete_article_permanently", "blog_article", id);
    await removeUnusedImages(images, id);
    done();
    go(lang, `/editorial/clusters/${a.cluster_id}`, { ok: "deleted" });
  }
  if (!neverPublished) go(lang, `/editorial/articles/${id}`, { err: "deleteDraftOnly" });
  if (!canReview(me.articleRole) && a.author_id !== me.userId) go(lang, `/editorial/articles/${id}`, { err: "forbidden" });
  const { error } = await db().from("blog_articles").delete().eq("id", id);
  if (error) go(lang, `/editorial/articles/${id}`, { err: "deleteDraftOnly" });
  await audit(me.userId, "delete_article", "blog_article", id);
  await removeUnusedImages(images, id);
  done();
  go(lang, `/editorial/clusters/${a.cluster_id}`, { ok: "deleted" });
}

// ---------------------------------------------------------------- translations
const imageTypes: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };

async function upload(file: FormDataEntryValue | null, folder: string, allowPdf = false): Promise<string | null> {
  if (!file || typeof file === "string" || file.size === 0) return null;
  const ext = imageTypes[file.type];
  if (!ext || (ext === "pdf" && !allowPdf)) throw new Error("badFile");
  if (file.size > 8 * 1024 * 1024) throw new Error("fileTooBig");
  const base = (file.name || "file").replace(/\.[^.]+$/, "");
  const name = `${folder}/${slugify(base).replace(/[^a-z0-9-]/g, "") || "file"}-${crypto.randomUUID().slice(0, 8)}`;
  // Images go to Cloudinary (a full address is saved); PDF files stay in Supabase.
  const hosted = ext === "pdf" ? null : await uploadToCloudinary(file, name, 1600);
  if (hosted) return hosted;
  const sb = createAdminClient();
  const { data: bucket } = await sb.storage.getBucket(MEDIA_BUCKET);
  if (!bucket) await sb.storage.createBucket(MEDIA_BUCKET, { public: true, fileSizeLimit: 8 * 1024 * 1024, allowedMimeTypes: Object.keys(imageTypes) });
  const path = `${name}.${ext}`;
  const { error } = await sb.storage.from(MEDIA_BUCKET).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error(error.message);
  return path;
}

export async function saveTranslation(f: FormData) {
  const { lang, me } = await staff(f);
  const articleId = str(f, "article_id");
  const language = oneOf(str(f, "language"), LANGS);
  const back = `/editorial/articles/${articleId}`;
  if (!isUuid(articleId) || !language) go(lang, "/editorial");
  const status = await editable(me, articleId);
  if (!status) go(lang, back, { tab: language, err: "locked" });
  const title = str(f, "title");
  if (!title) go(lang, back, { tab: language, err: "title" });

  let slug = str(f, "slug").toLowerCase().normalize("NFC");
  slug = slug ? slugify(slug) : slugify(title);
  if (!slugPattern.test(slug) || reservedSlugs.includes(slug)) go(lang, back, { tab: language, err: "slug" });
  const sb = db();
  const { data: clash } = await sb.from("blog_article_translations").select("article_id").eq("language", language).eq("slug", slug).neq("article_id", articleId).maybeSingle();
  if (clash) go(lang, back, { tab: language, err: "slugTaken" });

  const canonical = str(f, "canonical_url");
  if (canonical && !/^https:\/\/\S+$/.test(canonical)) go(lang, back, { tab: language, err: "canonical" });

  const markdown = str(f, "content_markdown");
  const blocks: Block[] = parseMarkdown(markdown);

  let cover: string | null | undefined;
  try {
    cover = await upload(f.get("cover_file"), `articles/${articleId}`);
  } catch (e) {
    go(lang, back, { tab: language, err: (e as Error).message === "fileTooBig" ? "fileTooBig" : "badFile" });
  }
  const keepCover = str(f, "remove_cover") ? null : str(f, "cover_image_path") || null;

  const { data: prev } = await sb.from("blog_article_translations").select("*").eq("article_id", articleId).eq("language", language).maybeSingle();
  const row = {
    article_id: articleId,
    language,
    title,
    slug,
    excerpt: nul(str(f, "excerpt")) ?? (autoExcerpt(blocks) || null),
    meta_description: nul(str(f, "meta_description")),
    seo_title: nul(str(f, "seo_title")),
    h1: nul(str(f, "h1")) ?? title,
    content: blocks,
    content_markdown: markdown,
    content_html: null,
    secondary_keywords: csv(str(f, "secondary_keywords")),
    canonical_url: nul(canonical),
    og_title: nul(str(f, "og_title")),
    og_description: nul(str(f, "og_description")),
    cover_image_path: cover ?? keepCover,
    cover_image_alt: nul(str(f, "cover_image_alt")),
    author_display_name: nul(str(f, "author_display_name")),
    last_reviewed_at: str(f, "mark_reviewed") ? new Date().toISOString() : prev?.last_reviewed_at ?? null,
    reading_time_minutes: readingMinutes(blocks),
    is_indexable: str(f, "is_indexable") === "1",
  };
  const res = prev ? await sb.from("blog_article_translations").update(row).eq("id", prev.id).select("id").single() : await sb.from("blog_article_translations").insert(row).select("id").single();
  if (res.error) go(lang, back, { tab: language, err: res.error.code === "23505" ? "slugTaken" : "save" });

  const oldCover = mediaUrl(prev?.cover_image_path);
  if (oldCover && prev.cover_image_path !== row.cover_image_path) await removeUnusedImages([oldCover], articleId);

  // Revision history: keep what was there before this save.
  if (prev && (prev.content_markdown ?? "") !== markdown) {
    const { data: last } = await sb.from("blog_article_revisions").select("revision_number").eq("translation_id", prev.id).order("revision_number", { ascending: false }).limit(1).maybeSingle();
    await sb.from("blog_article_revisions").insert({
      article_id: articleId,
      translation_id: prev.id,
      revision_number: (last?.revision_number ?? 0) + 1,
      content_snapshot: { title: prev.title, h1: prev.h1, seo_title: prev.seo_title, meta_description: prev.meta_description, excerpt: prev.excerpt, content_markdown: prev.content_markdown, updated_at: prev.updated_at },
      changed_by: me.userId,
      change_summary: nul(str(f, "change_summary")),
    });
  }
  await rebuildClaims(articleId);
  // A writer's change to an approved or scheduled article goes back to review.
  if (!canReview(me.articleRole) && ["approved", "scheduled"].includes(status)) {
    await sb.from("blog_articles").update({ status: "in_review", reviewer_id: null, reviewed_at: null }).eq("id", articleId);
  }
  done();
  go(lang, back, { tab: language, ok: "saved" });
}

export async function restoreRevision(f: FormData) {
  const { lang, me } = await staff(f);
  const id = str(f, "id");
  const { data: r } = await db().from("blog_article_revisions").select("article_id,translation_id,content_snapshot").eq("id", id).maybeSingle();
  if (!r || !(await editable(me, r.article_id))) go(lang, "/editorial", { err: "locked" });
  const { data: cur } = await db().from("blog_article_translations").select("*").eq("id", r.translation_id).maybeSingle();
  if (!cur) go(lang, `/editorial/articles/${r.article_id}`, { err: "save" });
  const snap = r.content_snapshot as Record<string, string | null>;
  const { data: last } = await db().from("blog_article_revisions").select("revision_number").eq("translation_id", cur.id).order("revision_number", { ascending: false }).limit(1).maybeSingle();
  await db().from("blog_article_revisions").insert({
    article_id: r.article_id,
    translation_id: cur.id,
    revision_number: (last?.revision_number ?? 0) + 1,
    content_snapshot: { title: cur.title, h1: cur.h1, seo_title: cur.seo_title, meta_description: cur.meta_description, excerpt: cur.excerpt, content_markdown: cur.content_markdown, updated_at: cur.updated_at },
    changed_by: me.userId,
    change_summary: "Before restoring an older revision",
  });
  const blocks = parseMarkdown(snap.content_markdown ?? "");
  await db()
    .from("blog_article_translations")
    .update({ title: snap.title ?? cur.title, h1: snap.h1, seo_title: snap.seo_title, meta_description: snap.meta_description, excerpt: snap.excerpt, content_markdown: snap.content_markdown, content: blocks, reading_time_minutes: readingMinutes(blocks) })
    .eq("id", cur.id);
  await rebuildClaims(r.article_id);
  done();
  go(lang, `/editorial/articles/${r.article_id}`, { tab: cur.language, ok: "restored" });
}

export async function uploadMedia(f: FormData) {
  const { lang } = await staff(f);
  const articleId = str(f, "article_id");
  const tab = str(f, "tab") || "en";
  try {
    const path = await upload(f.get("file"), `articles/${articleId}`, true);
    if (!path) go(lang, `/editorial/articles/${articleId}`, { tab, err: "badFile" });
    go(lang, `/editorial/articles/${articleId}`, { tab, uploaded: mediaUrl(path) ?? "" });
  } catch (e) {
    if ((e as { digest?: string }).digest?.startsWith("NEXT_REDIRECT")) throw e;
    go(lang, `/editorial/articles/${articleId}`, { tab, err: (e as Error).message === "fileTooBig" ? "fileTooBig" : "badFile" });
  }
}

// ---------------------------------------------------------------- sources
const sourceTypes = ["official_product_page", "official_pdf", "catalogue", "official_company_page", "authorized_distributor", "independent"] as const;
const docTypes = ["web_page", "pdf", "datasheet", "manual", "catalogue"] as const;
const verifyStatuses = ["verified", "conflicting", "unverified"] as const;

export async function saveSource(f: FormData) {
  const { lang, me } = await staff(f);
  const articleId = str(f, "article_id");
  const back = str(f, "back") || `/editorial/articles/${articleId}`;
  const tab = str(f, "tab") || "en";
  if (!(await editable(me, articleId))) go(lang, back, { tab, err: "locked" });
  const url = str(f, "source_url");
  if (!/^https?:\/\/\S+$/.test(url) || !str(f, "source_title")) go(lang, back, { tab, err: "source" });
  // A homepage cannot prove a model's specifications.
  const isHome = /^https?:\/\/[^/]+\/?$/.test(url);
  const type = oneOf(str(f, "source_type"), sourceTypes) ?? "official_product_page";
  if (isHome && type !== "official_company_page") go(lang, back, { tab, err: "homepage" });
  const status = oneOf(str(f, "verification_status"), verifyStatuses) ?? "unverified";
  const id = str(f, "id");
  const sb = db();
  const { data: prev } = isUuid(id) ? await sb.from("blog_article_sources").select("verification_status,verified_at").eq("id", id).maybeSingle() : { data: null };
  let ref = num(f, "ref_number");
  if (!ref) {
    const { data: last } = await sb.from("blog_article_sources").select("ref_number").eq("article_id", articleId).order("ref_number", { ascending: false }).limit(1).maybeSingle();
    ref = (last?.ref_number ?? 0) + 1;
  }
  const row = {
    article_id: articleId,
    ref_number: ref,
    source_title: str(f, "source_title"),
    source_url: url,
    source_type: type,
    manufacturer_name: nul(str(f, "manufacturer_name")),
    product_name: nul(str(f, "product_name")),
    model_name: nul(str(f, "model_name")),
    document_type: oneOf(str(f, "document_type"), docTypes) ?? "web_page",
    verification_status: status,
    verified_at: status === "unverified" ? null : str(f, "rechecked") || !prev || prev.verification_status !== status ? new Date().toISOString() : prev.verified_at,
    notes: nul(str(f, "notes")),
  };
  const res = isUuid(id) ? await sb.from("blog_article_sources").update(row).eq("id", id) : await sb.from("blog_article_sources").insert(row);
  if (res.error) go(lang, back, { tab, err: res.error.code === "23505" ? "refTaken" : "save" });
  await rebuildClaims(articleId);
  done();
  go(lang, back, { tab, ok: "saved" });
}

export async function deleteSource(f: FormData) {
  const { lang, me } = await staff(f);
  const articleId = str(f, "article_id");
  if (!(await editable(me, articleId))) go(lang, `/editorial/articles/${articleId}`, { err: "locked" });
  await db().from("blog_article_sources").delete().eq("id", str(f, "id")).eq("article_id", articleId);
  await rebuildClaims(articleId);
  done();
  go(lang, `/editorial/articles/${articleId}`, { tab: str(f, "tab") || "en", ok: "deleted" });
}

// ---------------------------------------------------------------- FAQs and internal links
export async function saveFaq(f: FormData) {
  const { lang, me } = await staff(f);
  const articleId = str(f, "article_id");
  const language = oneOf(str(f, "language"), LANGS) ?? "en";
  if (!(await editable(me, articleId))) go(lang, `/editorial/articles/${articleId}`, { tab: language, err: "locked" });
  const question = str(f, "question");
  const answer = str(f, "answer");
  if (!question || !answer) go(lang, `/editorial/articles/${articleId}`, { tab: language, err: "faq" });
  const row = { article_id: articleId, language, question, answer, sort_order: num(f, "sort_order") ?? 0 };
  const id = str(f, "id");
  if (isUuid(id)) await db().from("blog_article_faqs").update(row).eq("id", id);
  else await db().from("blog_article_faqs").insert(row);
  done();
  go(lang, `/editorial/articles/${articleId}`, { tab: language, ok: "saved" });
}

export async function deleteFaq(f: FormData) {
  const { lang, me } = await staff(f);
  const articleId = str(f, "article_id");
  if (!(await editable(me, articleId))) go(lang, `/editorial/articles/${articleId}`, { err: "locked" });
  await db().from("blog_article_faqs").delete().eq("id", str(f, "id")).eq("article_id", articleId);
  done();
  go(lang, `/editorial/articles/${articleId}`, { tab: str(f, "tab") || "en", ok: "deleted" });
}

export async function saveLink(f: FormData) {
  const { lang, me } = await staff(f);
  const articleId = str(f, "article_id");
  const language = oneOf(str(f, "language"), LANGS) ?? "en";
  if (!(await editable(me, articleId))) go(lang, `/editorial/articles/${articleId}`, { tab: language, err: "locked" });
  const type = oneOf(str(f, "target_type"), linkTypes) as LinkType | null;
  const anchor = str(f, "anchor_text");
  if (!type || !anchor) go(lang, `/editorial/articles/${articleId}`, { tab: language, err: "link" });
  const target = await resolveLink(type, str(f, "target"), language);
  if (!target) go(lang, `/editorial/articles/${articleId}`, { tab: language, err: "linkMissing" });
  await db().from("blog_article_internal_links").insert({
    article_id: articleId,
    language,
    target_type: type,
    target_id: target.id,
    target_url: target.url,
    anchor_text: anchor,
    placement: nul(str(f, "placement")),
    sort_order: num(f, "sort_order") ?? 0,
  });
  done();
  go(lang, `/editorial/articles/${articleId}`, { tab: language, ok: "saved" });
}

export async function deleteLink(f: FormData) {
  const { lang, me } = await staff(f);
  const articleId = str(f, "article_id");
  if (!(await editable(me, articleId))) go(lang, `/editorial/articles/${articleId}`, { err: "locked" });
  await db().from("blog_article_internal_links").delete().eq("id", str(f, "id")).eq("article_id", articleId);
  done();
  go(lang, `/editorial/articles/${articleId}`, { tab: str(f, "tab") || "en", ok: "deleted" });
}

// ---------------------------------------------------------------- workflow
const transitions: Record<string, { from: string[]; review: boolean }> = {
  submit: { from: ["draft"], review: false },
  request_changes: { from: ["in_review", "approved", "scheduled"], review: true },
  approve: { from: ["in_review"], review: true },
  schedule: { from: ["approved", "scheduled"], review: true },
  publish: { from: ["approved", "scheduled"], review: true },
  unpublish: { from: ["published"], review: true },
  archive: { from: ["draft", "in_review", "approved", "scheduled", "published"], review: true },
  restore: { from: ["archived"], review: true },
};

export async function articleWorkflow(f: FormData) {
  const { lang, me } = await staff(f);
  const id = str(f, "id");
  const action = str(f, "action");
  const tab = str(f, "tab") || "en";
  const back = `/editorial/articles/${id}`;
  const rule = transitions[action];
  if (!rule || !isUuid(id)) go(lang, back, { tab, err: "save" });
  if (rule.review && !canReview(me.articleRole)) go(lang, back, { tab, err: "forbidden" });
  // Articles inserted by SQL never went through saveTranslation, so keep the claim table current here.
  if (["submit", "approve", "schedule", "publish"].includes(action)) await rebuildClaims(id);
  const r = await readiness(id, { forPublish: false });
  if (!r) go(lang, "/editorial");
  if (!rule.from.includes(r.status)) go(lang, back, { tab, err: "badState" });

  // Approve, schedule and publish require every blocking check to pass (sources verified, translations complete…).
  if (["approve", "schedule", "publish"].includes(action) && blockers(r.checks).length) go(lang, back, { tab, err: "notReady" });

  const now = new Date().toISOString();
  const sb = db();
  let patch: Record<string, unknown> = {};
  switch (action) {
    case "submit":
      patch = { status: "in_review" };
      break;
    case "request_changes":
      patch = { status: "draft", reviewer_id: null, reviewed_at: null, scheduled_at: null };
      break;
    case "approve":
      patch = { status: "approved", reviewer_id: me.userId, reviewed_at: now };
      break;
    case "schedule": {
      const when = str(f, "scheduled_at");
      const tz = num(f, "tz_offset") ?? 0; // minutes, from the browser (Date.getTimezoneOffset)
      const at = when ? new Date(new Date(`${when}:00Z`).getTime() + tz * 60000) : null;
      if (!at || Number.isNaN(at.getTime()) || at.getTime() < Date.now() + 60000) go(lang, back, { tab, err: "scheduleTime" });
      patch = { status: "scheduled", scheduled_at: at.toISOString() };
      break;
    }
    case "publish":
      patch = { status: "published", published_at: now, scheduled_at: null };
      break;
    case "unpublish":
      patch = { status: "archived" };
      break;
    case "archive":
      patch = { status: "archived", scheduled_at: null };
      break;
    case "restore":
      patch = { status: "draft", reviewer_id: null, reviewed_at: null };
      break;
  }
  if (action === "publish" || action === "schedule") {
    // the topic page must be public for the article to show
    const { data: a } = await sb.from("blog_articles").select("cluster_id,published_at").eq("id", id).single();
    if (a) await sb.from("blog_clusters").update({ status: "active" }).eq("id", a.cluster_id).eq("status", "draft");
    if (action === "publish" && a?.published_at) patch.published_at = a.published_at; // keep the original date on re-publish
  }
  const { error } = await sb.from("blog_articles").update(patch).eq("id", id);
  if (error) go(lang, back, { tab, err: "save" });
  await audit(me.userId, `article_${action}`, "blog_article", id, patch);
  done();
  go(lang, back, { tab, ok: action });
}

// ---------------------------------------------------------------- team (admins only)
export async function saveStaff(f: FormData) {
  const { lang, me } = await staff(f, "admin");
  const email = str(f, "email").toLowerCase();
  const role = oneOf(str(f, "role"), ["writer", "reviewer"] as const);
  if (!email || !role) go(lang, "/editorial/team", { err: "save" });
  const sb = createAdminClient();
  let userId: string | null = null;
  for (let page = 1; page < 50 && !userId; page++) {
    const { data } = await sb.auth.admin.listUsers({ page, perPage: 200 });
    const u = data?.users.find((x) => (x.email ?? "").toLowerCase() === email);
    if (u) userId = u.id;
    if (!data || data.users.length < 200) break;
  }
  if (!userId) go(lang, "/editorial/team", { err: "noUser" });
  const { error } = await sb.from("article_staff").upsert({ user_id: userId, role });
  if (error) go(lang, "/editorial/team", { err: "save" });
  await audit(me.userId, "set_article_role", "profile", userId, { role });
  go(lang, "/editorial/team", { ok: "saved" });
}

export async function removeStaff(f: FormData) {
  const { lang, me } = await staff(f, "admin");
  const id = str(f, "user_id");
  await db().from("article_staff").delete().eq("user_id", id);
  await audit(me.userId, "remove_article_role", "profile", id);
  go(lang, "/editorial/team", { ok: "deleted" });
}
