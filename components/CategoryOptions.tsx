import { getCategoryTree, t } from "@/lib/db";
import type { Lang } from "@/lib/i18n";

/** <option>s for a category <select>: each sector as a group with its sub-categories. */
export default async function CategoryOptions({ lang }: { lang: Lang }) {
  const tree = await getCategoryTree();
  return (
    <>
      {tree.map((p) =>
        p.children.length ? (
          <optgroup key={p.slug} label={t(p.name, lang)}>
            <option value={p.slug}>{t(p.name, lang)} {lang === "ar" ? "(عام)" : "(general)"}</option>
            {p.children.map((c) => <option key={c.slug} value={c.slug}>{t(c.name, lang)}</option>)}
          </optgroup>
        ) : (
          <option key={p.slug} value={p.slug}>{t(p.name, lang)}</option>
        ),
      )}
    </>
  );
}
