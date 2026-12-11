import Link from "next/link";
import Box from "@/components/Box";
import { SampleTag } from "@/components/ProductCard";
import { listSuppliers, t } from "@/lib/db";
import { getAccount } from "@/lib/account";
import { track } from "@/lib/analytics/server";
import { getDict, href, type Lang } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  return { title: getDict((await params).lang as Lang).manufacturerDirectory };
}

export default async function SuppliersPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const lang = (await params).lang as Lang;
  const { q = "" } = await searchParams;
  const d = getDict(lang);
  const needle = q.trim();
  const list = await listSuppliers({ q });
  if (q.trim()) {
    const acc = await getAccount();
    await track("search_performed", { search_type: "suppliers", query_raw: q.trim(), result_count: list.length, is_zero_result: list.length === 0, locale: lang }, acc?.userId);
  }

  return (
    <>
      <div className="crumbs">
        <Link href={href(lang, "/")}>{d.home}</Link> › {d.manufacturers}
      </div>
      <Box as="h1" title={d.manufacturerDirectory} more={<span className="muted">{list.length} {d.results}</span>}>
        {needle && (
          <p className="muted" style={{ margin: 0, padding: "10px 12px", borderBottom: "1px solid #EEE" }}>
            {d.showingFor} “{q}”
          </p>
        )}
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th scope="col">{d.company}</th>
                <th scope="col">{d.mainProducts}</th>
                <th scope="col">{d.location}</th>
                <th scope="col"><span className="sr">{d.contactNow}</span></th>
              </tr>
            </thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.id}>
                  <td>
                    <Link href={href(lang, `/suppliers/${s.id}`)} style={{ fontWeight: "bold" }}>{t(s.name, lang)}</Link>
                    <SampleTag show={s.sample} d={d} />
                    <div className="muted" style={{ marginTop: 2 }}>{t(s.type, lang)}</div>
                  </td>
                  <td>{t(s.products, lang)}</td>
                  <td className="nowrap">{[t(s.city, lang), t(s.country, lang)].filter(Boolean).join(", ")}</td>
                  <td className="end"><Link href={href(lang, `/suppliers/${s.id}`)} className="btn-sm">{d.contactNow}</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Box>
    </>
  );
}
