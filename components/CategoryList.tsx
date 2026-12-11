import Link from "next/link";
import { getCategories, t } from "@/lib/db";
import { href, type Lang } from "@/lib/i18n";

/** Sector list for side columns. With a limit, the last row links to the full category page. */
export default async function CategoryList({ lang, active, className = "catlist", base = "/products", limit }: { lang: Lang; active?: string; className?: string; base?: string; limit?: number }) {
  const all = await getCategories();
  const categories = limit && all.length > limit ? all.slice(0, limit) : all;
  return (
    <ul className={className}>
      {categories.map((c) => (
        <li key={c.slug}>
          <Link href={href(lang, `${base}?category=${c.slug}`)} className={active === c.slug ? "on" : undefined}>
            {t(c.name, lang)}
            <span className="chev" aria-hidden="true">›</span>
          </Link>
        </li>
      ))}
      {base === "/products" && (
        <li>
          <Link href={href(lang, "/categories")} className="allcats">
            {lang === "ar" ? `جميع الفئات (${all.length})` : `All categories (${all.length})`}
            <span className="chev" aria-hidden="true">›</span>
          </Link>
        </li>
      )}
    </ul>
  );
}
