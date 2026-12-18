import Link from "next/link";
import { deleteKeyword } from "@/app/article-actions";
import { kwTypeLabels } from "@/components/KeywordForm";
import { intentLabels, pickL } from "@/lib/articles/data";
import { href, tr, type Lang } from "@/lib/i18n";
import PendingButton from "@/components/PendingButton";

export type KeywordRow = {
  id: string;
  keyword: string;
  language: string;
  keyword_type: string;
  search_intent: string | null;
  target_article_id: string | null;
  search_volume: number | null;
  keyword_difficulty: number | null;
  source: string | null;
  notes: string | null;
  cluster?: { id: string; name: string } | null;
};

export default function KeywordTable({ lang, rows, titles, back, showCluster = false }: { lang: Lang; rows: KeywordRow[]; titles: Map<string, string>; back: string; showCluster?: boolean }) {
  if (!rows.length) return <p className="empty">{tr(lang, "No keywords yet.", "لا توجد كلمات بعد.")}</p>;
  // the same keyword aimed at two different articles competes with itself
  const seen = new Map<string, Set<string>>();
  for (const r of rows) {
    const k = `${r.language}:${r.keyword.toLowerCase()}`;
    if (!seen.has(k)) seen.set(k, new Set());
    if (r.target_article_id) seen.get(k)!.add(r.target_article_id);
  }
  return (
    <div className="tablewrap">
      <table>
        <thead>
          <tr>
            <th>{tr(lang, "Keyword", "الكلمة")}</th>
            {showCluster && <th>{tr(lang, "Cluster", "المجموعة")}</th>}
            <th>{tr(lang, "Lang", "اللغة")}</th>
            <th>{tr(lang, "Type", "النوع")}</th>
            <th>{tr(lang, "Intent", "النية")}</th>
            <th>{tr(lang, "Target article", "المقال المستهدف")}</th>
            <th>{tr(lang, "Volume", "الحجم")}</th>
            <th>KD</th>
            <th>{tr(lang, "Source", "المصدر")}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const clash = (seen.get(`${r.language}:${r.keyword.toLowerCase()}`)?.size ?? 0) > 1;
            return (
              <tr key={r.id}>
                <td dir="auto"><strong>{r.keyword}</strong>{clash && <span className="tag" title={tr(lang, "Targets more than one article", "يستهدف أكثر من مقال")}>{tr(lang, "cannibalization", "تنافس")}</span>}{r.notes && <div className="muted small">{r.notes}</div>}</td>
                {showCluster && <td>{r.cluster && <Link href={href(lang, `/editorial/clusters/${r.cluster.id}`)}>{r.cluster.name}</Link>}</td>}
                <td>{r.language}</td>
                <td>{pickL(kwTypeLabels, r.keyword_type, lang)}</td>
                <td>{pickL(intentLabels, r.search_intent, lang) || "—"}</td>
                <td>{r.target_article_id ? <Link href={href(lang, `/editorial/articles/${r.target_article_id}`)}>{titles.get(r.target_article_id) ?? "…"}</Link> : "—"}</td>
                <td>{r.search_volume ?? "—"}</td>
                <td>{r.keyword_difficulty ?? "—"}</td>
                <td className="muted">{r.source ?? "—"}</td>
                <td>
                  <form action={deleteKeyword}>
                    <input type="hidden" name="lang" value={lang} />
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="back" value={back} />
                    <PendingButton className="linkbtn danger">{tr(lang, "Remove", "حذف")}</PendingButton>
                  </form>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
