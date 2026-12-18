import Link from "next/link";
import { notFound } from "next/navigation";
import { addLeadNoteAction, addLeadTaskAction, toggleLeadTaskAction, updateLeadAction } from "@/app/dash-actions";
import Box from "@/components/Box";
import { Submit } from "@/components/ActionForm";
import { companyName, fmtDate, money, productTitle } from "@/lib/dashdata";
import { getDict, href, tr, type Lang } from "@/lib/i18n";
import { currencies, label, lostReasons, stageOrder, stages } from "@/lib/labels";
import { db, isUuid, requireSeller } from "@/lib/session";
import PendingButton from "@/components/PendingButton";

export const metadata = { title: "Lead" };

export default async function LeadPage({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang: l, id } = await params;
  const lang = l as Lang;
  const d = getDict(lang);
  const acc = await requireSeller(lang, `/dashboard/leads/${id}`);
  if (!isUuid(id)) notFound();
  const sb = db();
  const { data: lead } = await sb
    .from("leads")
    .select("*,buyer:companies!leads_buyer_company_id_fkey(id,trade_name_en,trade_name_ar,legal_name,city,country_code,website,phone,business_type),product:products(id,title_en,title_ar),rfq:rfqs(id,title,quantity,unit)")
    .eq("id", id)
    .eq("seller_company_id", acc.company.id)
    .maybeSingle();
  if (!lead) notFound();
  const [notes, tasks, history, buyerProfile] = await Promise.all([
    sb.from("lead_notes").select("id,body,created_at,author:profiles(full_name)").eq("lead_id", id).order("created_at", { ascending: false }),
    sb.from("lead_tasks").select("id,title,due_at,done_at").eq("lead_id", id).order("created_at"),
    sb.from("lead_stage_history").select("from_stage,to_stage,changed_at").eq("lead_id", id).order("changed_at", { ascending: false }),
    lead.buyer?.id ? sb.from("buyer_profiles").select("buyer_type,annual_volume,typical_order,timeline").eq("company_id", lead.buyer.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const h = (p: string) => href(lang, p);
  const hidden = (
    <>
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="id" value={lead.id} />
    </>
  );

  return (
    <>
      <div className="crumbs">
        <Link href={h("/dashboard")}>{tr(lang, "Dashboard", "لوحة التحكم")}</Link> › <Link href={h("/dashboard/leads")}>{tr(lang, "Leads", "العملاء المحتملون")}</Link>
      </div>
      <div className="row">
        <div style={{ flex: "999 1 420px", display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
          <Box as="h1" title={<>{lead.title || companyName(lead.buyer, lang) || tr(lang, "Lead", "عميل")} <span className={`status s-${lead.stage}`}>{label(stages, lead.stage, lang)}</span></>}>
            <form action={updateLeadAction} className="box-body form">
              {hidden}
              <div className="cols2">
                <label>{tr(lang, "Title", "العنوان")}<input name="title" defaultValue={lead.title ?? ""} /></label>
                <label>{tr(lang, "Stage", "المرحلة")}
                  <select name="stage" defaultValue={lead.stage}>{stageOrder.map((s) => <option key={s} value={s}>{label(stages, s, lang)}</option>)}</select>
                </label>
                <label>{tr(lang, "Deal value", "قيمة الصفقة")}<input type="number" step="any" min="0" name="value" defaultValue={lead.value ?? ""} /></label>
                <label>{tr(lang, "Currency", "العملة")}<select name="currency" defaultValue={lead.currency ?? "USD"}>{currencies.map((c) => <option key={c}>{c}</option>)}</select></label>
                <label>{tr(lang, "Next follow-up", "موعد المتابعة القادم")}<input type="date" name="followUp" defaultValue={lead.next_follow_up_at?.slice(0, 10) ?? ""} /></label>
                <label>{tr(lang, "If lost, why?", "في حال الخسارة، ما السبب؟")}
                  <select name="lostReason" defaultValue={lead.lost_reason ?? ""}><option value="">—</option>{Object.keys(lostReasons).map((k) => <option key={k} value={k}>{label(lostReasons, k, lang)}</option>)}</select>
                </label>
              </div>
              <label>{tr(lang, "Tags (comma separated)", "وسوم (افصل بفاصلة)")}<input name="tags" defaultValue={(lead.tags ?? []).join(", ")} /></label>
              <div><Submit label={tr(lang, "Save", "حفظ")} busy={d.working} /></div>
            </form>
          </Box>

          <Box title={tr(lang, "Tasks", "المهام")}>
            {(tasks.data ?? []).length > 0 && (
              <ul className="rfq">
                {(tasks.data ?? []).map((t) => (
                  <li key={t.id}>
                    <form action={toggleLeadTaskAction} className="inline-form">
                      {hidden}
                      <input type="hidden" name="taskId" value={t.id} />
                      <input type="hidden" name="done" value={t.done_at ? "0" : "1"} />
                      <PendingButton className="btn-sm" aria-label={t.done_at ? "Undo" : "Done"}>{t.done_at ? "☑" : "☐"}</PendingButton>
                      <span style={{ textDecoration: t.done_at ? "line-through" : undefined }}>{t.title}</span>
                      {t.due_at && <span className="muted">· {fmtDate(t.due_at, lang)}</span>}
                    </form>
                  </li>
                ))}
              </ul>
            )}
            <form action={addLeadTaskAction} className="box-body inline-form">
              {hidden}
              <input name="title" placeholder={tr(lang, "e.g. Send samples", "مثال: إرسال عينات")} required style={{ flex: 1, minWidth: 160 }} />
              <input type="date" name="due" />
              <PendingButton className="btn-sm">{tr(lang, "Add task", "إضافة مهمة")}</PendingButton>
            </form>
          </Box>

          <Box title={tr(lang, "Notes", "الملاحظات")}>
            <form action={addLeadNoteAction} className="box-body form">
              {hidden}
              <textarea name="body" required placeholder={tr(lang, "Only your team can see notes.", "الملاحظات يراها فريقك فقط.")} />
              <div><Submit label={tr(lang, "Add note", "إضافة ملاحظة")} busy={d.working} className="btn-sm" /></div>
            </form>
            <ul className="rfq">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(notes.data ?? []).map((n: any) => (
                <li key={n.id} style={{ whiteSpace: "pre-line" }}>
                  {n.body}
                  <div className="muted">{n.author?.full_name ?? ""} · {fmtDate(n.created_at, lang, true)}</div>
                </li>
              ))}
            </ul>
          </Box>
        </div>

        <div style={{ flex: "1 1 280px", display: "flex", flexDirection: "column", gap: 16 }}>
          <Box title={tr(lang, "Buyer", "المشتري")}>
            <div className="box-body">
              {lead.buyer ? (
                <dl className="specs">
                  <dt>{d.company}</dt><dd><strong>{companyName(lead.buyer, lang)}</strong></dd>
                  {lead.buyer.city || lead.buyer.country_code ? (<><dt>{d.location}</dt><dd>{[lead.buyer.city, lead.buyer.country_code].filter(Boolean).join(", ")}</dd></>) : null}
                  {lead.buyer.website && (<><dt>{tr(lang, "Website", "الموقع")}</dt><dd dir="ltr">{lead.buyer.website}</dd></>)}
                  {lead.buyer.phone && (<><dt>{tr(lang, "Phone", "الهاتف")}</dt><dd dir="ltr">{lead.buyer.phone}</dd></>)}
                  {buyerProfile.data?.buyer_type && (<><dt>{tr(lang, "Buyer type", "نوع المشتري")}</dt><dd>{buyerProfile.data.buyer_type}</dd></>)}
                  {buyerProfile.data?.typical_order && (<><dt>{tr(lang, "Typical order", "حجم الطلب المعتاد")}</dt><dd>{buyerProfile.data.typical_order}</dd></>)}
                </dl>
              ) : (
                <span className="muted">{tr(lang, "Added manually", "أضيف يدوياً")}</span>
              )}
              {lead.conversation_id && (
                <p style={{ marginBottom: 0 }}><Link className="btn btn-navy" href={h(`/dashboard/messages/${lead.conversation_id}`)}>{tr(lang, "Open conversation", "فتح المحادثة")}</Link></p>
              )}
            </div>
          </Box>
          {(lead.product || lead.rfq) && (
            <Box title={tr(lang, "About", "بخصوص")}>
              <div className="box-body">
                {lead.product && <div>{d.products}: <Link href={h(`/products/${lead.product.id}`)}>{productTitle(lead.product, lang)}</Link></div>}
                {lead.rfq && <div>{d.buyingRequests}: <Link href={h(`/buying-requests/${lead.rfq.id}`)}>{lead.rfq.title}</Link> ({Number(lead.rfq.quantity).toLocaleString("en-US")} {lead.rfq.unit})</div>}
              </div>
            </Box>
          )}
          <Box title={tr(lang, "History", "السجل")}>
            <ul className="rfq">
              {(history.data ?? []).map((x, i) => (
                <li key={i}>
                  {x.from_stage ? `${label(stages, x.from_stage, lang)} → ` : ""}{label(stages, x.to_stage, lang)}
                  <div className="muted">{fmtDate(x.changed_at, lang, true)}</div>
                </li>
              ))}
              <li className="muted">{tr(lang, "Created", "تاريخ الإنشاء")}: {fmtDate(lead.created_at, lang, true)} · {money(lead.value, lead.currency)}</li>
            </ul>
          </Box>
        </div>
      </div>
    </>
  );
}
