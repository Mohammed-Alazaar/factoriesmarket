import Link from "next/link";
import { pageMeta } from "@/lib/site";
import Box from "@/components/Box";
import { SampleTag } from "@/components/ProductCard";
import { listRfqs, t } from "@/lib/db";
import { getAccount } from "@/lib/account";
import { track } from "@/lib/analytics/server";
import { getDict, href, tr, type Lang } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  return pageMeta(lang, "/buying-requests", getDict(lang).buyingRequests, tr(lang, "Live buying requests from business buyers in the Middle East and worldwide. Suppliers from any country can send quotes for free.", "طلبات شراء حالية من الشركات في الشرق الأوسط وحول العالم. يمكن للموردين من أي دولة إرسال عروض الأسعار مجاناً."));
}

export default async function RequestsPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const lang = (await params).lang as Lang;
  const { q = "" } = await searchParams;
  const d = getDict(lang);
  const list = await listRfqs({ q });
  if (q.trim()) {
    const acc = await getAccount();
    await track("search_performed", { search_type: "buying_requests", query_raw: q.trim(), result_count: list.length, is_zero_result: list.length === 0, locale: lang }, acc?.userId);
  }

  return (
    <>
      <div className="crumbs">
        <Link href={href(lang, "/")}>{d.home}</Link> › {d.buyingRequests}
      </div>
      <div className="row">
        <Box as="h1" title={d.buyingRequests} more={<span className="muted">{list.length} {d.results}</span>} style={{ flex: "999 1 600px", minWidth: 0 }}>
          <p className="muted" style={{ margin: 0, padding: "10px 12px", borderBottom: "1px solid #EEE" }}>{d.requestsIntro}</p>
          <div className="tablewrap">
            <table className="stack">
              <thead>
                <tr>
                  <th scope="col">{d.productName}</th>
                  <th scope="col">{d.quantity}</th>
                  <th scope="col">{d.country}</th>
                  <th scope="col">{d.posted}</th>
                  <th scope="col"><span className="sr">{d.quoteNow}</span></th>
                </tr>
              </thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.id}>
                    <td>{r.sample ? t(r.what, lang) : <Link href={href(lang, `/buying-requests/${r.id}`)} style={{ fontWeight: "bold" }}>{t(r.what, lang)}</Link>}<SampleTag show={r.sample} d={d} /></td>
                    <td className="nowrap">{t(r.qty, lang)}</td>
                    <td className="nowrap">{t(r.country, lang)}</td>
                    <td className="nowrap muted">{t(r.date, lang)}</td>
                    <td className="end"><Link href={r.sample ? href(lang, "/join") : href(lang, `/buying-requests/${r.id}#quote`)} className="btn-sm">{d.quoteNow}</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Box>
        <Box title={d.postRequestTitle} style={{ flex: "1 1 280px" }}>
          <div className="box-body form">
            <p style={{ margin: 0 }}>{d.requestFormIntro}</p>
            <Link href={href(lang, "/post-request")} className="btn btn-orange">{d.postBuyingRequest}</Link>
          </div>
        </Box>
      </div>
    </>
  );
}
