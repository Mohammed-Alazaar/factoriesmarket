import Link from "next/link";
import { adminCompanyAction } from "@/app/dash-actions";
import Box from "@/components/Box";
import { fmtDate } from "@/lib/dashdata";
import { href, tr, type Lang } from "@/lib/i18n";
import { companyStatus, label, verification } from "@/lib/labels";
import { db } from "@/lib/session";
import PendingButton from "@/components/PendingButton";

export const metadata = { title: "Companies" };

export default async function AdminCompanies({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ q?: string; status?: string; kind?: string }> }) {
  const lang = (await params).lang as Lang;
  const sp = await searchParams;
  let q = db()
    .from("companies")
    .select("id,trade_name_en,legal_name,kind,status,verification_level,country_code,city,completeness_score,created_at,products(count),company_members(profiles(full_name))")
    .order("created_at", { ascending: false })
    .limit(200);
  if (sp.q) q = q.or(`legal_name.ilike.%${sp.q.replace(/[,()%*]/g, " ")}%,trade_name_en.ilike.%${sp.q.replace(/[,()%*]/g, " ")}%`);
  if (sp.status) q = q.eq("status", sp.status);
  if (sp.kind === "seller") q = q.in("kind", ["seller", "both"]);
  if (sp.kind === "buyer") q = q.in("kind", ["buyer", "both"]);
  const { data } = await q;
  return (
    <Box as="h1" title={`${tr(lang, "Companies", "الشركات")} (${(data ?? []).length})`}>
      <form className="filters" method="get">
        <label>{tr(lang, "Search", "بحث")}<input name="q" defaultValue={sp.q ?? ""} /></label>
        <label>{tr(lang, "Status", "الحالة")}
          <select name="status" defaultValue={sp.status ?? ""}><option value="">—</option>{Object.keys(companyStatus).map((k) => <option key={k} value={k}>{label(companyStatus, k, lang)}</option>)}</select>
        </label>
        <label>{tr(lang, "Type", "النوع")}
          <select name="kind" defaultValue={sp.kind ?? ""}><option value="">—</option><option value="seller">{tr(lang, "Suppliers", "موردون")}</option><option value="buyer">{tr(lang, "Buyers", "مشترون")}</option></select>
        </label>
        <PendingButton className="btn-sm">{tr(lang, "Filter", "تصفية")}</PendingButton>
      </form>
      <div className="tablewrap">
        <table>
          <thead><tr><th>{tr(lang, "Company", "الشركة")}</th><th>{tr(lang, "Type", "النوع")}</th><th>{tr(lang, "Products", "المنتجات")}</th><th>{tr(lang, "Profile", "الملف")}</th><th>{tr(lang, "Joined", "الانضمام")}</th><th>{tr(lang, "Status / verification", "الحالة / التوثيق")}</th></tr></thead>
          <tbody>
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(data ?? []).map((c: any) => (
              <tr key={c.id}>
                <td>
                  {c.kind !== "buyer" ? <Link href={href(lang, `/suppliers/${c.id}`)} style={{ fontWeight: "bold" }}>{c.trade_name_en || c.legal_name}</Link> : <strong>{c.trade_name_en || c.legal_name}</strong>}
                  <div className="muted">{[c.city, c.country_code].filter(Boolean).join(", ")} · {(c.company_members ?? []).map((m: { profiles: { full_name: string } }) => m.profiles?.full_name).filter(Boolean).join(", ")}</div>
                </td>
                <td>{c.kind}</td>
                <td>{c.products?.[0]?.count ?? 0}</td>
                <td>{c.completeness_score}%</td>
                <td className="nowrap muted">{fmtDate(c.created_at, lang)}</td>
                <td>
                  <form action={adminCompanyAction} className="inline-form">
                    <input type="hidden" name="lang" value={lang} />
                    <input type="hidden" name="id" value={c.id} />
                    <select name="status" defaultValue={c.status}>{Object.keys(companyStatus).map((k) => <option key={k} value={k}>{label(companyStatus, k, lang)}</option>)}</select>
                    <select name="verification" defaultValue={c.verification_level}>{Object.keys(verification).map((k) => <option key={k} value={k}>{label(verification, k, lang)}</option>)}</select>
                    <select name="kind" defaultValue={c.kind}><option value="seller">seller</option><option value="buyer">buyer</option><option value="both">both</option></select>
                    <PendingButton className="btn-sm">{tr(lang, "Save", "حفظ")}</PendingButton>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Box>
  );
}
