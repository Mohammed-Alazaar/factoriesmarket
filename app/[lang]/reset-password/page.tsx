import Link from "next/link";
import { resetPasswordAction } from "@/app/actions";
import ActionForm, { Submit } from "@/components/ActionForm";
import Box from "@/components/Box";
import { getAccount } from "@/lib/account";
import { formMessages, getDict, href, tr, type Lang } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  return { title: tr(lang, "Set a new password", "تعيين كلمة مرور جديدة"), robots: { index: false, follow: false } };
}

/** The reset email link signs the user in through /auth/callback and lands here. */
export default async function ResetPasswordPage({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  const d = getDict(lang);
  const acc = await getAccount();
  return (
    <Box as="h1" title={tr(lang, "Set a new password", "تعيين كلمة مرور جديدة")} style={{ maxWidth: 440, width: "100%", alignSelf: "center" }}>
      <div className="box-body">
        {acc ? (
          <ActionForm action={resetPasswordAction} messages={formMessages(d)} lang={lang}>
            <label>
              {tr(lang, "New password (at least 8 characters)", "كلمة المرور الجديدة (8 أحرف على الأقل)")}
              <input type="password" name="password" required minLength={8} autoComplete="new-password" />
            </label>
            <label>
              {tr(lang, "Repeat the new password", "أعد كتابة كلمة المرور الجديدة")}
              <input type="password" name="confirm" required minLength={8} autoComplete="new-password" />
            </label>
            <Submit label={tr(lang, "Save new password", "حفظ كلمة المرور الجديدة")} busy={d.working} />
          </ActionForm>
        ) : (
          <p style={{ margin: 0 }}>
            {d.msg_resetExpired} <Link href={href(lang, "/forgot-password")}>{tr(lang, "Send a new link", "أرسل رابطاً جديداً")}</Link>
          </p>
        )}
      </div>
    </Box>
  );
}
