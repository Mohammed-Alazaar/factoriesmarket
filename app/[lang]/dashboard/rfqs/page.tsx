import Link from "next/link";
import Box from "@/components/Box";
import Status from "@/components/Status";
import { fmtDate, money } from "@/lib/dashdata";
import { href, tr, type Lang } from "@/lib/i18n";
import { quoteStatus } from "@/lib/labels";
import { db, requireSeller } from "@/lib/session";

export const metadata = { title: "Buying requests for you" };

export default async function SellerRfqs({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ all?: string }> }) {
  const lang = (await params).lang as Lang;
  const showAll = (await searchParams).all === "1";
  const acc = await requireSeller(lang, "/dashboard/rfqs");
  const sb = db();
  const { data: cats } = await sb.from("products").select("category_id").eq("company_id", acc.company.id);
  const own = [...new Set((cats ?? []).map((c) => c.category_id as string))];
  // Include the parent sector and sub-categories of what the supplier sells.
  const { data: rel } = own.length
    ? await sb.from("categories").select("id,parent_id").or(`id.in.(${own.join(",")}),parent_id.in.(${own.join(",")})`)
    : { data: [] as { id: string; parent_id: string | null }[] };
  const myCats = [...new Set([...own, ...(rel ?? []).flatMap((r) => [r.id, r.parent_id].filter((x): x is string => Boolean(x)))])];
  let q = sb
    .from("rfqs")
    .select("id,title,quantity,unit,deadline,created_at,destination_country,category:categories(name_en,name_ar),quotes(count)")
    .eq("status", "open")
    .neq("buyer_company_id", acc.company.id)
    .order("created_at", { ascending: false })
    .limit(100);
  if (!showAll && myCats.length) q = q.in("category_id", myCats);
  const [{ data: rfqs }, { data: mine }] = await Promise.all([
    q,
    sb.from("quotes").select("id,status,unit_price,currency,created_at,rfq:rfqs(id,title,quantity,unit,status)").eq("seller_company_id", acc.company.id).order("created_at", { ascending: false }),
  ]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const quoted = new Map((mine ?? []).map((m: any) => [m.rfq?.id, m]));
  const h = (p: string) => href(lang, p);
  return (
    <>
      <Box
        as="h1"
        title={tr(lang, "Buying requests for you", "طلبات شراء تناسبك")}
        more={
          <span className="tabs" style={{ border: 0 }}>
            <Link href={h("/dashboard/rfqs")} className={!showAll ? "on" : undefined}>{tr(lang, "Matching my products", "تطابق منتجاتي")}</Link>
            <Link href={h("/dashboard/rfqs?all=1")} className={showAll ? "on" : undefined}>{tr(lang, "All open requests", "كل الطلبات المفتوحة")}</Link>
          </span>
        }
      >
        {!showAll && !myCats.length && <p className="empty">{tr(lang, "Add products to see requests in your categories. Showing all open requests for now.", "أضف منتجات لترى الطلبات في فئاتك. نعرض الآن كل الطلبات المفتوحة.")}</p>}
        {(rfqs ?? []).length ? (
          <div className="tablewrap">
            <table>
              <thead><tr><th>{tr(lang, "Request", "الطلب")}</th><th>{tr(lang, "Quantity", "الكمية")}</th><th>{tr(lang, "Destination", "الوجهة")}</th><th>{tr(lang, "Quotes", "العروض")}</th><th>{tr(lang, "Posted", "تاريخ النشر")}</th><th></th></tr></thead>
              <tbody>
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {(rfqs ?? []).map((r: any) => {
                  const my = quoted.get(r.id);
                  return (
                    <tr key={r.id}>
                      <td>
                        <Link href={h(`/buying-requests/${r.id}`)} style={{ fontWeight: "bold" }}>{r.title}</Link>
                        <div className="muted">{lang === "ar" ? r.category?.name_ar : r.category?.name_en}{r.deadline ? ` · ${tr(lang, "Deadline", "آخر موعد")}: ${fmtDate(r.deadline, lang)}` : ""}</div>
                      </td>
                      <td className="nowrap">{Number(r.quantity).toLocaleString("en-US")} {r.unit}</td>
                      <td>{r.destination_country ?? "—"}</td>
                      <td>{r.quotes?.[0]?.count ?? 0}</td>
                      <td className="nowrap muted">{fmtDate(r.created_at, lang)}</td>
                      <td className="end">{my ? <Status map={quoteStatus} value={my.status} lang={lang} /> : <Link className="btn-sm" href={h(`/buying-requests/${r.id}#quote`)}>{tr(lang, "Send quote", "أرسل عرضاً")}</Link>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">{tr(lang, "No open requests right now. We notify you when a buyer posts in your categories.", "لا توجد طلبات مفتوحة الآن. سنرسل لك إشعاراً عندما ينشر مشترٍ طلباً في فئاتك.")}</p>
        )}
      </Box>
      <Box title={tr(lang, "My quotes", "عروضي")}>
        {(mine ?? []).length ? (
          <div className="tablewrap">
            <table>
              <thead><tr><th>{tr(lang, "Request", "الطلب")}</th><th>{tr(lang, "Unit price", "سعر الوحدة")}</th><th>{tr(lang, "Status", "الحالة")}</th><th>{tr(lang, "Sent", "تاريخ الإرسال")}</th></tr></thead>
              <tbody>
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {(mine ?? []).map((m: any) => (
                  <tr key={m.id}>
                    <td><Link href={h(`/buying-requests/${m.rfq?.id}`)}>{m.rfq?.title}</Link></td>
                    <td className="nowrap">{money(m.unit_price, m.currency)}</td>
                    <td><Status map={quoteStatus} value={m.status} lang={lang} /></td>
                    <td className="nowrap muted">{fmtDate(m.created_at, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">{tr(lang, "You haven't sent any quotes yet.", "لم ترسل أي عروض بعد.")}</p>
        )}
      </Box>
    </>
  );
}
