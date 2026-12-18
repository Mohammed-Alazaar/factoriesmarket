import Link from "next/link";
import { ArticleCards, Crumbs } from "@/components/ArticleView";
import Box from "@/components/Box";
import { clusterName, listArticles, productName } from "@/lib/articles/data";
import { groupBySector } from "@/lib/articles/group";
import { breadcrumbLd } from "@/lib/articles/seo";
import { t } from "@/lib/db";
import { getDict, href, tr, type Lang } from "@/lib/i18n";
import { jsonLd, localPath, pageMeta, siteUrl } from "@/lib/site";
import PendingButton from "@/components/PendingButton";

type P = { params: Promise<{ lang: string }>; searchParams: Promise<{ q?: string }> };

export async function generateMetadata({ params, searchParams }: P) {
  const lang = (await params).lang as Lang;
  const { q } = await searchParams;
  return {
    ...pageMeta(
      lang,
      "/articles",
      tr(lang, "B2B Product Guides & Supplier Articles", "مقالات وأدلة المنتجات للمشترين والموردين"),
      tr(
        lang,
        "Research-based guides on industrial and commercial products: manufacturers, models, technical specifications and how to choose, organised by product category.",
        "أدلة مبنية على البحث للمنتجات الصناعية والتجارية: المصانع والموديلات والمواصفات الفنية وكيفية الاختيار، مرتبة حسب فئة المنتج.",
      ),
    ),
    robots: q ? { index: false, follow: true } : undefined,
  };
}

export default async function ArticlesPage({ params, searchParams }: P) {
  const lang = (await params).lang as Lang;
  const { q = "" } = await searchParams;
  const d = getDict(lang);
  const all = await listArticles(lang);
  const results = q.trim() ? await listArticles(lang, { q }) : null;
  const groups = await groupBySector(all);
  const title = tr(lang, "Articles", "المقالات");
  const crumbs = [{ name: d.home, path: "/" }, { name: title }];
  const ld = [
    breadcrumbLd(lang, crumbs),
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: title,
      url: `${siteUrl}${localPath(lang, "/articles")}`,
      inLanguage: lang,
      hasPart: all.slice(0, 30).map((a) => ({ "@type": "BlogPosting", headline: a.title, url: `${siteUrl}${localPath(lang, `/articles/${a.slug}`)}` })),
    },
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />
      <Crumbs lang={lang} items={[{ label: d.home, href: href(lang, "/") }, { label: title }]} />
      <div className="row">
        <aside className="side" style={{ flex: "0 1 240px" }}>
          <Box title={tr(lang, "Articles by category", "المقالات حسب الفئة")}>
            {groups.length ? (
              <ul className="catlist">
                {groups.filter((g) => g.sector).map((g) => (
                  <li key={g.sector!.slug}>
                    <Link href={href(lang, `/articles/category/${g.sector!.slug}`)}>{t(g.sector!.name, lang)} <span className="muted">({g.count})</span></Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty">—</p>
            )}
          </Box>
        </aside>
        <div style={{ flex: "1 1 600px", display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
          <Box as="h1" title={tr(lang, "Articles: product guides for B2B buyers", "المقالات: أدلة المنتجات لمشتري الشركات")}>
            <div className="box-body">
              <p style={{ marginTop: 0 }}>
                {tr(
                  lang,
                  "Guides on the products traded on Tawreedy: who makes them, which models exist, how their specifications compare and what to check before you buy. Every technical fact links to its manufacturer source.",
                  "أدلة عن المنتجات المتداولة على توريدي: من يصنعها، وما الموديلات المتوفرة، وكيف تقارن مواصفاتها، وما الذي يجب فحصه قبل الشراء. كل معلومة فنية مرتبطة بمصدرها من المصنع.",
                )}
              </p>
              <form method="get" className="inline-form" role="search">
                <input name="q" defaultValue={q} placeholder={tr(lang, "Search articles", "ابحث في المقالات")} aria-label={tr(lang, "Search articles", "ابحث في المقالات")} style={{ flex: "1 1 240px" }} />
                <PendingButton className="btn-sm">{d.search}</PendingButton>
              </form>
            </div>
          </Box>
          {results ? (
            <Box title={`${tr(lang, "Results for", "نتائج البحث عن")} “${q}” (${results.length})`}>
              <div className="box-body"><ArticleCards items={results} lang={lang} /></div>
            </Box>
          ) : (
            <>
              {all.length > 0 && (
                <Box title={tr(lang, "Latest articles", "أحدث المقالات")}>
                  <div className="box-body"><ArticleCards items={all.slice(0, 6)} lang={lang} /></div>
                </Box>
              )}
              {groups.map((g) => (
                <Box
                  key={g.sector?.slug ?? "other"}
                  title={g.sector ? <Link href={href(lang, `/articles/category/${g.sector.slug}`)}>{t(g.sector.name, lang)}</Link> : tr(lang, "Other topics", "مواضيع أخرى")}
                  more={g.sector ? <Link href={href(lang, `/products?category=${g.sector.slug}`)}>{tr(lang, "Products »", "المنتجات »")}</Link> : undefined}
                >
                  <div className="box-body topics">
                    {g.topics.map((tp) => (
                      <section key={tp.cluster.id}>
                        <h3><Link href={href(lang, `/articles/topic/${tp.cluster.slug}`)}>{productName(tp.cluster, lang) || clusterName(tp.cluster, lang)}</Link></h3>
                        <ul>{tp.articles.map((a) => <li key={a.id}><Link href={href(lang, `/articles/${a.slug}`)}>{a.title}</Link></li>)}</ul>
                      </section>
                    ))}
                  </div>
                </Box>
              ))}
              {!all.length && <Box title={title}><p className="empty">{tr(lang, "The first articles are being prepared.", "يتم تجهيز أول المقالات.")}</p></Box>}
            </>
          )}
        </div>
      </div>
    </>
  );
}
