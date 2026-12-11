import { getCountries } from "@/lib/db";
import type { Dict, Lang } from "@/lib/i18n";

export default async function CountrySelect({ lang, d, name = "country", required = false }: { lang: Lang; d: Dict; name?: string; required?: boolean }) {
  const countries = await getCountries();
  const sorted = [...countries].sort((a, b) => a.name[lang].localeCompare(b.name[lang], lang));
  return (
    <select name={name} required={required} defaultValue="">
      <option value="">{d.chooseCountry}</option>
      {sorted.map((c) => (
        <option key={c.code} value={c.code}>{c.name[lang]}</option>
      ))}
    </select>
  );
}
