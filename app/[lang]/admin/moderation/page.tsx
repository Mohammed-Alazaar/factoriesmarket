import Link from "next/link";
import { adminReportAction, adminReviewAction, adminVerificationAction } from "@/app/dash-actions";
import Box from "@/components/Box";
import { companyName, fmtDate } from "@/lib/dashdata";
import { href, tr, type Lang } from "@/lib/i18n";
import { label, reportStatus } from "@/lib/labels";
import { db } from "@/lib/session";
import { privateUrl } from "@/lib/storage";
import PendingButton from "@/components/PendingButton";

export const metadata = { title: "Moderation" };

const targetLink = (type: string, id: string) =>
  type === "company" ? `/suppliers/${id}` : type === "product" ? `/products/${id}` : type === "rfq" ? `/buying-requests/${id}` : null;

export default async function Moderation({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  const sb = db();
  const cf = "id,trade_name_en,trade_name_ar,legal_name,registration_no,country_code,website";
  const [{ data: vreqs }, { data: reports }, { data: reviews }] = await Promise.all([
    sb.from("verification_requests").select(`*,company:companies(${cf})`).eq("status", "submitted").order("created_at"),
    sb.from("reports").select("*,reporter:profiles!reports_reporter_id_fkey(full_name)").in("status", ["open", "reviewing"]).order("created_at"),
    sb.from("reviews").select("*,seller:companies!reviews_seller_company_id_fkey(trade_name_en,legal_name),buyer:companies!reviews_buyer_company_id_fkey(trade_name_en,legal_name)").eq("status", "pending").order("created_at"),
  ]);
  // Short-lived links to private verification documents.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const docLinks = new Map<string, { name: string; url: string | null }[]>();
  for (const v of vreqs ?? []) {
    const docs = (v.documents ?? []) as { path?: string; name?: string }[];
    docLinks.set(v.id, await Promise.all(docs.filter((x) => x.path).map(async (x) => ({ name: x.name ?? "file", url: await privateUrl(x.path!) }))));
  }
  const h = (p: string) => href(lang, p);
  return (
    <>
      <Box as="h1" title={`${tr(lang, "Verification requests", "طلبات التوثيق")} (${(vreqs ?? []).length})`}>
        {(vreqs ?? []).length ? (
          <ul className="rfq">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(vreqs ?? []).map((v: any) => {
              const info = (v.documents ?? []).find((x: { registration_no?: string }) => "registration_no" in x) ?? {};
              return (
                <li key={v.id} style={{ padding: "12px 0" }}>
                  <Link href={h(`/suppliers/${v.company?.id}`)} style={{ fontWeight: "bold" }}>{companyName(v.company, lang)}</Link> <span className="muted">· {v.company?.country_code} · {fmtDate(v.created_at, lang)}</span>
                  <dl className="specs" style={{ marginTop: 6 }}>
                    <dt>{tr(lang, "Registration no.", "رقم السجل")}</dt><dd>{info.registration_no || v.company?.registration_no || "—"}</dd>
                    <dt>{tr(lang, "Contact", "التواصل")}</dt><dd>{info.contact || "—"}</dd>
                    <dt>{tr(lang, "Website", "الموقع")}</dt><dd dir="ltr">{v.company?.website || "—"}</dd>
                    {info.note && (<><dt>{tr(lang, "Note", "ملاحظة")}</dt><dd>{info.note}</dd></>)}
                    <dt>{tr(lang, "Documents", "الوثائق")}</dt>
                    <dd>{(docLinks.get(v.id) ?? []).map((x, i) => (x.url ? <a key={i} href={x.url} target="_blank" rel="noopener" style={{ marginInlineEnd: 10 }}>{x.name}</a> : null))}{!(docLinks.get(v.id) ?? []).length && "—"}</dd>
                  </dl>
                  <form action={adminVerificationAction} className="inline-form" style={{ marginTop: 6 }}>
                    <input type="hidden" name="lang" value={lang} />
                    <input type="hidden" name="id" value={v.id} />
                    <input name="note" placeholder={tr(lang, "Note to the company (optional)", "ملاحظة للشركة (اختياري)")} style={{ minWidth: 220 }} />
                    <PendingButton className="btn-sm" name="decision" value="approve">{tr(lang, "Approve", "موافقة")}</PendingButton>
                    <PendingButton className="btn-sm danger" name="decision" value="reject">{tr(lang, "Reject", "رفض")}</PendingButton>
                  </form>
                </li>
              );
            })}
          </ul>
        ) : <p className="empty">{tr(lang, "No requests waiting.", "لا توجد طلبات بانتظار المراجعة.")}</p>}
      </Box>
      <Box title={`${tr(lang, "Reports", "البلاغات")} (${(reports ?? []).length})`}>
        {(reports ?? []).length ? (
          <ul className="rfq">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(reports ?? []).map((r: any) => {
              const link = targetLink(r.target_type, r.target_id);
              return (
                <li key={r.id} style={{ padding: "10px 0" }}>
                  <strong>{r.reason}</strong> · {r.target_type} {link && <Link href={h(link)}>{tr(lang, "open", "فتح")}</Link>} <span className={`status s-${r.status}`}>{label(reportStatus, r.status, lang)}</span>
                  {r.details && <div style={{ whiteSpace: "pre-line" }}>{r.details}</div>}
                  <div className="muted">{r.reporter?.full_name ?? "—"} · {fmtDate(r.created_at, lang, true)}</div>
                  <form action={adminReportAction} className="inline-form" style={{ marginTop: 6 }}>
                    <input type="hidden" name="lang" value={lang} />
                    <input type="hidden" name="id" value={r.id} />
                    <input name="resolution" placeholder={tr(lang, "What was done", "الإجراء المتخذ")} style={{ minWidth: 200 }} />
                    <PendingButton className="btn-sm" name="status" value="reviewing">{label(reportStatus, "reviewing", lang)}</PendingButton>
                    <PendingButton className="btn-sm" name="status" value="resolved">{label(reportStatus, "resolved", lang)}</PendingButton>
                    <PendingButton className="btn-sm" name="status" value="dismissed">{label(reportStatus, "dismissed", lang)}</PendingButton>
                  </form>
                </li>
              );
            })}
          </ul>
        ) : <p className="empty">{tr(lang, "No open reports.", "لا توجد بلاغات مفتوحة.")}</p>}
      </Box>
      <Box title={`${tr(lang, "Reviews waiting", "تقييمات بانتظار المراجعة")} (${(reviews ?? []).length})`}>
        {(reviews ?? []).length ? (
          <ul className="rfq">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(reviews ?? []).map((r: any) => (
              <li key={r.id} style={{ padding: "10px 0" }}>
                <strong>{companyName(r.buyer, lang)}</strong> → <strong>{companyName(r.seller, lang)}</strong> <span className="stars">{"★".repeat(r.quality ?? 0)}</span>
                {r.body && <div style={{ whiteSpace: "pre-line" }}>{r.body}</div>}
                <form action={adminReviewAction} className="inline-form" style={{ marginTop: 6 }}>
                  <input type="hidden" name="lang" value={lang} />
                  <input type="hidden" name="id" value={r.id} />
                  <PendingButton className="btn-sm" name="status" value="published">{tr(lang, "Publish", "نشر")}</PendingButton>
                  <PendingButton className="btn-sm danger" name="status" value="hidden">{tr(lang, "Hide", "إخفاء")}</PendingButton>
                </form>
              </li>
            ))}
          </ul>
        ) : <p className="empty">—</p>}
      </Box>
    </>
  );
}
