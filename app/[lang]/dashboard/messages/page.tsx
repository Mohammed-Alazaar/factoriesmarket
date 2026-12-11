import Link from "next/link";
import Box from "@/components/Box";
import { companyName, fmtDate, productTitle } from "@/lib/dashdata";
import { href, tr, type Lang } from "@/lib/i18n";
import { db, requireCompany } from "@/lib/session";

export const metadata = { title: "Messages" };

export default async function Inbox({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ box?: string }> }) {
  const lang = (await params).lang as Lang;
  const box = (await searchParams).box === "archived" ? "archived" : "open";
  const acc = await requireCompany(lang, "/dashboard/messages");
  const me = acc.company.id;
  const { data } = await db()
    .from("conversations")
    .select(
      "id,status,last_message_at,created_at,buyer_unread,seller_unread,buyer_company_id,seller_company_id,buyer:companies!conversations_buyer_company_id_fkey(trade_name_en,trade_name_ar,legal_name),seller:companies!conversations_seller_company_id_fkey(trade_name_en,trade_name_ar,legal_name),product:products(title_en,title_ar),rfq:rfqs(title)",
    )
    .or(`buyer_company_id.eq.${me},seller_company_id.eq.${me}`)
    .in("status", box === "open" ? ["open"] : ["archived", "blocked"])
    .order("last_message_at", { ascending: false, nullsFirst: false });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const convs = (data ?? []) as any[];
  const h = (p: string) => href(lang, p);
  return (
    <Box
      as="h1"
      title={tr(lang, "Messages", "الرسائل")}
      more={
        <span className="tabs" style={{ border: 0 }}>
          <Link href={h("/dashboard/messages")} className={box === "open" ? "on" : undefined}>{tr(lang, "Inbox", "الوارد")}</Link>
          <Link href={h("/dashboard/messages?box=archived")} className={box === "archived" ? "on" : undefined}>{tr(lang, "Archived", "المؤرشفة")}</Link>
        </span>
      }
    >
      {convs.length ? (
        <div className="convlist">
          {convs.map((c) => {
            const iAmSeller = c.seller_company_id === me;
            const other = iAmSeller ? c.buyer : c.seller;
            const unread = iAmSeller ? c.seller_unread : c.buyer_unread;
            const about = c.rfq?.title ?? productTitle(c.product, lang);
            return (
              <Link key={c.id} href={h(`/dashboard/messages/${c.id}`)} className={unread ? "unread" : undefined}>
                <span style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                  <span>
                    {companyName(other, lang)} {unread ? <span className="badge">{unread}</span> : null}
                  </span>
                  <span className="muted" style={{ fontWeight: "normal" }}>{fmtDate(c.last_message_at ?? c.created_at, lang, true)}</span>
                </span>
                <span className="muted" style={{ fontWeight: "normal" }}>
                  {iAmSeller ? tr(lang, "Buyer", "مشترٍ") : tr(lang, "Supplier", "مورد")}
                  {about ? ` · ${c.rfq ? tr(lang, "Buying request", "طلب شراء") : tr(lang, "Product", "منتج")}: ${about}` : ""}
                </span>
              </Link>
            );
          })}
        </div>
      ) : (
        <p className="empty">
          {box === "open"
            ? tr(lang, "No conversations yet. Conversations start when a buyer sends an inquiry, or when a supplier quotes on a buying request.", "لا توجد محادثات بعد. تبدأ المحادثة عندما يرسل مشترٍ استفساراً أو عندما يرسل مورد عرض سعر على طلب شراء.")
            : tr(lang, "No archived conversations.", "لا توجد محادثات مؤرشفة.")}
        </p>
      )}
    </Box>
  );
}
