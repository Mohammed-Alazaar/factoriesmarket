import Link from "next/link";
import { adminProductAction } from "@/app/dash-actions";
import Box from "@/components/Box";
import { companyName, fmtDate, productTitle } from "@/lib/dashdata";
import { href, tr, type Lang } from "@/lib/i18n";
import { label, productStatus } from "@/lib/labels";
import { db } from "@/lib/session";
import PendingButton from "@/components/PendingButton";

export const metadata = { title: "Products" };

export default async function AdminProducts({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ q?: string; status?: string }> }) {
  const lang = (await params).lang as Lang;
  const sp = await searchParams;
  let q = db()
    .from("products")
    .select("id,title_en,title_ar,status,created_at,company:companies(id,trade_name_en,trade_name_ar,legal_name),category:categories(name_en,name_ar)")
    .order("created_at", { ascending: false })
    .limit(200);
  const needle = (sp.q ?? "").replace(/[,()%*]/g, " ").trim();
  if (needle) q = q.or(`title_en.ilike.%${needle}%,title_ar.ilike.%${needle}%`);
  if (sp.status) q = q.eq("status", sp.status);
  const { data } = await q;
  return (
    <Box as="h1" title={`${tr(lang, "Products", "المنتجات")} (${(data ?? []).length})`}>
      <form className="filters" method="get">
        <label>{tr(lang, "Search", "بحث")}<input name="q" defaultValue={sp.q ?? ""} /></label>
        <label>{tr(lang, "Status", "الحالة")}<select name="status" defaultValue={sp.status ?? ""}><option value="">—</option>{Object.keys(productStatus).map((k) => <option key={k} value={k}>{label(productStatus, k, lang)}</option>)}</select></label>
        <PendingButton className="btn-sm">{tr(lang, "Filter", "تصفية")}</PendingButton>
      </form>
      <div className="tablewrap">
        <table>
          <thead><tr><th>{tr(lang, "Product", "المنتج")}</th><th>{tr(lang, "Supplier", "المورد")}</th><th>{tr(lang, "Added", "الإضافة")}</th><th>{tr(lang, "Status", "الحالة")}</th></tr></thead>
          <tbody>
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(data ?? []).map((p: any) => (
              <tr key={p.id}>
                <td><Link href={href(lang, `/products/${p.id}`)}>{productTitle(p, lang) || "—"}</Link><div className="muted">{lang === "ar" ? p.category?.name_ar : p.category?.name_en}</div></td>
                <td>{companyName(p.company, lang)}</td>
                <td className="nowrap muted">{fmtDate(p.created_at, lang)}</td>
                <td>
                  <form action={adminProductAction} className="inline-form">
                    <input type="hidden" name="lang" value={lang} />
                    <input type="hidden" name="id" value={p.id} />
                    <select name="status" defaultValue={p.status}>{["published", "unpublished", "pending_review", "rejected"].map((k) => <option key={k} value={k}>{label(productStatus, k, lang)}</option>)}</select>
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
