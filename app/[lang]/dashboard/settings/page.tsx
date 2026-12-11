import { changePasswordAction, saveProfileAction } from "@/app/dash-actions";
import ActionForm, { Submit } from "@/components/ActionForm";
import Box from "@/components/Box";
import CountrySelect from "@/components/CountrySelect";
import { formMessages, getDict, tr, type Lang } from "@/lib/i18n";
import { db, requireAccount } from "@/lib/session";

export const metadata = { title: "Account settings" };

export default async function Settings({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  const d = getDict(lang);
  const acc = await requireAccount(lang, "/dashboard/settings");
  const { data: p } = await db().from("profiles").select("*").eq("id", acc.userId).single();
  return (
    <div className="row">
      <Box as="h1" title={tr(lang, "Account settings", "إعدادات الحساب")} style={{ flex: "1 1 420px" }}>
        <div className="box-body">
          <ActionForm action={saveProfileAction} messages={formMessages(d)} lang={lang}>
            <label>{d.email}<input value={acc.email} disabled dir="ltr" /></label>
            <label>{d.fullName}<input name="fullName" defaultValue={p?.full_name ?? ""} /></label>
            <label>{tr(lang, "Job title", "المسمى الوظيفي")}<input name="jobTitle" defaultValue={p?.job_title ?? ""} /></label>
            <label>{tr(lang, "Phone", "الهاتف")}<input name="phone" dir="ltr" defaultValue={p?.phone ?? ""} /></label>
            <label>{d.country}<CountrySelect lang={lang} d={d} defaultValue={p?.country_code} /></label>
            <label>{tr(lang, "Language for emails", "لغة الرسائل")}
              <select name="locale" defaultValue={p?.locale ?? lang}><option value="ar">العربية</option><option value="en">English</option></select>
            </label>
            <div><Submit label={tr(lang, "Save", "حفظ")} busy={d.working} /></div>
          </ActionForm>
        </div>
      </Box>
      <Box title={tr(lang, "Change password", "تغيير كلمة المرور")} style={{ flex: "1 1 320px" }}>
        <div className="box-body">
          <ActionForm action={changePasswordAction} messages={formMessages(d)} lang={lang}>
            <label>{tr(lang, "New password (8+ characters)", "كلمة مرور جديدة (8 أحرف أو أكثر)")}<input type="password" name="password" minLength={8} required autoComplete="new-password" /></label>
            <div><Submit label={tr(lang, "Change password", "تغيير كلمة المرور")} busy={d.working} /></div>
          </ActionForm>
        </div>
      </Box>
    </div>
  );
}
