import Link from "next/link";
import { redirect } from "next/navigation";
import { buyerGate } from "@/lib/score";
import { createCompanyAction, markNotificationsReadAction } from "@/app/dash-actions";
import ActionForm, { Submit } from "@/components/ActionForm";
import Box from "@/components/Box";
import CountrySelect from "@/components/CountrySelect";
import Status, { Verified } from "@/components/Status";
import { isBuyerKind, isSellerKind } from "@/lib/account";
import { fmtDate, unreadMessages } from "@/lib/dashdata";
import { formMessages, getDict, href, tr, type Lang } from "@/lib/i18n";
import { companyStatus, roleLabels, stages, verification } from "@/lib/labels";
import { db, requireAccount } from "@/lib/session";
import PendingButton from "@/components/PendingButton";

export const metadata = { title: "Dashboard" };

const notifText = (type: string, p: Record<string, string>, lang: Lang): [string, string | null] => {
  const from = p.from ?? "";
  switch (type) {
    case "new_inquiry": return [tr(lang, `New inquiry from ${from}`, `استفسار جديد من ${from}`), p.conversation_id ? `/dashboard/messages/${p.conversation_id}` : null];
    case "new_message": return [tr(lang, `New message from ${from}`, `رسالة جديدة من ${from}`), p.conversation_id ? `/dashboard/messages/${p.conversation_id}` : null];
    case "quote_received": return [tr(lang, `New quote from ${from} for "${p.title}"`, `عرض سعر جديد من ${from} لـ "${p.title}"`), p.rfq_id ? `/dashboard/requests/${p.rfq_id}` : null];
    case "quote_accepted": return [tr(lang, `${from} accepted your quote for "${p.title}"`, `قبل ${from} عرضك لـ "${p.title}"`), "/dashboard/leads"];
    case "quote_declined": return [tr(lang, `${from} declined your quote for "${p.title}"`, `رفض ${from} عرضك لـ "${p.title}"`), "/dashboard/leads"];
    case "new_rfq": return [tr(lang, `New buying request in your category: "${p.title}"`, `طلب شراء جديد في فئتك: "${p.title}"`), p.rfq_id ? `/buying-requests/${p.rfq_id}` : "/dashboard/rfqs"];
    case "deal_won": return [tr(lang, `${p.seller} marked a deal with you as won. You can leave a review.`, `سجّل ${p.seller} صفقة معك. يمكنك إضافة تقييم.`), "/dashboard/deals"];
    case "deal_ordered": return [tr(lang, `${from} marked your quote for "${p.title}" as ordered. Please confirm.`, `سجّل ${from} عرضك لـ "${p.title}" كطلب مؤكد. يرجى التأكيد.`), "/dashboard/deals"];
    case "verification_approved": return [tr(lang, "Your company is now verified.", "تم توثيق شركتك."), "/dashboard/company"];
    case "verification_rejected": return [tr(lang, "Your verification request was not approved.", "لم تتم الموافقة على طلب التوثيق."), "/dashboard/company"];
    case "company_updated": return [tr(lang, "Our team updated your company status.", "قام فريقنا بتحديث حالة شركتك."), "/dashboard/company"];
    default: return [type, null];
  }
};

export default async function Overview({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  const d = getDict(lang);
  const acc = await requireAccount(lang, "/dashboard");
  const c = acc.company;
  const sb = db();
  // The required profile comes first: new members are sent to it until the required items are filled in.
  if (c) {
    const gate = await buyerGate(c.id, c.kind, acc.userId);
    if (gate.missing.some((m) => !m.en.startsWith("Confirm"))) redirect(`${href(lang, "/dashboard/company")}?next=${encodeURIComponent(href(lang, "/dashboard"))}`);
  }

  if (!c) {
    return (
      <Box as="h1" title={tr(lang, "Set up your company", "أنشئ ملف شركتك")}>
        <div className="box-body">
          <p style={{ marginTop: 0 }}>{tr(lang, "Every account on Tawreedy belongs to a company. Add yours to start buying or selling.", "كل حساب في توريدي يتبع لشركة. أضف شركتك لتبدأ الشراء أو البيع.")}</p>
          <ActionForm action={createCompanyAction} messages={formMessages(d)} lang={lang}>
            <label>{d.companyName}<input name="name" required /></label>
            <label>{tr(lang, "I want to", "أريد أن")}
              <select name="kind" defaultValue="buyer">
                <option value="buyer">{tr(lang, "Buy products", "أشتري منتجات")}</option>
                <option value="seller">{tr(lang, "Sell my products", "أبيع منتجاتي")}</option>
                <option value="both">{tr(lang, "Buy and sell", "أشتري وأبيع")}</option>
              </select>
            </label>
            <label>{d.country}<CountrySelect lang={lang} d={d} /></label>
            <div><Submit label={d.submit} busy={d.working} /></div>
          </ActionForm>
        </div>
      </Box>
    );
  }

  const seller = isSellerKind(c.kind);
  const buyer = isBuyerKind(c.kind);
  const since30 = new Date(Date.now() - 30 * 864e5).toISOString();
  const today = new Date().toISOString().slice(0, 10);

  const [unread, companyRow, notifs, leads, followUps, products, views, myRfqs, quotesIn, saved] = await Promise.all([
    unreadMessages(c.id),
    sb.from("companies").select("completeness_score,status,verification_level,logo_url,description_en,description_ar").eq("id", c.id).single(),
    sb.from("notifications").select("id,type,payload,read_at,created_at").eq("user_id", acc.userId).order("created_at", { ascending: false }).limit(12),
    seller ? sb.from("leads").select("stage").eq("seller_company_id", c.id) : Promise.resolve({ data: [] }),
    seller
      ? sb.from("leads").select("id,title,stage,next_follow_up_at").eq("seller_company_id", c.id).lte("next_follow_up_at", `${today}T23:59:59`).not("stage", "in", "(won,lost)").order("next_follow_up_at").limit(8)
      : Promise.resolve({ data: [] }),
    seller ? sb.from("products").select("status").eq("company_id", c.id) : Promise.resolve({ data: [] }),
    seller ? sb.from("events").select("event_name").eq("company_id", c.id).gte("occurred_at", since30).in("event_name", ["company_profile_viewed", "product_viewed"]) : Promise.resolve({ data: [] }),
    buyer ? sb.from("rfqs").select("id,status").eq("buyer_company_id", c.id) : Promise.resolve({ data: [] }),
    buyer ? sb.from("quotes").select("id,status,rfqs!inner(buyer_company_id)").eq("rfqs.buyer_company_id", c.id).eq("status", "submitted") : Promise.resolve({ data: [] }),
    sb.from("saved_items").select("item_id", { count: "exact", head: true }).eq("user_id", acc.userId),
  ]);

  const leadRows = (leads.data ?? []) as { stage: string }[];
  const openLeads = leadRows.filter((l) => !["won", "lost"].includes(l.stage)).length;
  const newLeads = leadRows.filter((l) => l.stage === "new").length;
  const prodRows = (products.data ?? []) as { status: string }[];
  const viewRows = (views.data ?? []) as { event_name: string }[];
  const rfqRows = (myRfqs.data ?? []) as { status: string }[];
  const co = companyRow.data;
  const h = (p: string) => href(lang, p);
  const unreadNotifs = (notifs.data ?? []).filter((n) => !n.read_at).length;

  // Getting started for suppliers: shown until every step is done.
  let steps: { done: boolean; text: string; link: string }[] = [];
  if (seller) {
    const [{ data: cap }, { data: vreq }] = await Promise.all([
      sb.from("seller_capabilities").select("company_id").eq("company_id", c.id).maybeSingle(),
      sb.from("verification_requests").select("id").eq("company_id", c.id).limit(1).maybeSingle(),
    ]);
    steps = [
      { done: prodRows.length > 0, text: tr(lang, "Add your first product", "أضف منتجك الأول"), link: "/dashboard/products/new" },
      { done: Boolean(co?.logo_url && (co?.description_en || co?.description_ar)), text: tr(lang, "Add your logo and a short company description", "أضف شعارك ووصفاً قصيراً لشركتك"), link: "/dashboard/company" },
      { done: Boolean(cap), text: tr(lang, "Add factory details and your main product categories", "أضف تفاصيل المصنع وفئات منتجاتك الرئيسية"), link: "/dashboard/company" },
      { done: Boolean(vreq) || ["documents", "video_call", "onsite_audit"].includes(co?.verification_level ?? ""), text: tr(lang, "Request verification to get the verified badge", "اطلب التوثيق لتحصل على شارة التوثيق"), link: "/dashboard/company#verify" },
    ];
  }
  const stepsLeft = steps.filter((s) => !s.done).length;

  return (
    <>
      <Box as="h1" title={`${d.hello}, ${acc.fullName || acc.email}`} more={<Link href={h("/dashboard/company")}>{tr(lang, "Edit company profile", "تعديل ملف الشركة")}</Link>}>
        <div className="box-body" style={{ display: "flex", flexWrap: "wrap", gap: "8px 18px", alignItems: "center" }}>
          <strong>{c.name}</strong>
          <Status map={companyStatus} value={co?.status} lang={lang} />
          <Verified level={co?.verification_level} lang={lang} />
          {!["documents", "video_call", "onsite_audit"].includes(co?.verification_level ?? "") && (
            <span className="muted">{tr(lang, "Verification:", "التوثيق:")} {verification[co?.verification_level ?? "none"]?.[lang === "ar" ? 1 : 0]} · <Link href={h("/dashboard/company#verify")}>{tr(lang, "Get verified", "اطلب التوثيق")}</Link></span>
          )}
          {roleLabels(acc.isAdmin, c.kind, lang).map((r) => <span key={r} className="role">{r}</span>)}
          <Link href={h("/dashboard/company")} className="complete" title={tr(lang, "Edit company profile", "تعديل ملف الشركة")}>
            <span className="muted">{tr(lang, "Profile complete:", "اكتمال الملف:")}</span>
            <span className="meter" aria-hidden="true"><i style={{ width: `${Math.min(100, co?.completeness_score ?? 0)}%` }} /></span>
            <b>{co?.completeness_score ?? 0}%</b>
            <span className="btn btn-sm btn-navy">{(co?.completeness_score ?? 0) >= 100 ? tr(lang, "Edit profile", "تعديل الملف") : tr(lang, "Complete your profile", "أكمل ملفك")}</span>
          </Link>
        </div>
        <div className="stats">
          <Link className="stat" href={h("/dashboard/messages")}><b>{unread}</b><span>{tr(lang, "Unread messages", "رسائل غير مقروءة")}</span></Link>
          {seller && (
            <>
              <Link className="stat" href={h("/dashboard/leads")}><b>{newLeads}</b><span>{tr(lang, "New leads", "عملاء جدد")}</span></Link>
              <Link className="stat" href={h("/dashboard/leads")}><b>{openLeads}</b><span>{tr(lang, "Open leads", "عملاء قيد المتابعة")}</span></Link>
              <Link className="stat" href={h("/dashboard/products")}><b>{prodRows.filter((p) => p.status === "published").length}</b><span>{tr(lang, "Published products", "منتجات منشورة")}</span></Link>
              <Link className="stat" href={h("/dashboard/stats")}><b>{viewRows.length}</b><span>{tr(lang, "Views, last 30 days", "مشاهدات آخر 30 يوماً")}</span></Link>
            </>
          )}
          {buyer && (
            <>
              <Link className="stat" href={h("/dashboard/requests")}><b>{rfqRows.filter((r) => r.status === "open").length}</b><span>{tr(lang, "Open buying requests", "طلبات شراء مفتوحة")}</span></Link>
              <Link className="stat" href={h("/dashboard/requests")}><b>{(quotesIn.data ?? []).length}</b><span>{tr(lang, "New quotes", "عروض أسعار جديدة")}</span></Link>
              <Link className="stat" href={h("/dashboard/saved")}><b>{saved.count ?? 0}</b><span>{tr(lang, "Saved items", "المحفوظات")}</span></Link>
            </>
          )}
        </div>
      </Box>

      {seller && stepsLeft > 0 && (
        <Box title={`${tr(lang, "Get started", "ابدأ من هنا")} (${steps.length - stepsLeft}/${steps.length})`}>
          <ul className="rfq">
            {steps.map((s) => (
              <li key={s.text}>
                {s.done ? <span style={{ color: "#2E7D32" }}>✓ {s.text}</span> : <Link href={h(s.link)} style={{ fontWeight: "bold" }}>○ {s.text}</Link>}
              </li>
            ))}
          </ul>
        </Box>
      )}
      <div className="row">
        <Box
          title={tr(lang, "Notifications", "الإشعارات")}
          style={{ flex: "1 1 360px" }}
          more={unreadNotifs ? (
            <form action={markNotificationsReadAction}>
              <input type="hidden" name="lang" value={lang} />
              <PendingButton className="linkbtn">{tr(lang, "Mark all as read", "تعليم الكل كمقروء")}</PendingButton>
            </form>
          ) : undefined}
        >
          {(notifs.data ?? []).length ? (
            <ul className="rfq">
              {(notifs.data ?? []).map((n) => {
                const [text, link] = notifText(n.type, (n.payload ?? {}) as Record<string, string>, lang);
                return (
                  <li key={n.id} style={{ fontWeight: n.read_at ? "normal" : "bold" }}>
                    {link ? <Link href={h(link)}>{text}</Link> : text}
                    <div className="muted" style={{ fontWeight: "normal" }}>{fmtDate(n.created_at, lang, true)}</div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="empty">{tr(lang, "No notifications yet.", "لا توجد إشعارات بعد.")}</p>
          )}
        </Box>

        {seller ? (
          <Box title={tr(lang, "Follow up today", "متابعات اليوم")} style={{ flex: "1 1 360px" }} more={<Link href={h("/dashboard/leads")}>{d.more}</Link>}>
            {(followUps.data ?? []).length ? (
              <ul className="rfq">
                {((followUps.data ?? []) as { id: string; title: string | null; stage: string; next_follow_up_at: string }[]).map((l) => (
                  <li key={l.id}>
                    <Link href={h(`/dashboard/leads/${l.id}`)}>{l.title || tr(lang, "Lead", "عميل")}</Link> <Status map={stages} value={l.stage} lang={lang} />
                    <div className="muted">{fmtDate(l.next_follow_up_at, lang)}</div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty">{tr(lang, "Nothing due. Set follow-up dates on your leads to see them here.", "لا توجد متابعات مستحقة. حدّد مواعيد متابعة لعملائك لتظهر هنا.")}</p>
            )}
          </Box>
        ) : (
          <Box title={tr(lang, "Next steps", "الخطوات التالية")} style={{ flex: "1 1 360px" }}>
            <ul className="rfq">
              <li><Link href={h("/post-request")}>{d.postBuyingRequest}</Link></li>
              <li><Link href={h("/products")}>{d.searchProducts}</Link></li>
              <li><Link href={h("/dashboard/company")}>{tr(lang, "Complete your buyer profile so suppliers can quote faster", "أكمل ملفك كمشترٍ ليرسل لك الموردون عروضاً أسرع")}</Link></li>
            </ul>
          </Box>
        )}
      </div>
      {!seller && (
        <Box title={tr(lang, "Do you also sell?", "هل تبيع أيضاً؟")}>
          <p className="box-body" style={{ margin: 0 }}>
            {tr(lang, "You can turn on supplier tools for your company from the company profile page.", "يمكنك تفعيل أدوات المورد لشركتك من صفحة ملف الشركة.")} <Link href={h("/dashboard/company")}>{tr(lang, "Company profile", "ملف الشركة")}</Link>
          </p>
        </Box>
      )}
    </>
  );
}
