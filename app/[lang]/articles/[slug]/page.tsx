import { notFound, permanentRedirect } from "next/navigation";
import ArticleView from "@/components/ArticleView";
import { categoryById, leaf } from "@/lib/articles/categories";
import { clusterName, findSlugLanguage, getLiveArticle, listArticles, productName, slugIn } from "@/lib/articles/data";
import { articleLd, articleMetadata, articlePath, breadcrumbLd, decodeSlug } from "@/lib/articles/seo";
import { t as pick } from "@/lib/db";
import { getDict, href, tr, type Lang } from "@/lib/i18n";
import { jsonLd } from "@/lib/site";

type P = { params: Promise<{ lang: string; slug: string }> };

export async function generateMetadata({ params }: P) {
  const { lang, slug } = await params;
  const a = await getLiveArticle(lang as Lang, decodeSlug(slug));
  return a ? articleMetadata(a, lang as Lang) : { title: tr(lang as Lang, "Article not found", "المقال غير موجود"), robots: { index: false } };
}

export default async function ArticlePage({ params }: P) {
  const { lang: l, slug: raw } = await params;
  const lang = l as Lang;
  const slug = decodeSlug(raw);
  const a = await getLiveArticle(lang, slug);
  if (!a) {
    // Someone switched language on an article page: send them to this article's slug in the language they chose.
    const found = await findSlugLanguage(slug);
    if (found && found.language !== lang) {
      const mine = await slugIn(found.articleId, lang);
      permanentRedirect(href(mine ? lang : found.language, articlePath(encodeURIComponent(mine ?? slug))));
    }
    notFound();
  }
  const d = getDict(lang);
  const cat = await categoryById(a.cluster.categoryId);
  const c = leaf(cat, lang);
  const topic = productName(a.cluster, lang) || clusterName(a.cluster, lang);
  const [sameCluster, sameCategory] = await Promise.all([
    listArticles(lang, { clusterId: a.cluster.id, exclude: a.id, limit: 8 }),
    cat ? listArticles(lang, { categoryIds: [cat.sector.id, ...cat.sector.children.map((x) => x.id)].filter((x): x is string => Boolean(x)), exclude: a.id, limit: 12 }) : Promise.resolve([]),
  ]);
  const related = [...sameCluster.sort((x, y) => x.sortOrder - y.sortOrder), ...sameCategory.filter((x) => x.cluster.id !== a.cluster.id)].slice(0, 6);

  const crumbs = [
    { name: d.home, path: "/" },
    { name: tr(lang, "Articles", "المقالات"), path: "/articles" },
    ...(cat ? [{ name: pick(cat.sector.name, lang), path: `/articles/category/${cat.sector.slug}` }] : []),
    { name: topic, path: `/articles/topic/${a.cluster.slug}` },
    { name: a.t.title },
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd([breadcrumbLd(lang, crumbs), ...articleLd(a, lang, cat ? pick(cat.sector.name, lang) : null)])} />
      <ArticleView
        a={a}
        lang={lang}
        crumbs={crumbs.map((x) => ({ label: x.name, href: x.path ? href(lang, x.path) : undefined }))}
        related={related}
        categorySlug={c?.slug ?? null}
        categoryName={c?.name ?? null}
      />
    </>
  );
}
