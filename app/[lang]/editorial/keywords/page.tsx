import Box from "@/components/Box";
import EditorialNotice from "@/components/EditorialNotice";
import KeywordTable, { type KeywordRow } from "@/components/KeywordTable";
import { href, tr, type Lang } from "@/lib/i18n";
import { db } from "@/lib/session";
import PendingButton from "@/components/PendingButton";

export const metadata = { title: "Keyword map" };

export default async function KeywordsPage({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ language?: string; type?: string; ok?: string; err?: string }> }) {
  const lang = (await params).lang as Lang;
  const sp = await searchParams;
  let q = db().from("blog_article_keywords").select("*,cluster:blog_clusters(id,name)").order("cluster_id").order("keyword_type").order("keyword").limit(2000);
  if (sp.language === "en" || sp.language === "ar") q = q.eq("language", sp.language);
  if (sp.type) q = q.eq("keyword_type", sp.type);
  const [{ data }, { data: arts }] = await Promise.all([q, db().from("blog_article_translations").select("article_id,language,title")]);
  const titles = new Map<string, string>();
  for (const t of arts ?? []) if (!titles.has(t.article_id) || t.language === lang) titles.set(t.article_id, t.title);
  return (
    <>
    <EditorialNotice lang={lang} ok={sp.ok} err={sp.err} />
    <Box as="h1" title={`${tr(lang, "Keyword map", "خريطة الكلمات المفتاحية")} (${(data ?? []).length})`}>
      <form className="filters" method="get">
        <label>{tr(lang, "Language", "اللغة")}<select name="language" defaultValue={sp.language ?? ""}><option value="">—</option><option value="en">English</option><option value="ar">العربية</option></select></label>
        <label>{tr(lang, "Type", "النوع")}<select name="type" defaultValue={sp.type ?? ""}><option value="">—</option>{["primary", "secondary", "synonym", "brand", "model", "technical", "long_tail"].map((k) => <option key={k} value={k}>{k}</option>)}</select></label>
        <PendingButton className="btn-sm">{tr(lang, "Filter", "تصفية")}</PendingButton>
      </form>
      <p className="muted small box-body" style={{ margin: 0 }}>{tr(lang, "Add keywords from each cluster's page. Search volume and difficulty are stored only with their data source.", "تُضاف الكلمات من صفحة كل مجموعة. حجم البحث والصعوبة يُحفظان مع مصدرهما فقط.")}</p>
      <KeywordTable lang={lang} rows={(data ?? []) as KeywordRow[]} titles={titles} back={href("en", "/editorial/keywords")} showCluster />
    </Box>
    </>
  );
}
