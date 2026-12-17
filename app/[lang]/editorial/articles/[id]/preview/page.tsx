import { notFound } from "next/navigation";
import ArticleView from "@/components/ArticleView";
import { categoryById, leaf } from "@/lib/articles/categories";
import { loadArticle } from "@/lib/articles/data";
import { requireStaff } from "@/lib/articles/server";
import { href, isLang, tr, type Lang } from "@/lib/i18n";
import { db, isUuid } from "@/lib/session";

export const metadata = { title: "Preview", robots: { index: false, follow: false } };

export default async function ArticlePreview({ params, searchParams }: { params: Promise<{ lang: string; id: string }>; searchParams: Promise<{ l?: string }> }) {
  const { lang: l, id } = await params;
  const lang = l as Lang;
  await requireStaff(lang);
  const { l: which } = await searchParams;
  const view: Lang = which && isLang(which) ? which : lang;
  if (!isUuid(id)) notFound();
  const a = await loadArticle(db(), { lang: view, articleId: id });
  if (!a) notFound();
  const c = leaf(await categoryById(a.cluster.categoryId), view);
  return (
    <div dir={view === "ar" ? "rtl" : "ltr"} lang={view}>
      <p className="notebox">{tr(lang, "Preview: this is how the article will look. It is not public until it is published.", "معاينة: هكذا سيظهر المقال. لن يكون عاماً حتى يُنشر.")}</p>
      <ArticleView
        a={a}
        lang={view}
        crumbs={[{ label: tr(lang, "Back to editor", "العودة للمحرر"), href: href(lang, `/editorial/articles/${id}?tab=${view}`) }, { label: a.t.title }]}
        related={[]}
        categorySlug={c?.slug ?? null}
        categoryName={c?.name ?? null}
      />
    </div>
  );
}
