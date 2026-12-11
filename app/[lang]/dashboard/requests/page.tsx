import Link from "next/link";
import Box from "@/components/Box";
import Status from "@/components/Status";
import { fmtDate } from "@/lib/dashdata";
import { getDict, href, tr, type Lang } from "@/lib/i18n";
import { rfqStatus } from "@/lib/labels";
import { db, requireCompany } from "@/lib/session";

export const metadata = { title: "My buying requests" };

export default async function MyRequests({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  const d = getDict(lang);
  const acc = await requireCompany(lang, "/dashboard/requests");
  const { data } = await db()
    .from("rfqs")
    .select("id,title,quantity,unit,status,deadline,created_at,quotes(status)")
    .eq("buyer_company_id", acc.company.id)
    .order("created_at", { ascending: false });
  const h = (p: string) => href(lang, p);
  return (
    <Box as="h1" title={tr(lang, "My buying requests", "طلبات الشراء الخاصة بي")} more={<Link className="btn btn-orange" style={{ minHeight: 32 }} href={h("/post-request")}>+ {d.postBuyingRequest}</Link>}>
      {(data ?? []).length ? (
        <div className="tablewrap">
          <table>
            <thead><tr><th>{tr(lang, "Request", "الطلب")}</th><th>{tr(lang, "Quantity", "الكمية")}</th><th>{tr(lang, "Quotes", "العروض")}</th><th>{tr(lang, "Status", "الحالة")}</th><th>{tr(lang, "Posted", "تاريخ النشر")}</th></tr></thead>
            <tbody>
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(data ?? []).map((r: any) => {
                const fresh = (r.quotes ?? []).filter((q: { status: string }) => q.status === "submitted").length;
                return (
                  <tr key={r.id}>
                    <td><Link href={h(`/dashboard/requests/${r.id}`)} style={{ fontWeight: "bold" }}>{r.title}</Link>{r.deadline && <div className="muted">{tr(lang, "Deadline", "آخر موعد")}: {fmtDate(r.deadline, lang)}</div>}</td>
                    <td className="nowrap">{Number(r.quantity).toLocaleString("en-US")} {r.unit}</td>
                    <td>{(r.quotes ?? []).length} {fresh ? <span className="badge">{fresh} {tr(lang, "new", "جديد")}</span> : null}</td>
                    <td><Status map={rfqStatus} value={r.status} lang={lang} /></td>
                    <td className="nowrap muted">{fmtDate(r.created_at, lang)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">{tr(lang, "You haven't posted any buying requests. Post one and matching suppliers will send you quotes.", "لم تنشر أي طلب شراء. انشر طلباً وسيرسل لك الموردون المناسبون عروض أسعار.")}</p>
      )}
    </Box>
  );
}
