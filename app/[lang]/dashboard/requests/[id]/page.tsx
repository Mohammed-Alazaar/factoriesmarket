import Link from "next/link";
import { notFound } from "next/navigation";
import { markOrderedAction, quoteDecisionAction, setRfqStatusAction } from "@/app/dash-actions";
import { ClearDraft } from "@/components/DraftKeeper";
import Box from "@/components/Box";
import Status, { Verified } from "@/components/Status";
import { companyName, fmtDate, money } from "@/lib/dashdata";
import { getDict, href, tr, type Lang } from "@/lib/i18n";
import { label, businessTypes, quoteStatus, rfqStatus } from "@/lib/labels";
import { db, isUuid, requireCompany } from "@/lib/session";
import PendingButton from "@/components/PendingButton";

export const metadata = { title: "Buying request" };

export default async function RequestDetail({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang: l, id } = await params;
  const lang = l as Lang;
  const d = getDict(lang);
  const acc = await requireCompany(lang, `/dashboard/requests/${id}`);
  if (!isUuid(id)) notFound();
  const sb = db();
  const { data: r } = await sb.from("rfqs").select("*,category:categories(name_en,name_ar)").eq("id", id).eq("buyer_company_id", acc.company.id).maybeSingle();
  if (!r) notFound();
  const [{ data: quotes }, { data: convs }] = await Promise.all([
    sb
      .from("quotes")
      .select("*,seller:companies!quotes_seller_company_id_fkey(id,trade_name_en,trade_name_ar,legal_name,country_code,city,business_type,verification_level,year_founded)")
      .eq("rfq_id", id)
      .order("unit_price"),
    sb.from("conversations").select("id,seller_company_id").eq("rfq_id", id),
  ]);
  const { data: deals } = await sb.from("deals").select("seller_company_id,leads!inner(rfq_id)").eq("buyer_company_id", acc.company.id).eq("leads.rfq_id", id);
  const ordered = new Set((deals ?? []).map((x) => x.seller_company_id as string));
  const convBySeller = new Map((convs ?? []).map((c) => [c.seller_company_id, c.id]));
  const h = (p: string) => href(lang, p);
  const hidden = (
    <>
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="id" value={r.id} />
    </>
  );
  return (
    <>
      <ClearDraft id="post-request" />
      <div className="crumbs">
        <Link href={h("/dashboard")}>{tr(lang, "Dashboard", "لوحة التحكم")}</Link> › <Link href={h("/dashboard/requests")}>{tr(lang, "My buying requests", "طلبات الشراء الخاصة بي")}</Link>
      </div>
      <Box as="h1" title={<>{r.title} <Status map={rfqStatus} value={r.status} lang={lang} /></>}>
        <div className="box-body">
          <dl className="specs">
            <dt>{d.quantity}</dt><dd>{Number(r.quantity).toLocaleString("en-US")} {r.unit}</dd>
            {r.category && (<><dt>{d.category}</dt><dd>{lang === "ar" ? r.category.name_ar : r.category.name_en}</dd></>)}
            {r.target_price && (<><dt>{tr(lang, "Target price", "السعر المستهدف")}</dt><dd>{money(r.target_price, r.currency)}</dd></>)}
            {r.incoterm && (<><dt>{tr(lang, "Delivery terms", "شروط التسليم")}</dt><dd>{r.incoterm}</dd></>)}
            {r.destination_country && (<><dt>{tr(lang, "Destination", "الوجهة")}</dt><dd>{r.destination_country}</dd></>)}
            {r.deadline && (<><dt>{tr(lang, "Deadline", "آخر موعد")}</dt><dd>{fmtDate(r.deadline, lang)}</dd></>)}
            <dt>{d.posted}</dt><dd>{fmtDate(r.created_at, lang)}</dd>
          </dl>
          {r.description && <p style={{ whiteSpace: "pre-line" }}>{r.description}</p>}
          <form action={setRfqStatusAction} className="inline-form" style={{ marginTop: 10 }}>
            {hidden}
            {r.status === "open" ? (
              <>
                <PendingButton className="btn-sm" name="status" value="awarded">{tr(lang, "Mark as done (supplier chosen)", "تم اختيار مورد")}</PendingButton>
                <PendingButton className="btn-sm" name="status" value="cancelled">{tr(lang, "Close request", "إغلاق الطلب")}</PendingButton>
              </>
            ) : (
              <PendingButton className="btn-sm" name="status" value="open">{tr(lang, "Reopen request", "إعادة فتح الطلب")}</PendingButton>
            )}
            <Link className="btn-sm" href={h(`/buying-requests/${r.id}`)}>{tr(lang, "Public page", "الصفحة العامة")}</Link>
          </form>
        </div>
      </Box>
      <Box title={`${tr(lang, "Quotes received", "العروض المستلمة")} (${(quotes ?? []).length})`}>
        {(quotes ?? []).length ? (
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>{tr(lang, "Supplier", "المورد")}</th>
                  <th>{tr(lang, "Unit price", "سعر الوحدة")}</th>
                  <th>{tr(lang, "Min. order", "أقل طلب")}</th>
                  <th>{tr(lang, "Lead time", "مدة التسليم")}</th>
                  <th>{tr(lang, "Terms", "الشروط")}</th>
                  <th>{tr(lang, "Status", "الحالة")}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {(quotes ?? []).map((q: any) => (
                  <tr key={q.id}>
                    <td>
                      <Link href={h(`/suppliers/${q.seller?.id}`)} style={{ fontWeight: "bold" }}>{companyName(q.seller, lang)}</Link> <Verified level={q.seller?.verification_level} lang={lang} />
                      <div className="muted">{[label(businessTypes, q.seller?.business_type, lang), q.seller?.country_code, q.seller?.year_founded ? `${tr(lang, "since", "منذ")} ${q.seller.year_founded}` : ""].filter(Boolean).join(" · ")}</div>
                      {q.notes && <div style={{ whiteSpace: "pre-line", marginTop: 4 }}>{q.notes}</div>}
                    </td>
                    <td className="nowrap"><strong>{money(q.unit_price, q.currency)}</strong>{q.incoterm ? ` ${q.incoterm}` : ""}</td>
                    <td>{q.moq ?? "—"}</td>
                    <td>{q.lead_time_days ? `${q.lead_time_days} ${tr(lang, "days", "يوم")}` : "—"}</td>
                    <td>{q.payment_terms ?? "—"}{q.valid_until ? <div className="muted">{tr(lang, "Valid until", "صالح حتى")} {fmtDate(q.valid_until, lang)}</div> : null}</td>
                    <td><Status map={quoteStatus} value={q.status} lang={lang} /></td>
                    <td className="end">
                      <form action={quoteDecisionAction} className="inline-form" style={{ justifyContent: "flex-end" }}>
                        <input type="hidden" name="lang" value={lang} />
                        <input type="hidden" name="quoteId" value={q.id} />
                        {q.status !== "accepted" && <PendingButton className="btn-sm" name="decision" value="accept">{tr(lang, "Accept", "قبول")}</PendingButton>}
                        {q.status === "accepted" && !ordered.has(q.seller_company_id) && <PendingButton className="btn-sm" formAction={markOrderedAction}>{tr(lang, "Mark as ordered", "تسجيل كطلب مؤكد")}</PendingButton>}
                        {q.status === "accepted" && ordered.has(q.seller_company_id) && <Link className="btn-sm" href={h("/dashboard/deals")}>{tr(lang, "Ordered", "تم الطلب")}</Link>}
                        {q.status !== "rejected" && <PendingButton className="btn-sm" name="decision" value="reject">{tr(lang, "Decline", "رفض")}</PendingButton>}
                        {convBySeller.get(q.seller_company_id) && <Link className="btn-sm" href={h(`/dashboard/messages/${convBySeller.get(q.seller_company_id)}`)}>{tr(lang, "Message", "مراسلة")}</Link>}
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">{tr(lang, "No quotes yet. Matching suppliers have been notified.", "لا توجد عروض بعد. تم إشعار الموردين المناسبين.")}</p>
        )}
      </Box>
    </>
  );
}
