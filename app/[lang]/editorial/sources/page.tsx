import Link from "next/link";
import Box from "@/components/Box";
import { pickL, sourceTypeLabels, verifyLabels } from "@/lib/articles/data";
import { fmtDate } from "@/lib/dashdata";
import { href, tr, type Lang } from "@/lib/i18n";
import { db } from "@/lib/session";
import PendingButton from "@/components/PendingButton";

export const metadata = { title: "Research sources" };

export default async function SourcesPage({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ status?: string; q?: string }> }) {
  const lang = (await params).lang as Lang;
  const sp = await searchParams;
  let q = db()
    .from("blog_article_sources")
    .select("id,article_id,ref_number,source_title,source_url,source_type,manufacturer_name,product_name,model_name,verification_status,verified_at,notes,article:blog_articles(status,translations:blog_article_translations(language,title))")
    .order("manufacturer_name", { nullsFirst: false })
    .limit(1000);
  if (sp.status) q = q.eq("verification_status", sp.status);
  const text = (sp.q ?? "").replace(/[,()%*\\]/g, " ").trim();
  if (text) q = q.or(`manufacturer_name.ilike.%${text}%,model_name.ilike.%${text}%,product_name.ilike.%${text}%,source_title.ilike.%${text}%`);
  const { data } = await q;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = (data ?? []) as any[];
  return (
    <Box as="h1" title={`${tr(lang, "Research sources", "مصادر البحث")} (${rows.length})`}>
      <form className="filters" method="get">
        <label>{tr(lang, "Search manufacturer, model, product", "بحث بالمصنّع أو الموديل أو المنتج")}<input name="q" defaultValue={sp.q ?? ""} /></label>
        <label>{tr(lang, "Verification", "التحقق")}
          <select name="status" defaultValue={sp.status ?? ""}><option value="">—</option>{Object.entries(verifyLabels).map(([k, v]) => <option key={k} value={k}>{v[lang]}</option>)}</select>
        </label>
        <PendingButton className="btn-sm">{tr(lang, "Filter", "تصفية")}</PendingButton>
      </form>
      {rows.length ? (
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>{tr(lang, "Manufacturer", "المصنّع")}</th>
                <th>{tr(lang, "Model", "الموديل")}</th>
                <th>{tr(lang, "Source", "المصدر")}</th>
                <th>{tr(lang, "Type", "النوع")}</th>
                <th>{tr(lang, "Verification", "التحقق")}</th>
                <th>{tr(lang, "Checked", "تاريخ الفحص")}</th>
                <th>{tr(lang, "Conflicts / missing info", "تعارضات / معلومات ناقصة")}</th>
                <th>{tr(lang, "Article", "المقال")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => {
                const tt = s.article?.translations ?? [];
                const title = tt.find((x: { language: string }) => x.language === lang)?.title ?? tt[0]?.title ?? "…";
                return (
                  <tr key={s.id}>
                    <td>{s.manufacturer_name ?? "—"}</td>
                    <td>{s.model_name ?? s.product_name ?? "—"}</td>
                    <td><a href={s.source_url} target="_blank" rel="noopener noreferrer">{s.source_title}</a></td>
                    <td>{pickL(sourceTypeLabels, s.source_type, lang)}</td>
                    <td><span className={`status s-${s.verification_status === "verified" ? "approved" : s.verification_status === "conflicting" ? "rejected" : "pending"}`}>{pickL(verifyLabels, s.verification_status, lang)}</span></td>
                    <td className="nowrap muted">{s.verified_at ? fmtDate(s.verified_at, lang) : "—"}</td>
                    <td className="muted">{s.notes ?? ""}</td>
                    <td><Link href={href(lang, `/editorial/articles/${s.article_id}`)}>{title}</Link> <span className="muted">[^{s.ref_number}]</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">{tr(lang, "No sources yet. Sources are added inside each article.", "لا توجد مصادر بعد. تضاف المصادر داخل كل مقال.")}</p>
      )}
    </Box>
  );
}
