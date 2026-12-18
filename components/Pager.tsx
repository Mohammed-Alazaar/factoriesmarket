import Link from "next/link";
import { tr, type Lang } from "@/lib/i18n";

/** Previous / next links for the public lists. Keeps every other filter in the URL. */
export default function Pager({ lang, base, params, page, hasNext }: { lang: Lang; base: string; params: Record<string, string | undefined>; page: number; hasNext: boolean }) {
  if (page <= 1 && !hasNext) return null;
  const link = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v && k !== "page") q.set(k, v);
    if (p > 1) q.set("page", String(p));
    const s = q.toString();
    return s ? `${base}?${s}` : base;
  };
  return (
    <nav className="box-body" aria-label={tr(lang, "Pages", "الصفحات")} style={{ display: "flex", gap: 10, alignItems: "center", justifyContent: "center", borderTop: "1px solid #EEE" }}>
      {page > 1 && <Link className="btn-sm" rel="prev" href={link(page - 1)}>{tr(lang, "‹ Previous", "السابق ›")}</Link>}
      <span className="muted">{tr(lang, `Page ${page}`, `صفحة ${page}`)}</span>
      {hasNext && <Link className="btn-sm" rel="next" href={link(page + 1)}>{tr(lang, "Next ›", "‹ التالي")}</Link>}
    </nav>
  );
}
