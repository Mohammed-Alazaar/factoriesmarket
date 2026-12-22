import Link from "next/link";
import { forgotPasswordAction } from "@/app/actions";
import ActionForm, { Submit } from "@/components/ActionForm";
import Box from "@/components/Box";
import { formMessages, getDict, href, tr, type Lang } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  return { title: tr(lang, "Forgot password", "نسيت كلمة المرور"), robots: { index: false, follow: true } };
}

export default async function ForgotPasswordPage({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ expired?: string }> }) {
  const lang = (await params).lang as Lang;
  const { expired } = await searchParams;
  const d = getDict(lang);
  return (
    <Box as="h1" title={tr(lang, "Forgot your password?", "نسيت كلمة المرور؟")} style={{ maxWidth: 440, width: "100%", alignSelf: "center" }}>
      <div className="box-body">
        {expired && <p className="err" role="alert">{d.msg_resetExpired}</p>}
        <p style={{ marginTop: 0 }}>{tr(lang, "Enter the email you signed up with and we will send you a link to set a new password.", "أدخل البريد الإلكتروني الذي سجّلت به وسنرسل لك رابطاً لتعيين كلمة مرور جديدة.")}</p>
        <ActionForm action={forgotPasswordAction} messages={formMessages(d)} lang={lang} hideOnSuccess>
          <label>
            {d.email}
            <input type="email" name="email" required autoComplete="email" />
          </label>
          <Submit label={tr(lang, "Send reset link", "أرسل رابط إعادة التعيين")} busy={d.working} />
        </ActionForm>
        <p className="muted" style={{ marginBottom: 0 }}>
          <Link href={href(lang, "/sign-in")}>{d.signIn}</Link>
        </p>
      </div>
    </Box>
  );
}
