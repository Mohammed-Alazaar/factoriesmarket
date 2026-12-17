import Link from "next/link";
import { notFound } from "next/navigation";
import { sendQuoteAction } from "@/app/dash-actions";
import ActionForm, { Submit } from "@/components/ActionForm";
import Box from "@/components/Box";
import ReportButton from "@/components/ReportButton";
import SaveButton from "@/components/SaveButton";
import Status from "@/components/Status";
import { getAccount, isSellerKind } from "@/lib/account";
import { fmtDate, money } from "@/lib/dashdata";
import { formMessages, getDict, href, tr, type Lang } from "@/lib/i18n";
import { buyerTypes, currencies, incoterms, label, quoteStatus, rfqStatus } from "@/lib/labels";
import { db, isUuid } from "@/lib/session";
import { supabaseConfigured } from "@/lib/supabase/server";
import { noIndex, pageMeta } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang: l, id } = await params;
  const lang = l as Lang;
  if (!isUuid(id) || !supabaseConfigured) return { title: "Buying request" };
  const { data: r } = await db().from("rfqs").select("title,description,quantity,unit,status,visibility").eq("id", id).maybeSingle();
  if (!r || r.visibility !== "public") return { title: "Buying request", ...noIndex };
  const title = tr(lang, `Buying request: ${r.title}`, `طلب شراء: ${r.title}`);
  const desc = `${r.title}${r.quantity ? ` - ${r.quantity} ${r.unit ?? ""}` : ""}. ${r.description ?? ""}`.replace(/\s+/g, " ").slice(0, 160);
  return { ...pageMeta(lang, `/buying-requests/${id}`, title, desc), ...(r.status !== "open" ? noIndex : {}) };
}

export default async function RfqPage({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang: l, id } = await params;
  const lang = l as Lang;
  const d = getDict(lang);
  if (!isUuid(id) || !supabaseConfigured) notFound();
  const sb = db();
  const { data: r } = await sb
    .from("rfqs")
    .select("id,title,description,quantity,unit,target_price,currency,incoterm,destination_country,destination_port,deadline,status,visibility,created_at,buyer_company_id,category:categories(name_en,name_ar),country:countries!rfqs_destination_country_fkey(name_en,name_ar)")
    .eq("id", id)
    .maybeSingle();
  const acc = await getAccount();
  // Only open public requests are visible, except to the buyer who posted it.
  if (!r || ((r.status === "pending_review" || r.visibility !== "public") && r.buyer_company_id !== acc?.company?.id)) notFound();
  const [{ count: quoteCount }, { data: bp }, myQuote] = await Promise.all([
    sb.from("quotes").select("id", { count: "exact", head: true }).eq("rfq_id", id),
    sb.from("buyer_profiles").select("buyer_type").eq("company_id", r.buyer_company_id).maybeSingle(),
    acc?.company ? sb.from("quotes").select("*").eq("rfq_id", id).eq("seller_company_id", acc.company.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const mine = acc?.company?.id === r.buyer_company_id;
  const canQuote = Boolean(acc?.company && isSellerKind(acc.company.kind) && !mine && r.status === "open");
  const q = myQuote.data;
  const back = href(lang, `/buying-requests/${id}`);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rr = r as any;

  return (
    <>
      <div className="crumbs">
        <Link href={href(lang, "/")}>{d.home}</Link> › <Link href={href(lang, "/buying-requests")}>{d.buyingRequests}</Link>
      </div>
      <div className="row">
        <Box as="h1" title={<>{r.title} <Status map={rfqStatus} value={r.status} lang={lang} /></>} style={{ flex: "999 1 520px", minWidth: 0 }}>
          <div className="box-body">
            <dl className="specs">
              <dt>{d.quantity}</dt><dd><strong>{Number(r.quantity).toLocaleString("en-US")} {r.unit}</strong></dd>
              {rr.category && (<><dt>{d.category}</dt><dd>{lang === "ar" ? rr.category.name_ar : rr.category.name_en}</dd></>)}
              {r.target_price && (<><dt>{tr(lang, "Target price", "السعر المستهدف")}</dt><dd>{money(r.target_price, r.currency)} / {r.unit}</dd></>)}
              {r.incoterm && (<><dt>{tr(lang, "Delivery terms", "شروط التسليم")}</dt><dd>{r.incoterm}</dd></>)}
              {rr.country && (<><dt>{tr(lang, "Buyer country", "بلد المشتري")}</dt><dd>{lang === "ar" ? rr.country.name_ar : rr.country.name_en}</dd></>)}
              {r.destination_port && (<><dt>{tr(lang, "Destination port", "ميناء الوصول")}</dt><dd>{r.destination_port}</dd></>)}
              {bp?.buyer_type && (<><dt>{tr(lang, "Buyer type", "نوع المشتري")}</dt><dd>{label(buyerTypes, bp.buyer_type, lang)}</dd></>)}
              {r.deadline && (<><dt>{tr(lang, "Quotes needed by", "آخر موعد للعروض")}</dt><dd>{fmtDate(r.deadline, lang)}</dd></>)}
              <dt>{d.posted}</dt><dd>{fmtDate(r.created_at, lang)}</dd>
              <dt>{tr(lang, "Quotes so far", "العروض حتى الآن")}</dt><dd>{quoteCount ?? 0}</dd>
            </dl>
            {r.description && <p style={{ whiteSpace: "pre-line", fontSize: 14 }}>{r.description}</p>}
            <p className="muted" style={{ marginBottom: 0 }}>{tr(lang, "The buyer's company name is shared with suppliers once they send a quote.", "يظهر اسم شركة المشتري للموردين بعد إرسال عرض السعر.")}</p>
            <div style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap" }}>
              {acc && <SaveButton lang={lang} type="rfq" id={r.id} back={back} />}
              {mine && <Link className="btn btn-navy" href={href(lang, `/dashboard/requests/${r.id}`)}>{tr(lang, "Manage this request", "إدارة هذا الطلب")}</Link>}
            </div>
          </div>
        </Box>
        <section className="box" id="quote" style={{ flex: "1 1 340px" }}>
          <div className="box-head"><h2>{tr(lang, "Send a quote", "أرسل عرض سعر")}</h2></div>
          {!acc ? (
            <div className="box-body">
              <p style={{ marginTop: 0 }}>{tr(lang, "Suppliers: sign in or join free to quote on this request.", "للموردين: سجّل الدخول أو انضم مجاناً لإرسال عرض على هذا الطلب.")}</p>
              <div style={{ display: "flex", gap: 10 }}>
                <Link className="btn btn-navy" href={`${href(lang, "/sign-in")}?next=${encodeURIComponent(back)}`}>{d.signIn}</Link>
                <Link className="btn btn-outline" href={`${href(lang, "/join")}?type=supplier&next=${encodeURIComponent(back)}`}>{d.joinFree}</Link>
              </div>
            </div>
          ) : mine ? (
            <p className="empty">{tr(lang, "This is your request.", "هذا طلبك.")}</p>
          ) : !canQuote ? (
            <p className="empty">
              {r.status !== "open"
                ? tr(lang, "This request is closed.", "هذا الطلب مغلق.")
                : <>{tr(lang, "Only supplier accounts can send quotes.", "فقط حسابات الموردين يمكنها إرسال العروض.")} <Link href={href(lang, "/dashboard/company")}>{tr(lang, "Turn on supplier tools", "فعّل أدوات المورد")}</Link></>}
            </p>
          ) : (
            <div className="box-body">
              {q && <p className="ok">{tr(lang, "You already quoted", "لقد أرسلت عرضاً")}: {money(q.unit_price, q.currency)} · <Status map={quoteStatus} value={q.status} lang={lang} /><br />{tr(lang, "Sending again updates your quote.", "الإرسال مرة أخرى يحدّث عرضك.")}</p>}
              <ActionForm action={sendQuoteAction} messages={formMessages(d)} lang={lang}>
                <input type="hidden" name="rfqId" value={r.id} />
                <div className="cols2">
                  <label>{tr(lang, "Unit price", "سعر الوحدة")} *<input type="number" step="any" min="0" name="unitPrice" required defaultValue={q?.unit_price ?? ""} /></label>
                  <label>{tr(lang, "Currency", "العملة")}<select name="currency" defaultValue={q?.currency ?? "USD"}>{currencies.map((c) => <option key={c}>{c}</option>)}</select></label>
                  <label>{tr(lang, "Delivery terms", "شروط التسليم")}<select name="incoterm" defaultValue={q?.incoterm ?? r.incoterm ?? ""}><option value="">—</option>{incoterms.map((c) => <option key={c}>{c}</option>)}</select></label>
                  <label>{tr(lang, "Minimum order", "الحد الأدنى للطلب")}<input type="number" step="any" min="0" name="moq" defaultValue={q?.moq ?? ""} /></label>
                  <label>{tr(lang, "Lead time (days)", "مدة التسليم (أيام)")}<input type="number" min="0" name="leadTime" defaultValue={q?.lead_time_days ?? ""} /></label>
                  <label>{tr(lang, "Valid until", "صالح حتى")}<input type="date" name="validUntil" defaultValue={q?.valid_until ?? ""} /></label>
                </div>
                <label>{tr(lang, "Payment terms", "شروط الدفع")}<input name="paymentTerms" placeholder="30% T/T, 70% before shipping" defaultValue={q?.payment_terms ?? ""} /></label>
                <label>{tr(lang, "Message to the buyer", "رسالة إلى المشتري")}<textarea name="notes" defaultValue={q?.notes ?? ""} /></label>
                <div><Submit label={tr(lang, "Send quote", "إرسال العرض")} busy={d.working} className="btn btn-orange" /></div>
              </ActionForm>
            </div>
          )}
        </section>
      </div>
      {acc && !mine && <ReportButton lang={lang} targetType="rfq" targetId={r.id} />}
    </>
  );
}
