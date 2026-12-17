import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleCards, Crumbs } from "@/components/ArticleView";
import Box from "@/components/Box";
import { clusterName, listArticles, productName } from "@/lib/articles/data";
import { groupBySector } from "@/lib/articles/group";
import { breadcrumbLd } from "@/lib/articles/seo";
import { categoryIds, findCategory, t } from "@/lib/db";
import { getDict, href, tr, type Lang } from "@/lib/i18n";
import { jsonLd, localPath, pageMeta, siteUrl } from "@/lib/site";

type P = { params: Promise<{ lang: string; slug: string }> };

async function load(lang: Lang, slug: string) {
  const f = await findCategory(slug);
  if (!f) return null;
  const items = await listArticles(lang, { categoryIds: await categoryIds(slug) });
  return { f, items, name: t(f.cat.name, lang) };
}

export async function generateMetadata({ params }: P) {
  const { lang: l, slug } = await params;
  const lang = l as Lang;
  const x = await load(lang, slug);
  if (!x) return { robots: { index: false } };
  return {
    ...pageMeta(
      lang,
      `/articles/category/${slug}`,
      tr(lang, `${x.name}: Buying Guides, Models & Specifications`, `${x.name}: أدلة الشراء والموديلات والمواصفات`),
      tr(lang, `Articles on ${x.name}: manufacturers, models, technical specifications and how to choose, with manufacturer sources.`, `مقالات عن ${x.name}: المصانع والموديلات والمواصفات الفنية وكيفية الاختيار، مع مصادر من المصنعين.`),
    ),
    // a category with no articles yet is a thin page: keep it out of search results until it has content
    robots: x.items.length ? undefined : { index: false, follow: true },
  };
}

export default async function ArticleCategoryPage({ params }: P) {
  const { lang: l, slug } = await params;
  const lang = l as Lang;
  const x = await load(lang, slug);
  if (!x) notFound();
  const d = getDict(lang);
  const groups = await groupBySector(x.items);
  const topics = groups.flatMap((g) => g.topics);
  const crumbs = [
    { name: d.home, path: "/" },
    { name: tr(lang, "Articles", "المقالات"), path: "/articles" },
    ...(x.f.parent ? [{ name: t(x.f.parent.name, lang), path: `/articles/category/${x.f.parent.slug}` }] : []),
    { name: x.name },
  ];
  const sub = x.f.node?.children ?? [];
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd([
          breadcrumbLd(lang, crumbs),
          { "@context": "https://schema.org", "@type": "CollectionPage", name: x.name, url: `${siteUrl}${localPath(lang, `/articles/category/${slug}`)}`, inLanguage: lang },
        ])}
      />
      <Crumbs lang={lang} items={crumbs.map((c) => ({ label: c.name, href: c.path ? href(lang, c.path) : undefined }))} />
      <Box as="h1" title={tr(lang, `${x.name}: articles and buying guides`, `${x.name}: مقالات وأدلة شراء`)} more={<Link href={href(lang, `/products?category=${slug}`)}>{tr(lang, "Browse products »", "تصفح المنتجات »")}</Link>}>
        <div className="box-body">
          {topics.length ? (
            <div className="topics">
              {topics.map((tp) => (
                <section key={tp.cluster.id}>
                  <h2><Link href={href(lang, `/articles/topic/${tp.cluster.slug}`)}>{productName(tp.cluster, lang) || clusterName(tp.cluster, lang)}</Link></h2>
                  <ArticleCards items={tp.articles} lang={lang} compact />
                </section>
              ))}
            </div>
          ) : (
            <p className="empty">{tr(lang, "No articles in this category yet.", "لا توجد مقالات في هذه الفئة بعد.")} <Link href={href(lang, "/articles")}>{tr(lang, "All articles", "كل المقالات")}</Link></p>
          )}
        </div>
      </Box>
      {sub.length > 0 && (
        <Box title={tr(lang, "Sub-categories", "الفئات الفرعية")}>
          <ul className="subcats">{sub.map((c) => <li key={c.slug}><Link href={href(lang, `/articles/category/${c.slug}`)}>{t(c.name, lang)}</Link></li>)}</ul>
        </Box>
      )}
    </>
  );
}
