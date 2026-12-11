import Link from "next/link";
import { addManualLeadAction } from "@/app/dash-actions";
import ActionForm, { Submit } from "@/components/ActionForm";
import Box from "@/components/Box";
import { companyName, fmtDate, money } from "@/lib/dashdata";
import { formMessages, getDict, href, tr, type Lang } from "@/lib/i18n";
import { currencies, label, stageOrder, stages } from "@/lib/labels";
import { db, requireSeller } from "@/lib/session";

export const metadata = { title: "Leads" };

const sources: Record<string, [string, string]> = { message: ["Inquiry", "استفسار"], rfq: ["Buying request", "طلب شراء"], manual: ["Added by you", "أضفته أنت"] };

export default async function Leads({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ view?: string }> }) {
  const lang = (await params).lang as Lang;
  const d = getDict(lang);
  const view = (await searchParams).view === "list" ? "list" : "board";
  const acc = await requireSeller(lang, "/dashboard/leads");
  const { data } = await db()
    .from("leads")
    .select("id,title,stage,value,currency,source,next_follow_up_at,stage_changed_at,created_at,buyer:companies!leads_buyer_company_id_fkey(trade_name_en,trade_name_ar,legal_name,country_code)")
    .eq("seller_company_id", acc.company.id)
    .order("stage_changed_at", { ascending: false });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const leads = (data ?? []) as any[];
  const total = (s: string) => leads.filter((l) => l.stage === s).reduce((a, l) => a + (Number(l.value) || 0), 0);
  const won = leads.filter((l) => l.stage === "won").length;
  const closed = won + leads.filter((l) => l.stage === "lost").length;
  const h = (p: string) => href(lang, p);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <Box
        as="h1"
        title={`${tr(lang, "Leads", "العملاء المحتملون")} (${leads.length})`}
        more={
          <span className="tabs" style={{ border: 0 }}>
            <Link href={h("/dashboard/leads")} className={view === "board" ? "on" : undefined}>{tr(lang, "Pipeline", "مراحل البيع")}</Link>
            <Link href={h("/dashboard/leads?view=list")} className={view === "list" ? "on" : undefined}>{tr(lang, "List", "قائمة")}</Link>
          </span>
        }
      >
        <div className="stats">
          <div className="stat"><b>{leads.filter((l) => !["won", "lost"].includes(l.stage)).length}</b><span>{tr(lang, "Open", "مفتوحة")}</span></div>
          <div className="stat"><b>{won}</b><span>{tr(lang, "Won", "تم الاتفاق")}</span></div>
          <div className="stat"><b>{closed ? Math.round((won / closed) * 100) : 0}%</b><span>{tr(lang, "Win rate", "نسبة النجاح")}</span></div>
          <div className="stat"><b>{money(total("won"), "USD").replace(" USD", "")}</b><span>{tr(lang, "Won value (USD)", "قيمة الصفقات (دولار)")}</span></div>
        </div>
        {leads.length === 0 ? (
          <p className="empty">{tr(lang, "Leads appear here automatically when buyers send you an inquiry or you quote on a buying request. You can also add leads from outside the site.", "يظهر العملاء هنا تلقائياً عندما يرسل لك مشترٍ استفساراً أو عندما ترسل عرضاً على طلب شراء. يمكنك أيضاً إضافة عملاء من خارج الموقع.")}</p>
        ) : view === "board" ? (
          <div className="pipeline">
            {stageOrder.map((s) => {
              const col = leads.filter((l) => l.stage === s);
              return (
                <div className="col" key={s}>
                  <h3><span>{label(stages, s, lang)}</span><span className="muted">{col.length}</span></h3>
                  {col.map((l) => (
                    <Link className="lead" key={l.id} href={h(`/dashboard/leads/${l.id}`)}>
                      <div>{l.title || companyName(l.buyer, lang) || tr(lang, "Lead", "عميل")}</div>
                      <div className="muted">
                        {label(sources, l.source, lang)}
                        {l.value ? ` · ${money(l.value, l.currency)}` : ""}
                      </div>
                      {l.next_follow_up_at && (
                        <div className="muted" style={{ color: l.next_follow_up_at.slice(0, 10) <= today ? "#C4561A" : undefined }}>
                          {tr(lang, "Follow up", "متابعة")}: {fmtDate(l.next_follow_up_at, lang)}
                        </div>
                      )}
                    </Link>
                  ))}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="tablewrap">
            <table>
              <thead><tr><th>{tr(lang, "Lead", "العميل")}</th><th>{tr(lang, "Stage", "المرحلة")}</th><th>{tr(lang, "Source", "المصدر")}</th><th>{tr(lang, "Value", "القيمة")}</th><th>{tr(lang, "Follow up", "المتابعة")}</th><th>{tr(lang, "Created", "تاريخ الإنشاء")}</th></tr></thead>
              <tbody>
                {leads.map((l) => (
                  <tr key={l.id}>
                    <td><Link href={h(`/dashboard/leads/${l.id}`)}>{l.title || companyName(l.buyer, lang) || "—"}</Link></td>
                    <td><span className={`status s-${l.stage}`}>{label(stages, l.stage, lang)}</span></td>
                    <td>{label(sources, l.source, lang)}</td>
                    <td className="nowrap">{money(l.value, l.currency)}</td>
                    <td className="nowrap">{fmtDate(l.next_follow_up_at, lang)}</td>
                    <td className="nowrap muted">{fmtDate(l.created_at, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Box>
      <details className="box">
        <summary>+ {tr(lang, "Add a lead from outside the site", "إضافة عميل من خارج الموقع")}</summary>
        <div className="box-body">
          <ActionForm action={addManualLeadAction} messages={formMessages(d)} lang={lang}>
            <div className="cols2">
              <label>{tr(lang, "What is it about?", "موضوع الفرصة")}<input name="title" required placeholder={tr(lang, "e.g. 2 containers of olive oil", "مثال: حاويتان من زيت الزيتون")} /></label>
              <label>{tr(lang, "Company or contact", "الشركة أو جهة الاتصال")}<input name="contact" /></label>
              <label>{tr(lang, "Expected value", "القيمة المتوقعة")}<input type="number" step="any" min="0" name="value" /></label>
              <label>{tr(lang, "Currency", "العملة")}<select name="currency">{currencies.map((c) => <option key={c}>{c}</option>)}</select></label>
            </div>
            <label>{tr(lang, "Note", "ملاحظة")}<textarea name="note" /></label>
            <div><Submit label={tr(lang, "Add lead", "إضافة")} busy={d.working} /></div>
          </ActionForm>
        </div>
      </details>
    </>
  );
}
