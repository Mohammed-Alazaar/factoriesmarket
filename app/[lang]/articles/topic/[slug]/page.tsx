import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleCards, Crumbs } from "@/components/ArticleView";
import Box from "@/components/Box";
import { categoryById, leaf } from "@/lib/articles/categories";
import { clusterName, getCluster, listArticles, productName } from "@/lib/articles/data";
import { breadcrumbLd } from "@/lib/articles/seo";
import { t } from "@/lib/db";
import { getDict, href, tr, type Lang } from "@/lib/i18n";
import { jsonLd, localPath, pageMeta, siteUrl } from "@/lib/site";

type P = { params: Promise<{ lang: string; slug: string }> };

async function load(lang: Lang, slug: string) {
  const c = await getCluster(slug);
  if (!c) return null;
  const items = (await listArticles(lang, { clusterId: c.id })).sort((a, b) => a.sortOrder - b.sortOrder);
  if (!items.length) return null;
  return { c, items, name: productName(c, lang) || clusterName(c, lang), about: lang === "ar" ? c.descriptionAr || "" : c.description || "" };
}

export async function generateMetadata({ params }: P) {
  const { lang: l, slug } = await params;
  const lang = l as Lang;
  const x = await load(lang, slug);
  if (!x) return { robots: { index: false } };
  return pageMeta(
    lang,
    `/articles/topic/${slug}`,
    tr(lang, `${x.name}: Manufacturers, Models & Buying Guides`, `${x.name}: المصانع والموديلات وأدلة الشراء`),
    x.about.slice(0, 160) || tr(lang, `All Tawreedy articles about ${x.name}.`, `كل مقالات توريدي عن ${x.name}.`),
  );
}

export default async function ArticleTopicPage({ params }: P) {
  const { lang: l, slug } = await params;
  const lang = l as Lang;
  const x = await load(lang, slug);
  if (!x) notFound();
  const d = getDict(lang);
  const cat = await categoryById(x.c.categoryId);
  const lf = leaf(cat, lang);
  const crumbs = [
    { name: d.home, path: "/" },
    { name: tr(lang, "Articles", "المقالات"), path: "/articles" },
    ...(cat ? [{ name: t(cat.sector.name, lang), path: `/articles/category/${cat.sector.slug}` }] : []),
    { name: x.name },
  ];
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd([
          breadcrumbLd(lang, crumbs),
          {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: x.name,
            description: x.about || undefined,
            url: `${siteUrl}${localPath(lang, `/articles/topic/${slug}`)}`,
            inLanguage: lang,
            hasPart: x.items.map((a) => ({ "@type": "BlogPosting", headline: a.title, url: `${siteUrl}${localPath(lang, `/articles/${a.slug}`)}` })),
          },
        ])}
      />
      <Crumbs lang={lang} items={crumbs.map((c) => ({ label: c.name, href: c.path ? href(lang, c.path) : undefined }))} />
      <Box as="h1" title={x.name} more={lf ? <Link href={href(lang, `/products?category=${lf.slug}`)}>{tr(lang, `${lf.name} products »`, `منتجات ${lf.name} »`)}</Link> : undefined}>
        <div className="box-body">
          {x.about && <p style={{ marginTop: 0, maxWidth: 820 }}>{x.about}</p>}
          <ArticleCards items={x.items} lang={lang} />
        </div>
      </Box>
    </>
  );
}
