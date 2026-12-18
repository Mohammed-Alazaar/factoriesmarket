import { saveCluster } from "@/app/article-actions";
import { researchLabels } from "@/lib/articles/data";
import { getCategoryTree, t } from "@/lib/db";
import { tr, type Lang } from "@/lib/i18n";
import PendingButton from "@/components/PendingButton";

export type ClusterRow = {
  id: string;
  name: string;
  name_ar: string | null;
  slug: string;
  description: string | null;
  description_ar: string | null;
  category_id: string | null;
  product_name: string | null;
  product_name_ar: string | null;
  product_synonyms: string[];
  target_audience: string | null;
  research_status: string;
  status: string;
  sort_order: number;
};

/** Create or edit a content cluster: one product or topic inside a Tawreedy category. */
export default async function ClusterForm({ lang, c, canPublish }: { lang: Lang; c?: ClusterRow; canPublish: boolean }) {
  const tree = await getCategoryTree();
  return (
    <form action={saveCluster} className="form box-body">
      <input type="hidden" name="lang" value={lang} />
      {c && <input type="hidden" name="id" value={c.id} />}
      <div className="cols2">
        <label>
          {tr(lang, "Category (required for grouping articles)", "الفئة (لتجميع المقالات)")}
          <select name="category_id" defaultValue={c?.category_id ?? ""} required>
            <option value="">—</option>
            {tree.map((s) => (
              <optgroup key={s.slug} label={t(s.name, lang)}>
                <option value={s.id ?? ""}>{t(s.name, lang)} ({tr(lang, "whole sector", "القطاع كاملاً")})</option>
                {s.children.map((ch) => <option key={ch.slug} value={ch.id ?? ""}>{t(ch.name, lang)}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <label>{tr(lang, "Cluster name (internal)", "اسم المجموعة (داخلي)")}<input name="name" defaultValue={c?.name ?? ""} required placeholder="Laboratory water stills" /></label>
        <label>{tr(lang, "Product / topic (English)", "المنتج / الموضوع (إنجليزي)")}<input name="product_name" defaultValue={c?.product_name ?? ""} placeholder="Laboratory Water Still" /></label>
        <label>{tr(lang, "Product / topic (Arabic)", "المنتج / الموضوع (عربي)")}<input name="product_name_ar" dir="rtl" defaultValue={c?.product_name_ar ?? ""} placeholder="جهاز تقطير المياه المخبري" /></label>
        <label>{tr(lang, "Arabic cluster name", "اسم المجموعة بالعربية")}<input name="name_ar" dir="rtl" defaultValue={c?.name_ar ?? ""} /></label>
        <label>{tr(lang, "Topic page URL slug (English letters)", "رابط صفحة الموضوع (حروف إنجليزية)")}<input name="slug" dir="ltr" defaultValue={c?.slug ?? ""} placeholder={tr(lang, "auto from the product name", "يُنشأ تلقائياً من اسم المنتج")} /></label>
      </div>
      <label>{tr(lang, "Product synonyms (comma separated, both languages)", "مرادفات المنتج (مفصولة بفواصل، باللغتين)")}<input name="product_synonyms" defaultValue={(c?.product_synonyms ?? []).join(", ")} placeholder="water distiller, water still, laboratory distillation unit, جهاز تقطير ماء" /></label>
      <label>{tr(lang, "Target buyers", "المشترون المستهدفون")}<input name="target_audience" defaultValue={c?.target_audience ?? ""} placeholder="Lab managers, procurement in hospitals and universities" /></label>
      <div className="cols2">
        <label>{tr(lang, "Topic page description (English, shown publicly)", "وصف صفحة الموضوع (إنجليزي، يظهر للزوار)")}<textarea name="description" defaultValue={c?.description ?? ""} /></label>
        <label>{tr(lang, "Topic page description (Arabic)", "وصف صفحة الموضوع (عربي)")}<textarea name="description_ar" dir="rtl" defaultValue={c?.description_ar ?? ""} /></label>
      </div>
      <div className="cols2">
        <label>
          {tr(lang, "Research status", "حالة البحث")}
          <select name="research_status" defaultValue={c?.research_status ?? "not_started"}>
            {Object.entries(researchLabels).map(([k, v]) => <option key={k} value={k}>{v[lang]}</option>)}
          </select>
        </label>
        <label>
          {tr(lang, "Cluster status", "حالة المجموعة")}
          <select name="status" defaultValue={c?.status ?? "draft"}>
            <option value="draft">{tr(lang, "Draft (proposal, not public)", "مسودة (مقترح، غير عام)")}</option>
            {canPublish && <option value="active">{tr(lang, "Active (approved, topic page public)", "نشطة (معتمدة، صفحة الموضوع عامة)")}</option>}
            {canPublish && <option value="archived">{tr(lang, "Archived", "مؤرشفة")}</option>}
          </select>
        </label>
        <label>{tr(lang, "Order", "الترتيب")}<input name="sort_order" type="number" defaultValue={c?.sort_order ?? 0} /></label>
      </div>
      <div><PendingButton className="btn btn-navy">{c ? tr(lang, "Save cluster", "حفظ المجموعة") : tr(lang, "Create cluster", "إنشاء المجموعة")}</PendingButton></div>
    </form>
  );
}
