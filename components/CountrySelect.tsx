import { getCountries } from "@/lib/db";
import type { Dict, Lang } from "@/lib/i18n";

export default async function CountrySelect({
  lang,
  d,
  name = "country",
  required = false,
  defaultValue = "",
  multiple = false,
  values = [],
  emptyLabel,
}: {
  lang: Lang;
  d: Dict;
  name?: string;
  required?: boolean;
  defaultValue?: string | null;
  multiple?: boolean;
  values?: string[];
  emptyLabel?: string;
}) {
  const countries = await getCountries();
  const sorted = [...countries].sort((a, b) => a.name[lang].localeCompare(b.name[lang], lang));
  if (multiple) {
    return (
      <select name={name} multiple defaultValue={values} size={6}>
        {sorted.map((c) => (
          <option key={c.code} value={c.code}>{c.name[lang]}</option>
        ))}
      </select>
    );
  }
  return (
    <select name={name} required={required} defaultValue={defaultValue ?? ""}>
      <option value="">{emptyLabel ?? d.chooseCountry}</option>
      {sorted.map((c) => (
        <option key={c.code} value={c.code}>{c.name[lang]}</option>
      ))}
    </select>
  );
}
