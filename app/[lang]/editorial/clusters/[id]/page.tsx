import Link from "next/link";
import { notFound } from "next/navigation";
import { createArticle, deleteCluster, reorderArticles } from "@/app/article-actions";
import Box from "@/components/Box";
import ClusterForm, { type ClusterRow } from "@/components/ClusterForm";
import EditorialNotice from "@/components/EditorialNotice";
import KeywordForm from "@/components/KeywordForm";
import KeywordTable, { type KeywordRow } from "@/components/KeywordTable";
import { intentLabels, pickL, statusLabels, typeLabels } from "@/lib/articles/data";
import { canReview, requireStaff } from "@/lib/articles/server";
import { href, tr, type Lang } from "@/lib/i18n";
import { db, isUuid } from "@/lib/session";
import PendingButton from "@/components/PendingButton";

export const metadata = { title: "Content cluster" };

type Art = {
  id: string;
  status: string;
  article_type: string;
  search_intent: string;
  primary_keyword: string | null;
  priority: number;
  sort_order: number;
  translations: { language: string; title: string; slug: string; content_markdown: string | null }[];
  sources: { verification_status: string }[];
};

export default async function ClusterPage({ params, searchParams }: { params: Promise<{ lang: string; id: string }>; searchParams: Promise<{ ok?: string; err?: string }> }) {
  const { lang: l, id } = await params;
  const lang = l as Lang;
  const sp = await searchParams;
  const me = await requireStaff(lang);
  if (!isUuid(id)) notFound();
  const sb = db();
  const [{ data: c }, { data: arts }, { data: kws }] = await Promise.all([
    sb.from("blog_clusters").select("*").eq("id", id).maybeSingle(),
    sb.from("blog_articles").select("id,status,article_type,search_intent,primary_keyword,priority,sort_order,translations:blog_article_translations(language,title,slug,content_markdown),sources:blog_article_sources(verification_status)").eq("cluster_id", id).order("sort_order").order("created_at"),
    sb.from("blog_article_keywords").select("*").eq("cluster_id", id).order("keyword_type").order("keyword"),
  ]);
  if (!c) notFound();
  const articles = (arts ?? []) as unknown as Art[];
  const titleOf = (a: Art) => a.translations.find((t) => t.language === lang)?.title ?? a.translations[0]?.title ?? a.primary_keyword ?? tr(lang, "(untitled)", "(بدون عنوان)");
  const titles = new Map(articles.map((a) => [a.id, titleOf(a)]));
  const back = `/editorial/clusters/${id}`;
  return (
    <>
      <div className="crumbs"><Link href={href(lang, "/editorial/clusters")}>{tr(lang, "Content clusters", "مجموعات المحتوى")}</Link> › {c.name}</div>
      <EditorialNotice lang={lang} ok={sp.ok} err={sp.err} />
      <Box as="h1" title={`${lang === "ar" ? c.name_ar || c.name : c.name} — ${tr(lang, "articles", "المقالات")} (${articles.length})`} more={c.status === "active" ? <Link href={href(lang, `/articles/topic/${c.slug}`)}>{tr(lang, "Topic page »", "صفحة الموضوع »")}</Link> : undefined}>
        {articles.length ? (
          <form action={reorderArticles}>
            <input type="hidden" name="lang" value={lang} />
            <input type="hidden" name="cluster_id" value={id} />
            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>{tr(lang, "Order", "الترتيب")}</th>
                    <th>{tr(lang, "Article", "المقال")}</th>
                    <th>{tr(lang, "Type / intent", "النوع / النية")}</th>
                    <th>{tr(lang, "Primary keyword", "الكلمة الرئيسية")}</th>
                    <th>{tr(lang, "Priority", "الأولوية")}</th>
                    <th>EN / AR</th>
                    <th>{tr(lang, "Research", "البحث")}</th>
                    <th>{tr(lang, "Status", "الحالة")}</th>
                  </tr>
                </thead>
                <tbody>
                  {articles.map((a) => {
                    const ok = a.sources.filter((s) => s.verification_status === "verified").length;
                    return (
                      <tr key={a.id}>
                        <td>
                          <input type="hidden" name="article_id" value={a.id} />
                          <input name={`order_${a.id}`} type="number" defaultValue={a.sort_order} style={{ width: 60 }} aria-label={tr(lang, "Order", "الترتيب")} />
                        </td>
                        <td><Link href={href(lang, `/editorial/articles/${a.id}`)} style={{ fontWeight: "bold" }}>{titleOf(a)}</Link></td>
                        <td>{pickL(typeLabels, a.article_type, lang)} / {pickL(intentLabels, a.search_intent, lang)}</td>
                        <td>{a.primary_keyword ?? <span className="danger">{tr(lang, "missing", "ناقصة")}</span>}</td>
                        <td>
                          <select name={`priority_${a.id}`} defaultValue={a.priority} aria-label={tr(lang, "Priority", "الأولوية")}>
                            {[1, 2, 3, 4, 5].map((p) => <option key={p} value={p}>{p}{p === 1 ? ` (${tr(lang, "highest", "الأعلى")})` : ""}</option>)}
                          </select>
                        </td>
                        <td className="nowrap">{["en", "ar"].map((x) => (a.translations.some((t) => t.language === x && (t.content_markdown ?? "").trim()) ? `✓${x}` : `✗${x}`)).join(" ")}</td>
                        <td className="nowrap">{a.sources.length ? `${ok}/${a.sources.length} ${tr(lang, "verified", "محقق")}` : <span className="danger">{tr(lang, "no sources", "لا مصادر")}</span>}</td>
                        <td><span className={`status s-${a.status}`}>{pickL(statusLabels, a.status, lang)}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="box-body"><PendingButton className="btn-sm">{tr(lang, "Save order and priorities", "حفظ الترتيب والأولويات")}</PendingButton></div>
          </form>
        ) : (
          <p className="empty">{tr(lang, "No articles yet. Propose the first one below: one article per distinct search intent.", "لا توجد مقالات بعد. اقترح أول مقال أدناه: مقال واحد لكل نية بحث مختلفة.")}</p>
        )}
      </Box>

      <Box title={tr(lang, "Add an article to this cluster", "أضف مقالاً لهذه المجموعة")}>
        <form action={createArticle} className="form box-body">
          <input type="hidden" name="lang" value={lang} />
          <input type="hidden" name="cluster_id" value={id} />
          <div className="cols2">
            <label>{tr(lang, "Working title", "العنوان المبدئي")}<input name="title" placeholder="Laboratory Water Distillation Units: Manufacturers, Models and Technical Features" /></label>
            <label>{tr(lang, "Title language", "لغة العنوان")}<select name="title_language" defaultValue={lang}><option value="en">English</option><option value="ar">العربية</option></select></label>
            <label>{tr(lang, "Primary keyword (one article per keyword)", "الكلمة الرئيسية (مقال واحد لكل كلمة)")}<input name="primary_keyword" required /></label>
            <label>{tr(lang, "Article type", "نوع المقال")}<select name="article_type">{Object.entries(typeLabels).map(([k, v]) => <option key={k} value={k}>{v[lang]}</option>)}</select></label>
            <label>{tr(lang, "Search intent", "نية البحث")}<select name="search_intent">{Object.entries(intentLabels).map(([k, v]) => <option key={k} value={k}>{v[lang]}</option>)}</select></label>
            <label>{tr(lang, "Priority", "الأولوية")}<select name="priority" defaultValue={3}>{[1, 2, 3, 4, 5].map((p) => <option key={p} value={p}>{p}</option>)}</select></label>
          </div>
          <div><PendingButton className="btn btn-orange">{tr(lang, "Create article", "إنشاء المقال")}</PendingButton></div>
        </form>
      </Box>

      <Box title={`${tr(lang, "Keyword map", "خريطة الكلمات المفتاحية")} (${(kws ?? []).length})`}>
        <KeywordTable lang={lang} rows={(kws ?? []) as KeywordRow[]} titles={titles} back={back} />
        <KeywordForm lang={lang} clusterId={id} articles={articles.map((a) => ({ id: a.id, title: titleOf(a) }))} back={back} />
      </Box>

      <Box title={tr(lang, "Cluster details", "تفاصيل المجموعة")}>
        <ClusterForm lang={lang} c={c as ClusterRow} canPublish={canReview(me.articleRole)} />
        {canReview(me.articleRole) && articles.length === 0 && (
          <form action={deleteCluster} className="box-body">
            <input type="hidden" name="lang" value={lang} />
            <input type="hidden" name="id" value={id} />
            <PendingButton className="linkbtn danger">{tr(lang, "Delete this empty cluster", "حذف هذه المجموعة الفارغة")}</PendingButton>
          </form>
        )}
      </Box>
    </>
  );
}
