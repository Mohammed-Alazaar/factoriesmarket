import Link from "next/link";
import { categories, t } from "@/lib/data";
import { href, type Lang } from "@/lib/i18n";

export default function CategoryList({ lang, active, className = "catlist" }: { lang: Lang; active?: string; className?: string }) {
  return (
    <ul className={className}>
      {categories.map((c) => (
        <li key={c.slug}>
          <Link href={href(lang, `/products?category=${c.slug}`)} className={active === c.slug ? "on" : undefined}>
            {t(c.name, lang)}
            <span className="chev" aria-hidden="true">›</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
