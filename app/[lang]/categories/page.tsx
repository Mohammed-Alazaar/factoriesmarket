import Link from "next/link";
import Box from "@/components/Box";
import { getCategoryTree, t } from "@/lib/db";
import { getDict, href, tr, type Lang } from "@/lib/i18n";
import { alternates } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  return {
    title: tr(lang, "All Product Categories", "جميع فئات المنتجات"),
    description: tr(lang, "Browse every product category on Tawreedy and find manufacturers and suppliers worldwide that supply the Middle East.", "تصفح جميع فئات المنتجات في توريدي وابحث عن المصانع والموردين من حول العالم الذين يوردون إلى الشرق الأوسط."),
    alternates: alternates(lang, "/categories"),
  };
}

export default async function CategoriesPage({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  const d = getDict(lang);
  const tree = await getCategoryTree();
  return (
    <>
      <div className="crumbs">
        <Link href={href(lang, "/")}>{d.home}</Link> › {d.allCategories}
      </div>
      <Box as="h1" title={tr(lang, "All Product Categories", "جميع فئات المنتجات")} more={<span className="muted">{tree.length} {tr(lang, "sectors", "قطاعاً")}</span>}>
        <div className="catgrid">
          {tree.map((p) => (
            <section key={p.slug}>
              <h2><Link href={href(lang, `/products?category=${p.slug}`)}>{t(p.name, lang)}</Link></h2>
              {p.children.length > 0 && (
                <ul>
                  {p.children.map((c) => (
                    <li key={c.slug}><Link href={href(lang, `/products?category=${c.slug}`)}>{t(c.name, lang)}</Link></li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </Box>
    </>
  );
}
