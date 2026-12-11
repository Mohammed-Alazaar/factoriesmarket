import { reportAction } from "@/app/dash-actions";
import ActionForm, { Submit } from "@/components/ActionForm";
import { formMessages, getDict, tr, type Lang } from "@/lib/i18n";

/** "Report" link that opens a short form. */
export default function ReportButton({ lang, targetType, targetId }: { lang: Lang; targetType: string; targetId: string }) {
  const d = getDict(lang);
  return (
    <details>
      <summary className="linkbtn muted" style={{ cursor: "pointer", fontSize: 12 }}>{tr(lang, "Report a problem", "الإبلاغ عن مشكلة")}</summary>
      <ActionForm action={reportAction} messages={formMessages(d)} lang={lang} hideOnSuccess>
        <input type="hidden" name="targetType" value={targetType} />
        <input type="hidden" name="targetId" value={targetId} />
        <label>{tr(lang, "Reason", "السبب")}
          <select name="reason" required defaultValue="">
            <option value="" disabled>—</option>
            <option value="fake">{tr(lang, "Fake or misleading", "مزيف أو مضلل")}</option>
            <option value="spam">{tr(lang, "Spam", "رسائل مزعجة")}</option>
            <option value="prohibited">{tr(lang, "Prohibited product", "منتج محظور")}</option>
            <option value="fraud">{tr(lang, "Fraud or scam", "احتيال")}</option>
            <option value="other">{tr(lang, "Other", "أخرى")}</option>
          </select>
        </label>
        <label>{tr(lang, "Details", "التفاصيل")}<textarea name="details" style={{ minHeight: 60 }} /></label>
        <div><Submit label={tr(lang, "Send report", "إرسال البلاغ")} busy={d.working} className="btn-sm" /></div>
      </ActionForm>
    </details>
  );
}
