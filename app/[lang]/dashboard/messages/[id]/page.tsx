import Link from "next/link";
import { smallImage } from "@/lib/images";
import { notFound } from "next/navigation";
import { archiveConversationAction, sendMessageAction } from "@/app/dash-actions";
import Box from "@/components/Box";
import { Submit } from "@/components/ActionForm";
import ReportButton from "@/components/ReportButton";
import { Verified } from "@/components/Status";
import { companyName, fmtDate, productTitle } from "@/lib/dashdata";
import { getDict, href, tr, type Lang } from "@/lib/i18n";
import { label, businessTypes } from "@/lib/labels";
import { db, isUuid, requireCompany } from "@/lib/session";
import PendingButton from "@/components/PendingButton";

export const metadata = { title: "Conversation" };

const companyFields = "id,trade_name_en,trade_name_ar,legal_name,city,country_code,business_type,verification_level,website,phone,logo_url";

export default async function Conversation({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang: l, id } = await params;
  const lang = l as Lang;
  const d = getDict(lang);
  const acc = await requireCompany(lang, `/dashboard/messages/${id}`);
  if (!isUuid(id)) notFound();
  const me = acc.company.id;
  const sb = db();
  const { data: c } = await sb
    .from("conversations")
    .select(`*,buyer:companies!conversations_buyer_company_id_fkey(${companyFields}),seller:companies!conversations_seller_company_id_fkey(${companyFields}),product:products(id,title_en,title_ar),rfq:rfqs(id,title,quantity,unit)`)
    .eq("id", id)
    .or(`buyer_company_id.eq.${me},seller_company_id.eq.${me}`)
    .maybeSingle();
  if (!c) notFound();
  const iAmSeller = c.seller_company_id === me;
  const other = iAmSeller ? c.buyer : c.seller;

  // Mark as read for my side.
  if ((iAmSeller ? c.seller_unread : c.buyer_unread) > 0) {
    await sb.from("conversations").update(iAmSeller ? { seller_unread: 0 } : { buyer_unread: 0 }).eq("id", c.id);
    await sb.from("messages").update({ read_at: new Date().toISOString() }).eq("conversation_id", c.id).neq("sender_company_id", me).is("read_at", null);
  }
  const [{ data: msgs }, { data: lead }] = await Promise.all([
    sb.from("messages").select("id,body,created_at,sender_company_id,read_at,sender:profiles(full_name)").eq("conversation_id", c.id).order("created_at"),
    iAmSeller ? sb.from("leads").select("id,stage").eq("conversation_id", c.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const h = (p: string) => href(lang, p);
  const hidden = (
    <>
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="id" value={c.id} />
    </>
  );

  return (
    <>
      <div className="crumbs">
        <Link href={h("/dashboard")}>{tr(lang, "Dashboard", "لوحة التحكم")}</Link> › <Link href={h("/dashboard/messages")}>{tr(lang, "Messages", "الرسائل")}</Link>
      </div>
      <div className="row">
        <Box as="h1" title={companyName(other, lang)} style={{ flex: "999 1 460px", minWidth: 0 }} more={c.status !== "open" ? <span className={`status s-${c.status}`}>{c.status}</span> : undefined}>
          <div className="thread">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(msgs ?? []).map((m: any) => {
              const mine = m.sender_company_id === me;
              return (
                <div key={m.id} className={`msg${mine ? " mine" : ""}`}>
                  {m.body}
                  <div className="meta">
                    {m.sender?.full_name ? `${m.sender.full_name} · ` : ""}
                    {fmtDate(m.created_at, lang, true)}
                    {mine && m.read_at ? ` · ${tr(lang, "Seen", "تمت القراءة")}` : ""}
                  </div>
                </div>
              );
            })}
          </div>
          {c.status === "open" ? (
            <form action={sendMessageAction} className="box-body form" style={{ borderTop: "1px solid #DDD" }}>
              {hidden}
              <textarea name="body" required placeholder={tr(lang, "Write your message...", "اكتب رسالتك...")} />
              <div><Submit label={tr(lang, "Send", "إرسال")} busy={d.working} /></div>
            </form>
          ) : (
            <p className="empty">{tr(lang, "This conversation is archived. Move it back to the inbox to reply.", "هذه المحادثة مؤرشفة. أعدها إلى الوارد للرد.")}</p>
          )}
        </Box>
        <div style={{ flex: "1 1 260px", display: "flex", flexDirection: "column", gap: 16 }}>
          <Box title={iAmSeller ? tr(lang, "Buyer", "المشتري") : tr(lang, "Supplier", "المورد")}>
            <div className="box-body">
              <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 8 }}>
                {other?.logo_url && <img src={smallImage(other.logo_url)} alt="" className="logo-sm" />}
                <div>
                  <strong>{companyName(other, lang)}</strong> <Verified level={other?.verification_level} lang={lang} />
                  <div className="muted">{[label(businessTypes, other?.business_type, lang), other?.city, other?.country_code].filter(Boolean).join(" · ")}</div>
                </div>
              </div>
              <dl className="specs">
                {other?.website && (<><dt>{tr(lang, "Website", "الموقع")}</dt><dd dir="ltr">{other.website}</dd></>)}
                {other?.phone && (<><dt>{tr(lang, "Phone", "الهاتف")}</dt><dd dir="ltr">{other.phone}</dd></>)}
              </dl>
              {!iAmSeller && other && <p style={{ marginBottom: 0 }}><Link href={h(`/suppliers/${other.id}`)}>{tr(lang, "View supplier profile", "عرض ملف المورد")}</Link></p>}
              {iAmSeller && lead && <p style={{ marginBottom: 0 }}><Link className="btn-sm" href={h(`/dashboard/leads/${lead.id}`)}>{tr(lang, "Open lead in CRM", "فتح العميل في إدارة العملاء")}</Link></p>}
            </div>
          </Box>
          {(c.product || c.rfq) && (
            <Box title={tr(lang, "About", "بخصوص")}>
              <div className="box-body">
                {c.product && <Link href={h(`/products/${c.product.id}`)}>{productTitle(c.product, lang)}</Link>}
                {c.rfq && (
                  <>
                    <Link href={h(iAmSeller ? `/buying-requests/${c.rfq.id}` : `/dashboard/requests/${c.rfq.id}`)}>{c.rfq.title}</Link>
                    <div className="muted">{Number(c.rfq.quantity).toLocaleString("en-US")} {c.rfq.unit}</div>
                  </>
                )}
              </div>
            </Box>
          )}
          <Box title={tr(lang, "Options", "خيارات")}>
            <div className="box-body" style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-start" }}>
              <form action={archiveConversationAction}>
                {hidden}
                {c.status === "open" ? (
                  <PendingButton className="btn-sm" name="status" value="archived">{tr(lang, "Archive", "أرشفة")}</PendingButton>
                ) : (
                  <PendingButton className="btn-sm" name="status" value="open">{tr(lang, "Move to inbox", "نقل إلى الوارد")}</PendingButton>
                )}
              </form>
              {c.status !== "blocked" && (
                <form action={archiveConversationAction}>
                  {hidden}
                  <PendingButton className="linkbtn danger" name="status" value="blocked">{tr(lang, "Block this company", "حظر هذه الشركة")}</PendingButton>
                </form>
              )}
              {other && <ReportButton lang={lang} targetType="company" targetId={other.id} />}
            </div>
          </Box>
        </div>
      </div>
    </>
  );
}
