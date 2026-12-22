import Link from "next/link";
import { resendConfirmationAction } from "@/app/actions";
import ActionForm, { Submit } from "@/components/ActionForm";
import Box from "@/components/Box";
import { formMessages, getDict, href, tr, type Lang } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  return { title: tr(lang, "Confirm your email", "تأكيد البريد الإلكتروني"), robots: { index: false, follow: true } };
}

export default async function ResendConfirmationPage({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ expired?: string }> }) {
  const lang = (await params).lang as Lang;
  const { expired } = await searchParams;
  const d = getDict(lang);
  return (
    <Box as="h1" title={tr(lang, "Confirm your email", "تأكيد البريد الإلكتروني")} style={{ maxWidth: 440, width: "100%", alignSelf: "center" }}>
      <div className="box-body">
        {expired && <p className="err" role="alert">{tr(lang, "This link has expired or was already used. If you already confirmed your email, just sign in.", "انتهت صلاحية هذا الرابط أو تم استخدامه من قبل. إذا سبق أن أكدت بريدك، فسجّل الدخول مباشرة.")}</p>}
        <p style={{ marginTop: 0 }}>{tr(lang, "Enter the email you signed up with and we will send you a new confirmation link.", "أدخل البريد الإلكتروني الذي سجّلت به وسنرسل لك رابط تأكيد جديداً.")}</p>
        <ActionForm action={resendConfirmationAction} messages={formMessages(d)} lang={lang} hideOnSuccess>
          <label>
            {d.email}
            <input type="email" name="email" required autoComplete="email" />
          </label>
          <Submit label={tr(lang, "Send a new link", "أرسل رابطاً جديداً")} busy={d.working} />
        </ActionForm>
        <p className="muted" style={{ marginBottom: 0 }}>
          <Link href={href(lang, "/sign-in")}>{d.signIn}</Link>
        </p>
      </div>
    </Box>
  );
}
