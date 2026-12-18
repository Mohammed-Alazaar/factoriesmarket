import Link from "next/link";
import { getDict, href, tr, type Lang } from "@/lib/i18n";
import type { Gate } from "@/lib/score";

/**
 * Shown in place of suppliers' contact details (and the inquiry form) until the visitor is signed in,
 * has confirmed their email and has completed the required profile items.
 */
export default function GateNotice({ lang, signedIn, gate, back, what }: { lang: Lang; signedIn: boolean; gate: Gate | null; back: string; what: "details" | "contact" }) {
  const d = getDict(lang);
  const goal = what === "details"
    ? tr(lang, "see this supplier's phone, website and address", "رؤية هاتف المورد وموقعه الإلكتروني وعنوانه")
    : tr(lang, "contact this supplier", "التواصل مع هذا المورد");
  if (!signedIn) {
    return (
      <div className="notebox">
        <p style={{ marginTop: 0 }}>{tr(lang, `Sign in or join free to ${goal}.`, `سجّل الدخول أو انضم مجاناً لـ${goal}.`)}</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link className="btn btn-navy" href={`${href(lang, "/sign-in")}?next=${encodeURIComponent(back)}`}>{d.signIn}</Link>
          <Link className="btn btn-outline" href={`${href(lang, "/join")}?next=${encodeURIComponent(back)}`}>{d.joinFree}</Link>
        </div>
      </div>
    );
  }
  const missing = gate?.missing ?? [];
  const onlyEmail = missing.length === 1 && gate && !gate.emailConfirmed;
  return (
    <div className="notebox">
      <p style={{ marginTop: 0 }}>{tr(lang, `To ${goal}, please complete these required items first:`, `لـ${goal}، يرجى إكمال هذه البنود المطلوبة أولاً:`)}</p>
      <ol style={{ margin: "0 0 10px", paddingInlineStart: 22 }}>
        {missing.map((m) => <li key={m.en}>{tr(lang, m.en, m.ar)}</li>)}
      </ol>
      {gate && !gate.emailConfirmed && (
        <p className="muted" style={{ marginTop: 0 }}>{tr(lang, "We sent a confirmation link to your email when you joined. Check your inbox and spam folder.", "أرسلنا رابط تأكيد إلى بريدك عند التسجيل. تحقق من البريد الوارد ومجلد الرسائل غير المرغوب فيها.")}</p>
      )}
      {!onlyEmail && <Link className="btn btn-orange" href={`${href(lang, "/dashboard/company")}?next=${encodeURIComponent(back)}`}>{tr(lang, "Complete my profile", "أكمل ملفي")}</Link>}
    </div>
  );
}
