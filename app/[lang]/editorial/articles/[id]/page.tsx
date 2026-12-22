import Link from "next/link";
import { smallImage } from "@/lib/images";
import { notFound } from "next/navigation";
import {
  articleWorkflow,
  deleteArticle,
  deleteFaq,
  deleteLink,
  deleteSource,
  restoreRevision,
  saveArticleMeta,
  saveFaq,
  saveLink,
  saveSource,
  saveTranslation,
  uploadMedia,
} from "@/app/article-actions";
import Box from "@/components/Box";
import ConfirmButton from "@/components/ConfirmButton";
import EditorialNotice from "@/components/EditorialNotice";
import TzOffset from "@/components/TzOffset";
import { docTypeLabels, intentLabels, mediaUrl, pickL, sourceTypeLabels, statusLabels, typeLabels, verifyLabels } from "@/lib/articles/data";
import { canReview, readiness, requireStaff } from "@/lib/articles/server";
import { fmtDate } from "@/lib/dashdata";
import { href, tr, type Lang } from "@/lib/i18n";
import { db, isUuid } from "@/lib/session";

export const metadata = { title: "Article editor" };

type SP = { tab?: string; ok?: string; err?: string; uploaded?: string };

const linkTypeLabels: Record<string, { en: string; ar: string; hint: string }> = {
  category: { en: "Category", ar: "فئة", hint: "category slug, e.g. laboratory-equipment" },
  product: { en: "Product", ar: "منتج", hint: "product link or id" },
  supplier: { en: "Supplier", ar: "مورد", hint: "supplier link or id" },
  article: { en: "Article", ar: "مقال", hint: "article slug or id (must be published)" },
  buying_request: { en: "Buying request", ar: "طلب شراء", hint: "buying request link or id" },
  page: { en: "Site page", ar: "صفحة في الموقع", hint: "/products, /suppliers, /post-request, /join, /categories, /articles…" },
};

export default async function ArticleEditor({ params, searchParams }: { params: Promise<{ lang: string; id: string }>; searchParams: Promise<SP> }) {
  const { lang: l, id } = await params;
  const lang = l as Lang;
  const sp = await searchParams;
  const me = await requireStaff(lang);
  if (!isUuid(id)) notFound();
  const tab: Lang = sp.tab === "ar" ? "ar" : sp.tab === "en" ? "en" : lang;
  const sb = db();
  const [{ data: a }, { data: ts }, { data: sources }, { data: claims }, { data: faqs }, { data: links }, { data: clusters }, ready] = await Promise.all([
    sb.from("blog_articles").select("*,cluster:blog_clusters(id,name,slug,status)").eq("id", id).maybeSingle(),
    sb.from("blog_article_translations").select("*").eq("article_id", id),
    sb.from("blog_article_sources").select("*").eq("article_id", id).order("ref_number"),
    sb.from("blog_article_claim_sources").select("id,language,claim_text,section_identifier,position,source:blog_article_sources(ref_number)").eq("article_id", id).order("language").order("position"),
    sb.from("blog_article_faqs").select("*").eq("article_id", id).eq("language", tab).order("sort_order"),
    sb.from("blog_article_internal_links").select("*").eq("article_id", id).eq("language", tab).order("sort_order"),
    sb.from("blog_clusters").select("id,name").order("name"),
    readiness(id),
  ]);
  if (!a) notFound();
  const t = (ts ?? []).find((x) => x.language === tab) ?? null;
  const { data: revisions } = t
    ? await sb.from("blog_article_revisions").select("id,revision_number,change_summary,created_at,changed_by").eq("translation_id", t.id).order("revision_number", { ascending: false }).limit(20)
    : { data: [] };
  const reviewer = canReview(me.articleRole);
  const locked = !reviewer && ["approved", "scheduled", "published"].includes(a.status);
  const checks = ready?.checks ?? [];
  const blocking = checks.filter((c) => c.level === "block" && !c.ok && c.key !== "review");
  const title = (ts ?? []).find((x) => x.language === lang)?.title ?? (ts ?? [])[0]?.title ?? a.primary_keyword ?? tr(lang, "(untitled)", "(بدون عنوان)");
  const live = a.status === "published" || (a.status === "scheduled" && a.scheduled_at && a.scheduled_at <= new Date().toISOString());
  const hidden = (
    <>
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="tab" value={tab} />
    </>
  );
  const wf = (action: string, label: string, cls = "btn-sm") => (
    <form action={articleWorkflow} className="inline">
      {hidden}
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="action" value={action} />
      <button className={cls}>{label}</button>
    </form>
  );
  const dir = tab === "ar" ? "rtl" : "ltr";

  return (
    <>
      <div className="crumbs">
        <Link href={href(lang, "/editorial")}>{tr(lang, "Articles desk", "إدارة المقالات")}</Link> ›{" "}
        <Link href={href(lang, `/editorial/clusters/${a.cluster?.id}`)}>{a.cluster?.name}</Link> › {title}
      </div>
      <EditorialNotice lang={lang} ok={sp.ok} err={sp.err} />

      <Box
        as="h1"
        title={<>{title} <span className={`status s-${a.status}`}>{pickL(statusLabels, a.status, lang)}</span></>}
        more={
          <span className="inline-form">
            {(ts ?? []).map((x) => (
              <Link key={x.language} href={href(lang, `/editorial/articles/${id}/preview?l=${x.language}`)} target="_blank">
                {tr(lang, "Preview", "معاينة")} {x.language.toUpperCase()}
              </Link>
            ))}
            {live && (ts ?? []).map((x) => (
              <Link key={`live-${x.language}`} href={href(x.language as Lang, `/articles/${x.slug}`)} target="_blank">
                {tr(lang, "Live", "على الموقع")} {x.language.toUpperCase()}
              </Link>
            ))}
          </span>
        }
      >
        <div className="box-body">
          <div className="wf">
            {a.status === "draft" && wf("submit", tr(lang, "Submit for review", "إرسال للمراجعة"), "btn btn-navy")}
            {reviewer && a.status === "in_review" && wf("approve", tr(lang, "Approve", "اعتماد"), "btn btn-navy")}
            {reviewer && ["in_review", "approved", "scheduled"].includes(a.status) && wf("request_changes", tr(lang, "Send back to draft", "إعادة إلى مسودة"))}
            {reviewer && ["approved", "scheduled"].includes(a.status) && wf("publish", tr(lang, "Publish now", "انشر الآن"), "btn btn-orange")}
            {reviewer && a.status === "published" && wf("unpublish", tr(lang, "Unpublish (archive)", "إلغاء النشر (أرشفة)"))}
            {reviewer && ["draft", "in_review", "approved", "scheduled"].includes(a.status) && wf("archive", tr(lang, "Archive", "أرشفة"))}
            {reviewer && a.status === "archived" && wf("restore", tr(lang, "Back to draft", "إعادة إلى مسودة"))}
          </div>
          {reviewer && ["approved", "scheduled"].includes(a.status) && (
            <form action={articleWorkflow} className="inline-form" style={{ marginTop: 8 }}>
              {hidden}
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="action" value="schedule" />
              <TzOffset />
              <label className="inline-form">
                {tr(lang, "Schedule for (your local time)", "جدولة في (بتوقيتك المحلي)")}
                <input type="datetime-local" name="scheduled_at" required />
              </label>
              <button className="btn-sm">{tr(lang, "Schedule", "جدولة")}</button>
              {a.status === "scheduled" && a.scheduled_at && <span className="muted">{tr(lang, "Now set for", "مجدول حالياً في")} {fmtDate(a.scheduled_at, lang, true)} UTC</span>}
            </form>
          )}
          {!reviewer && <p className="muted small">{tr(lang, "A reviewer approves and publishes articles. Submit it for review when the checklist is green.", "المراجع هو من يعتمد المقالات وينشرها. أرسلها للمراجعة عندما تكتمل القائمة.")}</p>}
          {a.reviewer_id && a.reviewed_at && <p className="muted small">{tr(lang, "Approved on", "اعتُمد في")} {fmtDate(a.reviewed_at, lang, true)}</p>}
        </div>
        <div className="box-body">
          <strong>{tr(lang, "Publishing checklist", "قائمة التحقق قبل النشر")}</strong>{" "}
          {blocking.length ? <span className="danger">({blocking.length} {tr(lang, "to fix", "للإصلاح")})</span> : <span className="ok-text">✓ {tr(lang, "ready for approval", "جاهز للاعتماد")}</span>}
          <ul className="checklist">
            {checks.map((c) => (
              <li key={c.key} className={c.ok ? "c-ok" : c.level === "block" ? "c-block" : "c-warn"}>
                {c.ok ? "✓" : c.level === "block" ? "✗" : "!"} {lang === "ar" ? c.ar : c.en}
              </li>
            ))}
          </ul>
        </div>
      </Box>

      <Box title={tr(lang, "Article settings (shared by both languages)", "إعدادات المقال (مشتركة بين اللغتين)")}>
        <form action={saveArticleMeta} className="form box-body">
          {hidden}
          <input type="hidden" name="id" value={id} />
          <fieldset disabled={locked} className="cols2" style={{ border: 0, padding: 0, margin: 0 }}>
            <label>{tr(lang, "Primary keyword", "الكلمة الرئيسية")}<input name="primary_keyword" defaultValue={a.primary_keyword ?? ""} /></label>
            <label>{tr(lang, "Article type", "نوع المقال")}<select name="article_type" defaultValue={a.article_type}>{Object.entries(typeLabels).map(([k, v]) => <option key={k} value={k}>{v[lang]}</option>)}</select></label>
            <label>{tr(lang, "Search intent", "نية البحث")}<select name="search_intent" defaultValue={a.search_intent}>{Object.entries(intentLabels).map(([k, v]) => <option key={k} value={k}>{v[lang]}</option>)}</select></label>
            <label>{tr(lang, "Priority (1 = highest)", "الأولوية (1 = الأعلى)")}<select name="priority" defaultValue={a.priority}>{[1, 2, 3, 4, 5].map((p) => <option key={p} value={p}>{p}</option>)}</select></label>
            <label>{tr(lang, "Order in cluster", "الترتيب في المجموعة")}<input name="sort_order" type="number" defaultValue={a.sort_order} /></label>
            <label>{tr(lang, "Cluster", "المجموعة")}<select name="cluster_id" defaultValue={a.cluster_id}>{(clusters ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          </fieldset>
          {!locked && <div><button className="btn-sm">{tr(lang, "Save settings", "حفظ الإعدادات")}</button></div>}
        </form>
      </Box>

      <nav className="tabs" aria-label={tr(lang, "Language", "اللغة")}>
        {(["en", "ar"] as const).map((x) => (
          <Link key={x} href={`${href(lang, `/editorial/articles/${id}`)}?tab=${x}`} className={tab === x ? "on" : undefined}>
            {x === "en" ? "English" : "العربية"} {(ts ?? []).some((y) => y.language === x && (y.content_markdown ?? "").trim()) ? "✓" : "✗"}
          </Link>
        ))}
      </nav>

      <Box title={tab === "en" ? tr(lang, "English translation", "الترجمة الإنجليزية") : tr(lang, "Arabic translation", "الترجمة العربية")}>
        <form action={saveTranslation} className="form box-body" encType="multipart/form-data">
          {hidden}
          <input type="hidden" name="article_id" value={id} />
          <input type="hidden" name="language" value={tab} />
          <input type="hidden" name="cover_image_path" value={t?.cover_image_path ?? ""} />
          <fieldset disabled={locked} className="form" style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="cols2">
              <label>{tr(lang, "Title", "العنوان")} *<input name="title" dir={dir} defaultValue={t?.title ?? ""} required /></label>
              <label>{tr(lang, "H1 (main heading on the page)", "H1 (العنوان الرئيسي في الصفحة)")}<input name="h1" dir={dir} defaultValue={t?.h1 ?? ""} placeholder={tr(lang, "defaults to the title", "افتراضياً نفس العنوان")} /></label>
              <label>{tr(lang, "URL slug", "رابط الصفحة")}<input name="slug" dir={dir} defaultValue={t?.slug ?? ""} placeholder={tr(lang, "auto from the title", "يُنشأ تلقائياً من العنوان")} /></label>
              <label>{tr(lang, "Author shown on the page", "اسم الكاتب الظاهر")}<input name="author_display_name" dir={dir} defaultValue={t?.author_display_name ?? ""} placeholder="Tawreedy Editorial Team" /></label>
            </div>
            <fieldset className="seo-fields">
              <legend>SEO</legend>
              <div className="cols2">
                <label>{tr(lang, "SEO title (20–65 characters)", "عنوان SEO (20–65 حرفاً)")}<input name="seo_title" dir={dir} maxLength={90} defaultValue={t?.seo_title ?? ""} /></label>
                <label>{tr(lang, "Meta description (70–165 characters)", "الوصف (70–165 حرفاً)")}<textarea name="meta_description" dir={dir} maxLength={200} defaultValue={t?.meta_description ?? ""} style={{ minHeight: 60 }} /></label>
                <label>{tr(lang, "Secondary keywords (comma separated)", "كلمات ثانوية (مفصولة بفواصل)")}<input name="secondary_keywords" dir={dir} defaultValue={(t?.secondary_keywords ?? []).join(", ")} /></label>
                <label>{tr(lang, "Canonical URL override (leave empty normally)", "رابط أساسي بديل (اتركه فارغاً عادةً)")}<input name="canonical_url" dir="ltr" defaultValue={t?.canonical_url ?? ""} placeholder="https://…" /></label>
                <label>{tr(lang, "Social share title", "عنوان المشاركة")}<input name="og_title" dir={dir} defaultValue={t?.og_title ?? ""} /></label>
                <label>{tr(lang, "Social share description", "وصف المشاركة")}<input name="og_description" dir={dir} defaultValue={t?.og_description ?? ""} /></label>
              </div>
              <div className="checks">
                <label><input type="checkbox" name="is_indexable" value="1" defaultChecked={t ? t.is_indexable : true} /> {tr(lang, "Search engines may index this page", "السماح لمحركات البحث بأرشفة الصفحة")}</label>
              </div>
            </fieldset>
            <label>{tr(lang, "Excerpt (short summary under the title and in lists)", "مقتطف (ملخص قصير تحت العنوان وفي القوائم)")}<textarea name="excerpt" dir={dir} defaultValue={t?.excerpt ?? ""} style={{ minHeight: 60 }} placeholder={tr(lang, "empty = first paragraph", "فارغ = أول فقرة")} /></label>
            <div className="cols2">
              <label>{tr(lang, "Cover image (JPG/PNG/WebP, real product photos only with permission)", "صورة الغلاف (صور حقيقية بإذن فقط)")}<input type="file" name="cover_file" accept="image/jpeg,image/png,image/webp" /></label>
              <label>{tr(lang, "Cover image alt text", "النص البديل لصورة الغلاف")}<input name="cover_image_alt" dir={dir} defaultValue={t?.cover_image_alt ?? ""} /></label>
            </div>
            {t?.cover_image_path && (
              <div className="inline-form">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={smallImage(mediaUrl(t.cover_image_path) ?? "")} alt="" style={{ height: 70, border: "1px solid #DDD" }} />
                <label className="checks"><input type="checkbox" name="remove_cover" value="1" /> {tr(lang, "Remove cover", "إزالة الغلاف")}</label>
              </div>
            )}
            <label>
              {tr(lang, "Content", "المحتوى")}
              <textarea name="content_markdown" dir={dir} defaultValue={t?.content_markdown ?? ""} className="md-editor" spellCheck />
            </label>
            <details className="md-help">
              <summary>{tr(lang, "Formatting help", "مساعدة التنسيق")}</summary>
              <pre dir="ltr">{`## Section heading (H2)      ### Sub-heading (H3)
Paragraph text with **bold**, *italic* and [a link](/products?category=laboratory-equipment).
A technical fact with its source right after it.[^1]   ← [^1] = source number 1 below
- bullet item            1. numbered item
> [!NOTE]                > [!TIP]   > [!WARNING]   (callouts, text on the next "> " line)
> A quote
Table: Model comparison  (optional caption line)
| Model | Capacity | Source |
|---|---|---|
| WSC/4 | 4 L/h[^2] | Manufacturer datasheet |
![Alt text](https://…/image.jpg "Caption")
[[file:https://…/datasheet.pdf|Download the datasheet (PDF)]]
[[youtube:VIDEO_ID]]
---   (divider)`}</pre>
              <p className="muted small">
                {tr(
                  lang,
                  "Recommended structure (skip what does not fit): introduction that answers the query → product overview → manufacturers and models → technical specifications table → features → how to choose → FAQs (added below) → conclusion. Sources are listed automatically at the end.",
                  "الهيكل المقترح (تجاهل ما لا يناسب): مقدمة تجيب عن السؤال ← نظرة عامة ← المصانع والموديلات ← جدول المواصفات ← الميزات ← كيفية الاختيار ← الأسئلة الشائعة (أدناه) ← الخلاصة. المصادر تظهر تلقائياً في النهاية.",
                )}
              </p>
            </details>
            <div className="cols2">
              <label>{tr(lang, "What changed (for the history)", "ما الذي تغيّر (للسجل)")}<input name="change_summary" /></label>
              <div className="checks" style={{ alignSelf: "end" }}>
                <label><input type="checkbox" name="mark_reviewed" value="1" /> {tr(lang, "I re-checked the facts today (updates “Reviewed” date)", "راجعت المعلومات اليوم (يحدّث تاريخ المراجعة)")}</label>
              </div>
            </div>
          </fieldset>
          {locked ? (
            <p className="notebox">{tr(lang, "Approved/published: only a reviewer can edit.", "معتمد/منشور: يعدّله المراجع فقط.")}</p>
          ) : (
            <div><button className="btn btn-navy">{tr(lang, "Save draft", "حفظ")}</button> <span className="muted small">{tr(lang, "Saving never publishes. A published article updates on the site when a reviewer saves it.", "الحفظ لا ينشر المقال. المقال المنشور يتحدّث على الموقع عندما يحفظه المراجع.")}</span></div>
          )}
        </form>

        {!locked && (
          <form action={uploadMedia} className="inline-form box-body" encType="multipart/form-data">
            {hidden}
            <input type="hidden" name="article_id" value={id} />
            <label className="inline-form">{tr(lang, "Upload an image or PDF for the text", "رفع صورة أو PDF للنص")}<input type="file" name="file" accept="image/jpeg,image/png,image/webp,application/pdf" required /></label>
            <button className="btn-sm">{tr(lang, "Upload", "رفع")}</button>
            {sp.uploaded && (
              <div style={{ flexBasis: "100%" }}>
                <span className="ok-text">{tr(lang, "Uploaded. Paste this into the content:", "تم الرفع. الصق هذا في المحتوى:")}</span>
                <input readOnly dir="ltr" style={{ width: "100%" }} value={/\.pdf$/.test(sp.uploaded) ? `[[file:${sp.uploaded}|Download (PDF)]]` : `![${tr(lang, "describe the image", "صف الصورة")}](${sp.uploaded} "")`} />
              </div>
            )}
          </form>
        )}
      </Box>

      <Box title={`${tr(lang, "FAQs", "الأسئلة الشائعة")} (${tab.toUpperCase()}, ${(faqs ?? []).length})`}>
        <p className="muted small box-body" style={{ margin: 0 }}>{tr(lang, "Real buyer questions for this article's intent. They are shown on the page and added as FAQ structured data.", "أسئلة حقيقية من المشترين تخص هذا المقال. تظهر في الصفحة وتضاف كبيانات منظمة.")}</p>
        {(faqs ?? []).map((q) => (
          <div key={q.id} className="box-body faq-row">
            <form action={saveFaq} className="form">
              {hidden}
              <input type="hidden" name="article_id" value={id} />
              <input type="hidden" name="language" value={tab} />
              <input type="hidden" name="id" value={q.id} />
              <fieldset disabled={locked} className="form" style={{ border: 0, padding: 0, margin: 0 }}>
                <div className="cols2">
                  <label>{tr(lang, "Question", "السؤال")}<input name="question" dir={dir} defaultValue={q.question} /></label>
                  <label>{tr(lang, "Order", "الترتيب")}<input name="sort_order" type="number" defaultValue={q.sort_order} /></label>
                </div>
                <label>{tr(lang, "Answer", "الجواب")}<textarea name="answer" dir={dir} defaultValue={q.answer} style={{ minHeight: 60 }} /></label>
              </fieldset>
              {!locked && <div><button className="btn-sm">{tr(lang, "Save", "حفظ")}</button></div>}
            </form>
            {!locked && (
              <form action={deleteFaq}>
                {hidden}
                <input type="hidden" name="article_id" value={id} />
                <input type="hidden" name="id" value={q.id} />
                <button className="linkbtn danger">{tr(lang, "Remove", "حذف")}</button>
              </form>
            )}
          </div>
        ))}
        {!locked && (
          <form action={saveFaq} className="form box-body">
            {hidden}
            <input type="hidden" name="article_id" value={id} />
            <input type="hidden" name="language" value={tab} />
            <input type="hidden" name="sort_order" value={(faqs ?? []).length + 1} />
            <label>{tr(lang, "New question", "سؤال جديد")}<input name="question" dir={dir} required /></label>
            <label>{tr(lang, "Answer", "الجواب")}<textarea name="answer" dir={dir} required style={{ minHeight: 60 }} /></label>
            <div><button className="btn-sm">{tr(lang, "Add FAQ", "إضافة سؤال")}</button></div>
          </form>
        )}
      </Box>

      <Box title={`${tr(lang, "Internal links", "الروابط الداخلية")} (${tab.toUpperCase()}, ${(links ?? []).length})`}>
        <p className="muted small box-body" style={{ margin: 0 }}>{tr(lang, "Shown as “Related on Tawreedy” beside the article. Each link is checked against real pages when it is added and again before publishing. Links inside the text can also use [text](/path).", "تظهر في قسم “ذات صلة على توريدي”. يتم التحقق من وجود كل صفحة عند الإضافة وقبل النشر. يمكن أيضاً وضع روابط داخل النص بصيغة [نص](/مسار).")}</p>
        {(links ?? []).length > 0 && (
          <div className="tablewrap">
            <table>
              <thead><tr><th>{tr(lang, "Text", "النص")}</th><th>{tr(lang, "Type", "النوع")}</th><th>URL</th><th>{tr(lang, "Placement", "المكان")}</th><th /></tr></thead>
              <tbody>
                {(links ?? []).map((x) => (
                  <tr key={x.id}>
                    <td dir={dir}>{x.anchor_text}</td>
                    <td>{linkTypeLabels[x.target_type]?.[lang] ?? x.target_type}</td>
                    <td dir="ltr"><Link href={href(tab, x.target_url)} target="_blank">{x.target_url}</Link></td>
                    <td>{x.placement ?? "—"}</td>
                    <td>
                      {!locked && (
                        <form action={deleteLink}>
                          {hidden}
                          <input type="hidden" name="article_id" value={id} />
                          <input type="hidden" name="id" value={x.id} />
                          <button className="linkbtn danger">{tr(lang, "Remove", "حذف")}</button>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!locked && (
          <form action={saveLink} className="form box-body">
            {hidden}
            <input type="hidden" name="article_id" value={id} />
            <input type="hidden" name="language" value={tab} />
            <div className="cols2">
              <label>{tr(lang, "Link to", "رابط إلى")}<select name="target_type">{Object.entries(linkTypeLabels).map(([k, v]) => <option key={k} value={k}>{v[lang]}</option>)}</select></label>
              <label>{tr(lang, "Which page", "أي صفحة")}<input name="target" dir="ltr" required placeholder={Object.values(linkTypeLabels).map((v) => v.hint).slice(0, 2).join(" / ")} /></label>
              <label>{tr(lang, "Link text", "نص الرابط")}<input name="anchor_text" dir={dir} required /></label>
              <label>{tr(lang, "Suggested section", "القسم المقترح")}<input name="placement" dir={dir} /></label>
              <label>{tr(lang, "Order", "الترتيب")}<input name="sort_order" type="number" defaultValue={(links ?? []).length + 1} /></label>
            </div>
            <div><button className="btn-sm">{tr(lang, "Add link", "إضافة رابط")}</button></div>
          </form>
        )}
      </Box>

      <Box title={`${tr(lang, "Research sources (both languages)", "مصادر البحث (للغتين)")} (${(sources ?? []).length})`}>
        <p className="muted small box-body" style={{ margin: 0 }}>
          {tr(
            lang,
            "Cite a source in the text with [^n] right after the fact it supports. Link the exact product page or official PDF, never a homepage, and mark it Verified only after checking the figure on that page.",
            "ضع [^n] مباشرة بعد المعلومة التي يدعمها المصدر. استخدم رابط صفحة المنتج أو ملف PDF الرسمي، وليس الصفحة الرئيسية، ولا تجعل المصدر “محققاً” إلا بعد التأكد من الرقم في الصفحة.",
          )}
        </p>
        {(sources ?? []).map((s) => (
          <details key={s.id} className="box-body source-row" open={s.verification_status !== "verified"}>
            <summary>
              <strong>[^{s.ref_number}]</strong> {s.source_title}{" "}
              <span className={`status s-${s.verification_status === "verified" ? "approved" : s.verification_status === "conflicting" ? "rejected" : "pending"}`}>{pickL(verifyLabels, s.verification_status, lang)}</span>{" "}
              <span className="muted small">{[s.manufacturer_name, s.model_name].filter(Boolean).join(" · ")} {s.verified_at && `· ${tr(lang, "checked", "فُحص")} ${fmtDate(s.verified_at, lang)}`}</span>
            </summary>
            <SourceForm lang={lang} tab={tab} articleId={id} s={s} locked={locked} />
            {!locked && (
              <form action={deleteSource}>
                {hidden}
                <input type="hidden" name="article_id" value={id} />
                <input type="hidden" name="id" value={s.id} />
                <button className="linkbtn danger">{tr(lang, "Remove source", "حذف المصدر")}</button>
              </form>
            )}
          </details>
        ))}
        {!locked && (
          <details className="box-body" open={!(sources ?? []).length}>
            <summary><strong>{tr(lang, "+ Add a source", "+ إضافة مصدر")}</strong></summary>
            <SourceForm lang={lang} tab={tab} articleId={id} locked={false} />
          </details>
        )}
      </Box>

      <Box title={`${tr(lang, "Claims and their sources", "المعلومات ومصادرها")} (${(claims ?? []).length})`}>
        <p className="muted small box-body" style={{ margin: 0 }}>{tr(lang, "Built automatically from the [^n] citations each time you save.", "تُبنى تلقائياً من إشارات [^n] عند كل حفظ.")}</p>
        {(claims ?? []).length ? (
          <div className="tablewrap">
            <table>
              <thead><tr><th>{tr(lang, "Lang", "اللغة")}</th><th>{tr(lang, "Claim", "المعلومة")}</th><th>{tr(lang, "Section", "القسم")}</th><th>{tr(lang, "Source", "المصدر")}</th></tr></thead>
              <tbody>
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {(claims ?? []).map((c: any) => (
                  <tr key={c.id}>
                    <td>{c.language}</td>
                    <td dir="auto">{c.claim_text}</td>
                    <td className="muted" dir="auto">{c.section_identifier ?? "—"}</td>
                    <td>[^{c.source?.ref_number}]</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">{tr(lang, "No cited claims yet.", "لا توجد معلومات موثقة بعد.")}</p>
        )}
      </Box>

      {t && (
        <Box title={`${tr(lang, "History", "السجل")} (${tab.toUpperCase()})`}>
          {(revisions ?? []).length ? (
            <div className="tablewrap">
              <table>
                <thead><tr><th>#</th><th>{tr(lang, "Saved", "حُفظ")}</th><th>{tr(lang, "Note", "ملاحظة")}</th><th /></tr></thead>
                <tbody>
                  {(revisions ?? []).map((r) => (
                    <tr key={r.id}>
                      <td>{r.revision_number}</td>
                      <td className="nowrap">{fmtDate(r.created_at, lang, true)}</td>
                      <td>{r.change_summary ?? "—"}</td>
                      <td>
                        {!locked && (
                          <form action={restoreRevision}>
                            {hidden}
                            <input type="hidden" name="id" value={r.id} />
                            <button className="linkbtn">{tr(lang, "Restore this version", "استعادة هذه النسخة")}</button>
                          </form>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="empty">{tr(lang, "Earlier versions appear here after the content changes.", "تظهر النسخ السابقة هنا بعد تعديل المحتوى.")}</p>
          )}
        </Box>
      )}

      {a.status === "draft" && !a.published_at ? (
        <form action={deleteArticle} className="box-body">
          <input type="hidden" name="lang" value={lang} />
          <input type="hidden" name="id" value={id} />
          <ConfirmButton message={tr(lang, "Are you sure you want to delete this draft article? This cannot be undone.", "هل أنت متأكد أنك تريد حذف هذه المسودة؟ لا يمكن التراجع عن ذلك.")}>
            {tr(lang, "Delete this draft article", "حذف هذه المسودة")}
          </ConfirmButton>
        </form>
      ) : (
        me.articleRole === "admin" && (
          <Box title={tr(lang, "Delete permanently", "حذف نهائي")}>
            <form action={deleteArticle} className="box-body">
              <input type="hidden" name="lang" value={lang} />
              <input type="hidden" name="id" value={id} />
              <p className="muted">
                {tr(
                  lang,
                  "Removes this article in both languages with its sources, FAQs, links and history. Its pages stop working. This cannot be undone.",
                  "يحذف هذا المقال باللغتين مع المصادر والأسئلة والروابط والسجل. ستتوقف صفحاته عن العمل. لا يمكن التراجع عن ذلك.",
                )}
              </p>
              <ConfirmButton message={tr(lang, "Are you sure you want to delete this article permanently? It will be removed in both languages and cannot be restored.", "هل أنت متأكد أنك تريد حذف هذا المقال نهائياً؟ سيُحذف باللغتين ولا يمكن استرجاعه.")}>
                {tr(lang, "Delete this article permanently", "حذف هذا المقال نهائياً")}
              </ConfirmButton>
            </form>
          </Box>
        )
      )}
    </>
  );
}

function SourceForm({
  lang,
  tab,
  articleId,
  s,
  locked,
}: {
  lang: Lang;
  tab: Lang;
  articleId: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  s?: any;
  locked: boolean;
}) {
  return (
    <form action={saveSource} className="form" style={{ marginTop: 8 }}>
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="tab" value={tab} />
      <input type="hidden" name="article_id" value={articleId} />
      {s && <input type="hidden" name="id" value={s.id} />}
      <fieldset disabled={locked} className="form" style={{ border: 0, padding: 0, margin: 0 }}>
        <div className="cols2">
          <label>{tr(lang, "Number (cited as [^n])", "الرقم (يُشار له بـ [^n])")}<input name="ref_number" type="number" min={1} defaultValue={s?.ref_number ?? ""} placeholder={tr(lang, "next free number", "الرقم التالي")} /></label>
          <label>{tr(lang, "Page / document title", "عنوان الصفحة / المستند")}<input name="source_title" defaultValue={s?.source_title ?? ""} required /></label>
          <label>{tr(lang, "Direct URL (product page or PDF)", "الرابط المباشر (صفحة المنتج أو PDF)")}<input name="source_url" dir="ltr" defaultValue={s?.source_url ?? ""} required placeholder="https://" /></label>
          <label>{tr(lang, "Source type", "نوع المصدر")}<select name="source_type" defaultValue={s?.source_type ?? "official_product_page"}>{Object.entries(sourceTypeLabels).map(([k, v]) => <option key={k} value={k}>{v[lang]}</option>)}</select></label>
          <label>{tr(lang, "Document type", "نوع المستند")}<select name="document_type" defaultValue={s?.document_type ?? "web_page"}>{Object.entries(docTypeLabels).map(([k, v]) => <option key={k} value={k}>{v[lang]}</option>)}</select></label>
          <label>{tr(lang, "Manufacturer", "المصنّع")}<input name="manufacturer_name" defaultValue={s?.manufacturer_name ?? ""} /></label>
          <label>{tr(lang, "Product / series", "المنتج / السلسلة")}<input name="product_name" defaultValue={s?.product_name ?? ""} /></label>
          <label>{tr(lang, "Exact model", "الموديل بالضبط")}<input name="model_name" defaultValue={s?.model_name ?? ""} /></label>
          <label>{tr(lang, "Verification", "التحقق")}<select name="verification_status" defaultValue={s?.verification_status ?? "unverified"}>{Object.entries(verifyLabels).map(([k, v]) => <option key={k} value={k}>{v[lang]}</option>)}</select></label>
        </div>
        <label>{tr(lang, "Research notes (private: conflicts, missing data)", "ملاحظات البحث (خاصة: تعارضات، بيانات ناقصة)")}<textarea name="notes" defaultValue={s?.notes ?? ""} style={{ minHeight: 50 }} /></label>
        {s && <div className="checks"><label><input type="checkbox" name="rechecked" value="1" /> {tr(lang, "I checked this source again today", "راجعت هذا المصدر اليوم")}</label></div>}
      </fieldset>
      {!locked && <div><button className="btn-sm">{s ? tr(lang, "Save source", "حفظ المصدر") : tr(lang, "Add source", "إضافة المصدر")}</button></div>}
    </form>
  );
}
