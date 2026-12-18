import Link from "next/link";
import { adminRfqAction } from "@/app/dash-actions";
import Box from "@/components/Box";
import { companyName, fmtDate } from "@/lib/dashdata";
import { href, tr, type Lang } from "@/lib/i18n";
import { label, rfqStatus } from "@/lib/labels";
import { db } from "@/lib/session";
import PendingButton from "@/components/PendingButton";

export const metadata = { title: "Buying requests" };

export default async function AdminRfqs({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ status?: string }> }) {
  const lang = (await params).lang as Lang;
  const sp = await searchParams;
  let q = db()
    .from("rfqs")
    .select("id,title,quantity,unit,status,created_at,destination_country,buyer:companies!rfqs_buyer_company_id_fkey(trade_name_en,trade_name_ar,legal_name),quotes(count),rfq_recipients(count)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (sp.status) q = q.eq("status", sp.status);
  const { data } = await q;
  return (
    <Box as="h1" title={`${tr(lang, "Buying requests", "طلبات الشراء")} (${(data ?? []).length})`}>
      <form className="filters" method="get">
        <label>{tr(lang, "Status", "الحالة")}<select name="status" defaultValue={sp.status ?? ""}><option value="">—</option>{Object.keys(rfqStatus).map((k) => <option key={k} value={k}>{label(rfqStatus, k, lang)}</option>)}</select></label>
        <PendingButton className="btn-sm">{tr(lang, "Filter", "تصفية")}</PendingButton>
      </form>
      <div className="tablewrap">
        <table>
          <thead><tr><th>{tr(lang, "Request", "الطلب")}</th><th>{tr(lang, "Buyer", "المشتري")}</th><th>{tr(lang, "Matched / quotes", "الموردون المطابقون / العروض")}</th><th>{tr(lang, "Posted", "النشر")}</th><th>{tr(lang, "Status", "الحالة")}</th></tr></thead>
          <tbody>
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(data ?? []).map((r: any) => (
              <tr key={r.id}>
                <td><Link href={href(lang, `/buying-requests/${r.id}`)}>{r.title}</Link><div className="muted">{Number(r.quantity).toLocaleString("en-US")} {r.unit} · {r.destination_country ?? "—"}</div></td>
                <td>{companyName(r.buyer, lang)}</td>
                <td>{r.rfq_recipients?.[0]?.count ?? 0} / {r.quotes?.[0]?.count ?? 0}</td>
                <td className="nowrap muted">{fmtDate(r.created_at, lang)}</td>
                <td>
                  <form action={adminRfqAction} className="inline-form">
                    <input type="hidden" name="lang" value={lang} />
                    <input type="hidden" name="id" value={r.id} />
                    <select name="status" defaultValue={r.status}>{["open", "pending_review", "cancelled", "expired"].map((k) => <option key={k} value={k}>{label(rfqStatus, k, lang)}</option>)}</select>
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
