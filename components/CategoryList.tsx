import Link from "next/link";
import { getCategories, t } from "@/lib/db";
import { href, type Lang } from "@/lib/i18n";

export default async function CategoryList({ lang, active, className = "catlist", base = "/products" }: { lang: Lang; active?: string; className?: string; base?: string }) {
  const categories = await getCategories();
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
    </ul>
  );
}
