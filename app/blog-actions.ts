"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { href, type Lang } from "@/lib/i18n";
import { db, requireAdmin, str } from "@/lib/session";

const slugify = (value: string) => value.toLowerCase().trim()
  .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 90);

export async function saveBlogPostAction(form: FormData) {
  const lang = (str(form, "lang") === "ar" ? "ar" : "en") as Lang;
  const admin = await requireAdmin(lang);
  const id = str(form, "id");
  const titleEn = str(form, "title_en");
  const titleAr = str(form, "title_ar");
  const slug = slugify(str(form, "slug") || titleEn || titleAr);
  if (!titleEn || !titleAr || !slug) redirect(href(lang, "/admin/blog/new") + "?error=required");

  const status = ["draft", "published", "scheduled", "archived"].includes(str(form, "status")) ? str(form, "status") : "draft";
  const scheduledAt = str(form, "scheduled_at") || null;
  const publishedAt = status === "published" ? new Date().toISOString() : status === "scheduled" ? scheduledAt : null;
  const row = {
    slug, title_en: titleEn, title_ar: titleAr,
    excerpt_en: str(form, "excerpt_en") || null, excerpt_ar: str(form, "excerpt_ar") || null,
    content_en: str(form, "content_en"), content_ar: str(form, "content_ar"),
    cover_image_url: str(form, "cover_image_url") || null, og_image_url: str(form, "og_image_url") || str(form, "cover_image_url") || null,
    author_name: str(form, "author_name") || "Tawreedy Editorial Team",
    category_id: str(form, "category_id") || null,
    status, scheduled_at: scheduledAt, published_at: publishedAt,
    seo_title_en: str(form, "seo_title_en") || null, seo_title_ar: str(form, "seo_title_ar") || null,
    seo_description_en: str(form, "seo_description_en") || null, seo_description_ar: str(form, "seo_description_ar") || null,
    focus_keyword_en: str(form, "focus_keyword_en") || null, focus_keyword_ar: str(form, "focus_keyword_ar") || null,
    secondary_keywords_en: str(form, "secondary_keywords_en").split(/[,،\n]/).map(x=>x.trim()).filter(Boolean),
    secondary_keywords_ar: str(form, "secondary_keywords_ar").split(/[,،\n]/).map(x=>x.trim()).filter(Boolean),
    canonical_url: str(form, "canonical_url") || null,
    noindex: form.get("noindex") === "on",
    created_by: admin.userId,
  };
  const sb = db();
  const result = id
    ? await sb.from("blog_posts").update(row).eq("id", id)
    : await sb.from("blog_posts").insert(row);
  if (result.error) redirect(href(lang, "/admin/blog/new") + "?error=" + encodeURIComponent(result.error.message));
  const { data: saved } = await sb.from("blog_posts").select("id").eq("slug", slug).single();
  if (saved) {
    const enTags = str(form, "tags_en").split(/[,،\\n]/).map(x=>x.trim()).filter(Boolean).slice(0,20);
    const arTags = str(form, "tags_ar").split(/[,،\\n]/).map(x=>x.trim()).filter(Boolean).slice(0,20);
    const tagRows = enTags.map((name_en, i) => ({ name_en, name_ar: arTags[i] || name_en, slug: slugify(name_en) || `tag-${i}` }));
    if (tagRows.length) {
      const { data: tags } = await sb.from("blog_tags").upsert(tagRows, { onConflict: "slug" }).select("id");
      await sb.from("blog_post_tags").delete().eq("post_id", saved.id);
      if (tags?.length) await sb.from("blog_post_tags").insert(tags.map(t => ({ post_id: saved.id, tag_id: t.id })));
    }
  if (result.error) redirect(href(lang, "/admin/blog/new") + "?error=" + encodeURIComponent(result.error.message));
  revalidatePath("/"); revalidatePath("/ar"); revalidatePath("/blog"); revalidatePath("/ar/blog"); revalidatePath("/sitemap.xml");
  redirect(href(lang, "/admin/blog") + "?saved=1");
}

export async function setBlogPostStatusAction(form: FormData) {
  const lang = (str(form, "lang") === "ar" ? "ar" : "en") as Lang;
  await requireAdmin(lang);
  const id = str(form, "id");
  const status = ["draft", "published", "archived"].includes(str(form, "status")) ? str(form, "status") : "draft";
  await db().from("blog_posts").update({ status, published_at: status === "published" ? new Date().toISOString() : null }).eq("id", id);
  revalidatePath("/"); revalidatePath("/ar"); revalidatePath("/blog"); revalidatePath("/ar/blog"); revalidatePath("/sitemap.xml");
  redirect(href(lang, "/admin/blog"));
}
