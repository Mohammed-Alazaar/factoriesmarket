import { label } from "@/lib/labels";
import type { Lang } from "@/lib/i18n";

/** Small coloured label for a status value. */
export default function Status({ map, value, lang }: { map: Record<string, [string, string]>; value: string | null | undefined; lang: Lang }) {
  if (!value) return null;
  return <span className={`status s-${value}`}>{label(map, value, lang)}</span>;
}

export function Verified({ level, lang }: { level: string | null | undefined; lang: Lang }) {
  if (!level || !["documents", "video_call", "onsite_audit"].includes(level)) return null;
  return (
    <span className="verified" title={lang === "ar" ? "تم التحقق من وثائق الشركة" : "Company documents checked by Factories Market"}>
      ✓ {lang === "ar" ? "مورد موثق" : "Verified"}
    </span>
  );
}
