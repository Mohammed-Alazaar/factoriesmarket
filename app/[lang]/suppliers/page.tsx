import Link from "next/link";
import { smallImage } from "@/lib/images";
import { pageMeta } from "@/lib/site";
import Box from "@/components/Box";
import CategoryList from "@/components/CategoryList";
import Filters from "@/components/Filters";
import Pager from "@/components/Pager";
import { listSuppliers, PAGE_SIZE, pageOf, t } from "@/lib/db";
import { getAccount } from "@/lib/account";
import { track } from "@/lib/analytics/server";
import { logSearch } from "@/lib/events";
import { getDict, href, tr, type Lang } from "@/lib/i18n";
import { employees, label } from "@/lib/labels";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  return pageMeta(lang, "/suppliers", getDict(lang).manufacturerDirectory, tr(lang, "Directory of manufacturers, exporters and suppliers from around the world that supply the Middle East. Filter by country, sector and verification.", "دليل المصانع والمصدّرين والموردين من حول العالم الذين يوردون إلى الشرق الأوسط. ابحث حسب الدولة والقطاع والتوثيق."));
}

type SP = { q?: string; category?: string; country?: string; type?: string; verified?: string; page?: string };

export default async function SuppliersPage({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<SP> }) {
  const lang = (await params).lang as Lang;
  const sp = await searchParams;
  const { q = "" } = sp;
  const d = getDict(lang);
  const needle = q.trim();
  const page = pageOf(sp.page);
  const rows = await listSuppliers({ q, category: sp.category || undefined, country: sp.country || undefined, businessType: sp.type || undefined, verified: sp.verified === "1", offset: (page - 1) * PAGE_SIZE, limit: PAGE_SIZE + 1 });
  const hasNext = rows.length > PAGE_SIZE;
  const list = rows.slice(0, PAGE_SIZE);
  if (needle) {
    const acc = await getAccount();
    await track("search_performed", { search_type: "suppliers", query_raw: needle, result_count: list.length, is_zero_result: list.length === 0, locale: lang }, acc?.userId);
    logSearch({ query: needle, lang, scope: "suppliers", results: list.length, userId: acc?.userId, companyId: acc?.company?.id });
  }

  return (
    <>
      <div className="crumbs">
        <Link href={href(lang, "/")}>{d.home}</Link> › {d.manufacturers}
      </div>
      <div className="row">
        <Box title={d.allCategories} style={{ flex: "0 1 228px" }} className="sidecats">
          <CategoryList lang={lang} active={sp.category} base="/suppliers" />
        </Box>
        <Box as="h1" title={d.manufacturerDirectory} more={<span className="muted">{hasNext || page > 1 ? tr(lang, `Page ${page}`, `صفحة ${page}`) : `${list.length} ${d.results}`}</span>} style={{ flex: "999 1 600px", minWidth: 0 }}>
          <Filters lang={lang} action={href(lang, "/suppliers")} values={sp} />
          {needle && (
            <p className="muted" style={{ margin: 0, padding: "10px 12px", borderBottom: "1px solid #EEE" }}>
              {d.showingFor} “{q}”
            </p>
          )}
          {list.length ? (
            <div className="tablewrap">
              <table className="stack">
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
                        <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                          {s.logo && <img src={smallImage(s.logo)} alt="" className="logo-sm" loading="lazy" />}
                          <div>
                            <Link href={href(lang, `/suppliers/${s.id}`)} style={{ fontWeight: "bold" }}>{t(s.name, lang)}</Link>
                            
                            {s.verified && <span className="verified">✓ {tr(lang, "Verified", "موثق")}</span>}
                            <div className="muted" style={{ marginTop: 2 }}>
                              {[t(s.type, lang), s.year ? `${tr(lang, "Since", "منذ")} ${s.year}` : "", s.employees ? `${label(employees, s.employees, lang)} ${tr(lang, "staff", "موظف")}` : ""].filter(Boolean).join(" · ")}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>{t(s.products, lang)}</td>
                      <td className="nowrap">{[t(s.city, lang), t(s.country, lang)].filter(Boolean).join(", ")}</td>
                      <td className="end"><Link href={href(lang, `/suppliers/${s.id}#contact`)} className="btn-sm">{d.contactNow}</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="empty">{tr(lang, "No suppliers match these filters.", "لا يوجد موردون يطابقون هذه الخيارات.")}</p>
          )}
          <Pager lang={lang} base={href(lang, "/suppliers")} params={sp} page={page} hasNext={hasNext} />
        </Box>
      </div>
    </>
  );
}
