import { saveKeyword } from "@/app/article-actions";
import { intentLabels } from "@/lib/articles/data";
import { tr, type Lang } from "@/lib/i18n";
import PendingButton from "@/components/PendingButton";

export const kwTypeLabels: Record<string, { en: string; ar: string }> = {
  primary: { en: "Primary", ar: "رئيسية" },
  secondary: { en: "Secondary", ar: "ثانوية" },
  synonym: { en: "Synonym", ar: "مرادف" },
  brand: { en: "Brand", ar: "علامة تجارية" },
  model: { en: "Model", ar: "موديل" },
  technical: { en: "Technical", ar: "تقنية" },
  long_tail: { en: "Long tail", ar: "طويلة" },
};

export default function KeywordForm({ lang, clusterId, articles, back }: { lang: Lang; clusterId: string; articles: { id: string; title: string }[]; back: string }) {
  return (
    <form action={saveKeyword} className="form box-body">
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="cluster_id" value={clusterId} />
      <input type="hidden" name="back" value={back} />
      <div className="cols2">
        <label>{tr(lang, "Keyword", "الكلمة المفتاحية")}<input name="keyword" required /></label>
        <label>{tr(lang, "Language", "اللغة")}<select name="language"><option value="en">English</option><option value="ar">العربية</option></select></label>
        <label>{tr(lang, "Type", "النوع")}<select name="keyword_type" defaultValue="secondary">{Object.entries(kwTypeLabels).map(([k, v]) => <option key={k} value={k}>{v[lang]}</option>)}</select></label>
        <label>{tr(lang, "Search intent", "نية البحث")}<select name="search_intent"><option value="">—</option>{Object.entries(intentLabels).map(([k, v]) => <option key={k} value={k}>{v[lang]}</option>)}</select></label>
        <label>{tr(lang, "Target article", "المقال المستهدف")}<select name="target_article_id"><option value="">—</option>{articles.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}</select></label>
        <label>{tr(lang, "Search volume (only measured)", "حجم البحث (من أداة قياس فقط)")}<input name="search_volume" type="number" min={0} /></label>
        <label>{tr(lang, "Difficulty 0–100 (only measured)", "الصعوبة 0–100 (من أداة قياس فقط)")}<input name="keyword_difficulty" type="number" min={0} max={100} step="0.1" /></label>
        <label>{tr(lang, "Data source (required with numbers)", "مصدر البيانات (مطلوب مع الأرقام)")}<input name="source" placeholder="Google Keyword Planner, Ahrefs, Semrush…" /></label>
      </div>
      <label>{tr(lang, "Notes", "ملاحظات")}<input name="notes" /></label>
      <div><PendingButton className="btn btn-navy">{tr(lang, "Add keyword", "إضافة كلمة")}</PendingButton></div>
    </form>
  );
}
