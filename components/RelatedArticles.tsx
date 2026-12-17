import Link from "next/link";
import { ArticleCards } from "@/components/ArticleView";
import Box from "@/components/Box";
import { listArticles } from "@/lib/articles/data";
import { categoryIds, findCategory, t } from "@/lib/db";
import { href, tr, type Lang } from "@/lib/i18n";

/** Buying guides for a product category (its whole sector), shown on product pages. Renders nothing when there are none. */
export default async function RelatedArticles({ lang, categorySlug, limit = 5 }: { lang: Lang; categorySlug: string | null | undefined; limit?: number }) {
  if (!categorySlug) return null;
  const f = await findCategory(categorySlug);
  if (!f) return null;
  const own = await categoryIds(categorySlug);
  const sector = f.parent ?? f.node;
  const wide = sector ? await categoryIds(sector.slug) : own;
  const items = await listArticles(lang, { categoryIds: wide, limit: 30 });
  if (!items.length) return null;
  // articles for the exact category first, then the rest of the sector
  const ranked = [...items.filter((a) => own.includes(a.cluster.categoryId ?? "")), ...items.filter((a) => !own.includes(a.cluster.categoryId ?? ""))].slice(0, limit);
  const hub = sector ?? f.cat;
  return (
    <Box
      title={tr(lang, `Buying guides: ${t(f.cat.name, lang)}`, `أدلة الشراء: ${t(f.cat.name, lang)}`)}
      more={<Link href={href(lang, `/articles/category/${hub.slug}`)}>{tr(lang, "All articles »", "كل المقالات »")}</Link>}
    >
      <div className="box-body"><ArticleCards items={ranked} lang={lang} compact /></div>
    </Box>
  );
}
