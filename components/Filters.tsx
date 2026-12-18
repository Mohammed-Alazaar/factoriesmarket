import CountrySelect from "@/components/CountrySelect";
import { getDict, tr, type Lang } from "@/lib/i18n";
import { businessTypes, label } from "@/lib/labels";
import PendingButton from "@/components/PendingButton";

/** Filter bar for product and supplier lists (plain GET form, works without JavaScript). */
export default function Filters({ lang, action, values, showSort = false }: { lang: Lang; action: string; values: Record<string, string | undefined>; showSort?: boolean }) {
  const d = getDict(lang);
  return (
    <form className="filters" action={action} method="get">
      {values.q && <input type="hidden" name="q" value={values.q} />}
      {values.category && <input type="hidden" name="category" value={values.category} />}
      <label>{tr(lang, "Supplier country", "بلد المورد")}<CountrySelect lang={lang} d={d} defaultValue={values.country} emptyLabel={tr(lang, "All countries", "كل الدول")} /></label>
      <label>{d.businessType}
        <select name="type" defaultValue={values.type ?? ""}>
          <option value="">{tr(lang, "All types", "كل الأنواع")}</option>
          {Object.keys(businessTypes).map((k) => <option key={k} value={k}>{label(businessTypes, k, lang)}</option>)}
        </select>
      </label>
      {showSort && (
        <label>{tr(lang, "Sort by", "ترتيب حسب")}
          <select name="sort" defaultValue={values.sort ?? ""}>
            <option value="">{tr(lang, "Best match", "الأنسب")}</option>
            <option value="price_asc">{tr(lang, "Price: low to high", "السعر: من الأقل")}</option>
            <option value="price_desc">{tr(lang, "Price: high to low", "السعر: من الأعلى")}</option>
          </select>
        </label>
      )}
      <label className="radio" style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingBottom: 6 }}>
        <input type="checkbox" name="verified" value="1" defaultChecked={values.verified === "1"} /> {tr(lang, "Verified only", "الموثقون فقط")}
      </label>
      <PendingButton className="btn-sm" type="submit">{tr(lang, "Apply", "تطبيق")}</PendingButton>
    </form>
  );
}
