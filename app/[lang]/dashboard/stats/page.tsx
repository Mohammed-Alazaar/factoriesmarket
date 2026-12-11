import Link from "next/link";
import Box from "@/components/Box";
import { productTitle } from "@/lib/dashdata";
import { href, tr, type Lang } from "@/lib/i18n";
import { db, requireSeller } from "@/lib/session";

export const metadata = { title: "Statistics" };

export default async function Stats({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  const acc = await requireSeller(lang, "/dashboard/stats");
  const me = acc.company.id;
  const since = new Date(Date.now() - 30 * 864e5);
  const sb = db();
  const [ev, convs, quotes, leads, prods] = await Promise.all([
    sb.from("events").select("event_name,occurred_at,properties").eq("company_id", me).gte("occurred_at", since.toISOString()).limit(20000),
    sb.from("conversations").select("id,created_at,first_reply_at").eq("seller_company_id", me).gte("created_at", since.toISOString()),
    sb.from("quotes").select("id,status").eq("seller_company_id", me).gte("created_at", since.toISOString()),
    sb.from("leads").select("stage").eq("seller_company_id", me),
    sb.from("products").select("id,title_en,title_ar").eq("company_id", me),
  ]);
  const events = (ev.data ?? []) as { event_name: string; occurred_at: string; properties: Record<string, string> }[];
  const days: string[] = [];
  for (let i = 29; i >= 0; i--) days.push(new Date(Date.now() - i * 864e5).toISOString().slice(0, 10));
  const perDay = (name: string) => days.map((dd) => events.filter((e) => e.event_name === name && e.occurred_at.slice(0, 10) === dd).length);
  const profile = perDay("company_profile_viewed");
  const product = perDay("product_viewed");
  const max = Math.max(1, ...profile.map((v, i) => v + product[i]));
  const conv = convs.data ?? [];
  const replied = conv.filter((c) => c.first_reply_at);
  const mins = replied.map((c) => (new Date(c.first_reply_at!).getTime() - new Date(c.created_at).getTime()) / 60000).sort((a, b) => a - b);
  const median = mins.length ? mins[Math.floor(mins.length / 2)] : null;
  const fmtMins = (m: number) => (m < 60 ? `${Math.round(m)} ${tr(lang, "min", "دقيقة")}` : m < 1440 ? `${Math.round(m / 60)} ${tr(lang, "h", "ساعة")}` : `${Math.round(m / 1440)} ${tr(lang, "days", "يوم")}`);
  const byProduct = new Map<string, number>();
  events.filter((e) => e.event_name === "product_viewed").forEach((e) => byProduct.set(e.properties?.product_id, (byProduct.get(e.properties?.product_id) ?? 0) + 1));
  const top = (prods.data ?? []).map((p) => ({ ...p, views: byProduct.get(p.id) ?? 0 })).sort((a, b) => b.views - a.views).slice(0, 10);
  const leadRows = leads.data ?? [];
  const won = leadRows.filter((l) => l.stage === "won").length;
  const lost = leadRows.filter((l) => l.stage === "lost").length;

  return (
    <>
      <Box as="h1" title={tr(lang, "Statistics, last 30 days", "الإحصائيات، آخر 30 يوماً")}>
        <div className="stats">
          <div className="stat"><b>{profile.reduce((a, b) => a + b, 0)}</b><span>{tr(lang, "Company profile views", "مشاهدات ملف الشركة")}</span></div>
          <div className="stat"><b>{product.reduce((a, b) => a + b, 0)}</b><span>{tr(lang, "Product views", "مشاهدات المنتجات")}</span></div>
          <div className="stat"><b>{conv.length}</b><span>{tr(lang, "New inquiries", "استفسارات جديدة")}</span></div>
          <div className="stat"><b>{conv.length ? Math.round((replied.length / conv.length) * 100) : 0}%</b><span>{tr(lang, "Reply rate", "نسبة الرد")}</span></div>
          <div className="stat"><b>{median === null ? "—" : fmtMins(median)}</b><span>{tr(lang, "Typical reply time", "متوسط وقت الرد")}</span></div>
          <div className="stat"><b>{(quotes.data ?? []).length}</b><span>{tr(lang, "Quotes sent", "عروض مرسلة")}</span></div>
          <div className="stat"><b>{won + lost ? Math.round((won / (won + lost)) * 100) : 0}%</b><span>{tr(lang, "Win rate (all time)", "نسبة النجاح (الكل)")}</span></div>
        </div>
        <div className="box-body">
          <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 140, borderBottom: "1px solid #DDD" }} role="img" aria-label={tr(lang, "Daily views", "المشاهدات اليومية")}>
            {days.map((dd, i) => (
              <div key={dd} title={`${dd}: ${profile[i]} / ${product[i]}`} style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "flex-end", height: "100%" }}>
                <div style={{ height: `${(product[i] / max) * 100}%`, background: "#7F9CBB" }} />
                <div style={{ height: `${(profile[i] / max) * 100}%`, background: "#123A63" }} />
              </div>
            ))}
          </div>
          <p className="muted" style={{ marginBottom: 0 }}>
            <span style={{ display: "inline-block", width: 10, height: 10, background: "#123A63" }} /> {tr(lang, "Profile views", "مشاهدات الملف")} &nbsp;
            <span style={{ display: "inline-block", width: 10, height: 10, background: "#7F9CBB" }} /> {tr(lang, "Product views", "مشاهدات المنتجات")} · {days[0]} → {days[29]}
          </p>
        </div>
      </Box>
      <Box title={tr(lang, "Most viewed products", "المنتجات الأكثر مشاهدة")}>
        {top.length ? (
          <table>
            <tbody>
              {top.map((p) => (
                <tr key={p.id}><td><Link href={href(lang, `/products/${p.id}`)}>{productTitle(p, lang)}</Link></td><td className="end">{p.views}</td></tr>
              ))}
            </tbody>
          </table>
        ) : <p className="empty">—</p>}
      </Box>
    </>
  );
}
