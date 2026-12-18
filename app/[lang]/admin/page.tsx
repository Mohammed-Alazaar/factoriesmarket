import Link from "next/link";
import Box from "@/components/Box";
import { fmtDate } from "@/lib/dashdata";
import { href, tr, type Lang } from "@/lib/i18n";
import { db } from "@/lib/session";

export const metadata = { title: "Admin" };

export default async function AdminHome({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  const sb = db();
  const since1 = new Date(Date.now() - 864e5).toISOString();
  const since7 = new Date(Date.now() - 7 * 864e5).toISOString();
  const since30 = new Date(Date.now() - 30 * 864e5).toISOString();
  // All 13 queries run at once.
  const [[users, sellers, buyers, products, rfqs, quotes, convs, msgs7, newCos, audit], [todayCos, todayProducts, todayRfqs]] = await Promise.all([Promise.all([
    sb.from("profiles").select("id", { count: "exact", head: true }),
    sb.from("companies").select("id", { count: "exact", head: true }).in("kind", ["seller", "both"]),
    sb.from("companies").select("id", { count: "exact", head: true }).in("kind", ["buyer", "both"]),
    sb.from("products").select("id", { count: "exact", head: true }).eq("status", "published"),
    sb.from("rfqs").select("id", { count: "exact", head: true }).eq("status", "open"),
    sb.from("quotes").select("id", { count: "exact", head: true }).gte("created_at", since30),
    sb.from("conversations").select("id", { count: "exact", head: true }).gte("created_at", since30),
    sb.from("messages").select("id", { count: "exact", head: true }).gte("created_at", since7),
    sb.from("companies").select("id,trade_name_en,legal_name,kind,country_code,status,created_at").order("created_at", { ascending: false }).limit(12),
    sb.from("admin_audit_log").select("action,target_type,created_at,details,admin:profiles(full_name)").order("created_at", { ascending: false }).limit(15),
  ]),
  // Everything that went live in the last 24 hours, to check by hand.
  Promise.all([
    sb.from("companies").select("id,trade_name_en,legal_name,kind,country_code").gte("created_at", since1).order("created_at", { ascending: false }).limit(50),
    sb.from("products").select("id,title_en,title_ar,status,company:companies!inner(trade_name_en,legal_name)").gte("created_at", since1).order("created_at", { ascending: false }).limit(50),
    sb.from("rfqs").select("id,title,status,quantity,unit").gte("created_at", since1).order("created_at", { ascending: false }).limit(50),
  ])]);
  const todayCount = (todayCos.data ?? []).length + (todayProducts.data ?? []).length + (todayRfqs.data ?? []).length;
  const h = (p: string) => href(lang, p);
  return (
    <>
      <Box as="h1" title={tr(lang, "Marketplace overview", "نظرة عامة على السوق")}>
        <div className="stats">
          <div className="stat"><b>{users.count ?? 0}</b><span>{tr(lang, "Users", "المستخدمون")}</span></div>
          <Link className="stat" href={h("/admin/companies?kind=seller")}><b>{sellers.count ?? 0}</b><span>{tr(lang, "Supplier companies", "شركات موردة")}</span></Link>
          <Link className="stat" href={h("/admin/companies?kind=buyer")}><b>{buyers.count ?? 0}</b><span>{tr(lang, "Buyer companies", "شركات مشترية")}</span></Link>
          <Link className="stat" href={h("/admin/products")}><b>{products.count ?? 0}</b><span>{tr(lang, "Published products", "منتجات منشورة")}</span></Link>
          <Link className="stat" href={h("/admin/rfqs")}><b>{rfqs.count ?? 0}</b><span>{tr(lang, "Open buying requests", "طلبات شراء مفتوحة")}</span></Link>
          <div className="stat"><b>{quotes.count ?? 0}</b><span>{tr(lang, "Quotes, 30 days", "عروض، 30 يوماً")}</span></div>
          <div className="stat"><b>{convs.count ?? 0}</b><span>{tr(lang, "New conversations, 30 days", "محادثات جديدة، 30 يوماً")}</span></div>
          <div className="stat"><b>{msgs7.count ?? 0}</b><span>{tr(lang, "Messages, 7 days", "رسائل، 7 أيام")}</span></div>
        </div>
      </Box>
      <Box title={`${tr(lang, "New in the last 24 hours", "جديد خلال آخر 24 ساعة")} (${todayCount})`}>
        {todayCount ? (
          <ul className="rfq">
            {(todayCos.data ?? []).map((x) => (
              <li key={`c${x.id}`}>{tr(lang, "Company", "شركة")}: <Link href={h(`/admin/companies?q=${encodeURIComponent(x.trade_name_en || x.legal_name)}`)}>{x.trade_name_en || x.legal_name}</Link> <span className="muted">{x.kind} · {x.country_code ?? "—"}</span></li>
            ))}
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(todayProducts.data ?? []).map((x: any) => (
              <li key={`p${x.id}`}>{tr(lang, "Product", "منتج")}: <Link href={h(`/products/${x.id}`)}>{x.title_en || x.title_ar}</Link> <span className="muted">{x.company?.trade_name_en || x.company?.legal_name} · {x.status}</span></li>
            ))}
            {(todayRfqs.data ?? []).map((x) => (
              <li key={`r${x.id}`}>{tr(lang, "Buying request", "طلب شراء")}: <Link href={h(`/buying-requests/${x.id}`)}>{x.title}</Link> <span className="muted">{Number(x.quantity).toLocaleString("en-US")} {x.unit} · {x.status}</span></li>
            ))}
          </ul>
        ) : (
          <p className="empty">{tr(lang, "Nothing new in the last 24 hours.", "لا جديد خلال آخر 24 ساعة.")}</p>
        )}
      </Box>
      <div className="row">
        <Box title={tr(lang, "Newest companies", "أحدث الشركات")} style={{ flex: "1 1 380px" }} more={<Link href={h("/admin/companies")}>{tr(lang, "All", "الكل")}</Link>}>
          <table>
            <tbody>
              {(newCos.data ?? []).map((x) => (
                <tr key={x.id}>
                  <td><Link href={h(`/admin/companies?q=${encodeURIComponent(x.trade_name_en || x.legal_name)}`)}>{x.trade_name_en || x.legal_name}</Link><div className="muted">{x.kind} · {x.country_code ?? "—"}</div></td>
                  <td><span className={`status s-${x.status}`}>{x.status}</span></td>
                  <td className="nowrap muted">{fmtDate(x.created_at, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Box>
        <Box title={tr(lang, "Admin activity", "نشاط الإدارة")} style={{ flex: "1 1 380px" }}>
          {(audit.data ?? []).length ? (
            <ul className="rfq">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {(audit.data ?? []).map((a: any, i) => (
                <li key={i}>{a.admin?.full_name ?? "—"}: {a.action} {a.target_type} <span className="muted">{JSON.stringify(a.details)}</span><div className="muted">{fmtDate(a.created_at, lang, true)}</div></li>
              ))}
            </ul>
          ) : <p className="empty">—</p>}
        </Box>
      </div>
    </>
  );
}
