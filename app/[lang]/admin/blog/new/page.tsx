import { db, requireAdmin } from "@/lib/session";
import { tr, type Lang } from "@/lib/i18n";
import { saveBlogPostAction } from "@/app/blog-actions";

export const metadata = { title: "Create article" };

export default async function NewBlogPost({ params, searchParams }: { params: Promise<{lang:string}>; searchParams: Promise<{id?:string;error?:string}> }) {
  const lang=(await params).lang as Lang;
  await requireAdmin(lang);
  const query=await searchParams;
  const sb=db();
  const [{data: categories},{data: post}]=await Promise.all([
    sb.from("blog_categories").select("id,name_en,name_ar").order("name_en"),
    query.id ? sb.from("blog_posts").select("*,blog_post_tags(blog_tags(name_en,name_ar))").eq("id",query.id).maybeSingle() : Promise.resolve({data:null})
  ]);
  const p=post as any;
  const field=(name:string)=>p?.[name]??"";
  return <section className="box">
    <header className="box-head"><h1>{p?tr(lang,"Edit article","تعديل المقال"):tr(lang,"New article","مقال جديد")}</h1></header>
    <form action={saveBlogPostAction} className="box-body form">
      <input type="hidden" name="lang" value={lang}/><input type="hidden" name="id" value={query.id??""}/>
      {query.error && <p className="err">{query.error}</p>}
      <fieldset><legend>{tr(lang,"Article content · English and Arabic","محتوى المقال · الإنجليزية والعربية")}</legend>
        <div className="cols2">
          <label>Title (English)<input name="title_en" required defaultValue={field("title_en")}/></label>
          <label>العنوان (العربية)<input name="title_ar" dir="rtl" required defaultValue={field("title_ar")}/></label>
          <label>Excerpt (English)<textarea name="excerpt_en" defaultValue={field("excerpt_en")}/></label>
          <label>المقتطف (العربية)<textarea name="excerpt_ar" dir="rtl" defaultValue={field("excerpt_ar")}/></label>
          <label>Content (English)<textarea name="content_en" rows={14} required defaultValue={field("content_en")}/></label>
          <label>المحتوى (العربية)<textarea name="content_ar" dir="rtl" rows={14} required defaultValue={field("content_ar")}/></label>
        </div>
        <label>URL slug<input name="slug" required defaultValue={field("slug")}/></label>
        <div className="cols2">
          <label>Cover image URL<input type="url" name="cover_image_url" defaultValue={field("cover_image_url")}/></label>
          <label>Open Graph / Twitter image URL<input type="url" name="og_image_url" defaultValue={field("og_image_url")}/></label>
          <label>Author<input name="author_name" defaultValue={field("author_name")||"Tawreedy Editorial Team"}/></label>
          <label>Category<select name="category_id" defaultValue={field("category_id")}><option value="">—</option>{(categories??[]).map(c=><option key={c.id} value={c.id}>{lang==="ar"?c.name_ar:c.name_en}</option>)}</select></label>
          <label>Tags (English, comma separated)<input name="tags_en" defaultValue={(p?.blog_post_tags??[]).map((x:any)=>x.blog_tags?.name_en).filter(Boolean).join(", ")}/></label>
          <label>الوسوم (بالعربية، افصل بينها بفاصلة)<input name="tags_ar" dir="rtl" defaultValue={(p?.blog_post_tags??[]).map((x:any)=>x.blog_tags?.name_ar).filter(Boolean).join("، ")}/></label>
        </div>
      </fieldset>
      <fieldset><legend>SEO · Search and social metadata</legend>
        <div className="cols2">
          <label>SEO title (English)<input name="seo_title_en" maxLength={70} defaultValue={field("seo_title_en")}/></label>
          <label>عنوان SEO (العربية)<input name="seo_title_ar" dir="rtl" maxLength={70} defaultValue={field("seo_title_ar")}/></label>
          <label>Meta description (English)<textarea name="seo_description_en" maxLength={170} defaultValue={field("seo_description_en")}/></label>
          <label>وصف Meta (العربية)<textarea name="seo_description_ar" dir="rtl" maxLength={170} defaultValue={field("seo_description_ar")}/></label>
          <label>Focus keyword (English)<input name="focus_keyword_en" defaultValue={field("focus_keyword_en")}/></label>
          <label>الكلمة المفتاحية الأساسية (العربية)<input name="focus_keyword_ar" dir="rtl" defaultValue={field("focus_keyword_ar")}/></label>
          <label>Secondary keywords (comma separated)<textarea name="secondary_keywords_en" defaultValue={(field("secondary_keywords_en")||[]).join(", ")}/></label>
          <label>كلمات مفتاحية ثانوية (افصل بينها بفاصلة)<textarea name="secondary_keywords_ar" dir="rtl" defaultValue={(field("secondary_keywords_ar")||[]).join("، ")}/></label>
        </div>
        <label>Canonical URL (optional)<input type="url" name="canonical_url" defaultValue={field("canonical_url")}/></label>
        <label className="radio"><input type="checkbox" name="noindex" defaultChecked={field("noindex")}/> Exclude from search indexing (noindex)</label>
      </fieldset>
      <div className="cols2">
        <label>Status<select name="status" defaultValue={field("status")||"draft"}><option value="draft">Draft</option><option value="published">Published</option><option value="scheduled">Scheduled</option><option value="archived">Archived</option></select></label>
        <label>Schedule date/time<input type="datetime-local" name="scheduled_at" defaultValue={field("scheduled_at")?new Date(field("scheduled_at")).toISOString().slice(0,16):""}/></label>
      </div>
      <p className="muted">Write content as plain text with paragraphs. Add internal links using full Tawreedy URLs in the article copy; related articles will also be linked automatically.</p>
      <div><button className="btn btn-navy" type="submit">{tr(lang,"Save article","حفظ المقال")}</button></div>
    </form>
  </section>;
}
