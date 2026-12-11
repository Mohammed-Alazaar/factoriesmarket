import { units } from "@/lib/db";
import type { Lang } from "@/lib/i18n";

export default function UnitSelect({ lang, name = "unit", defaultValue = "pcs" }: { lang: Lang; name?: string; defaultValue?: string }) {
  return (
    <select name={name} defaultValue={defaultValue}>
      {Object.entries(units).map(([k, v]) => (
        <option key={k} value={k}>{v[lang]}</option>
      ))}
    </select>
  );
}
