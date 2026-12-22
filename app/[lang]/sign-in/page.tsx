import Link from "next/link";
import { redirect } from "next/navigation";
import { signInAction } from "@/app/actions";
import ActionForm, { Submit } from "@/components/ActionForm";
import Box from "@/components/Box";
import { getAccount } from "@/lib/account";
import { formMessages, getDict, href, tr, type Lang } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  return { title: getDict((await params).lang as Lang).signIn, robots: { index: false, follow: true } };
}

export default async function SignInPage({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ next?: string }> }) {
  const lang = (await params).lang as Lang;
  const { next = "" } = await searchParams;
  const d = getDict(lang);
  if (await getAccount()) redirect(next.startsWith("/") && !next.startsWith("//") ? next : href(lang, "/account"));
  return (
    <Box as="h1" title={d.signInTitle} style={{ maxWidth: 440, width: "100%", alignSelf: "center" }}>
      <div className="box-body">
        <ActionForm action={signInAction} messages={formMessages(d)} lang={lang}>
          <input type="hidden" name="next" value={next} />
          <label>
            {d.email}
            <input type="email" name="email" required autoComplete="email" />
          </label>
          <label>
            {d.password}
            <input type="password" name="password" required autoComplete="current-password" />
          </label>
          <Submit label={d.signIn} busy={d.working} />
          <p className="muted" style={{ margin: 0 }}>
            <Link href={href(lang, "/forgot-password")}>{tr(lang, "Forgot your password?", "نسيت كلمة المرور؟")}</Link>
          </p>
          <p className="muted" style={{ margin: 0 }}>
            <Link href={href(lang, "/resend-confirmation")}>{tr(lang, "Didn't get the confirmation email?", "لم يصلك بريد التأكيد؟")}</Link>
          </p>
          <p className="muted" style={{ margin: 0 }}>
            {d.noAccount} <Link href={next ? `${href(lang, "/join")}?next=${encodeURIComponent(next)}` : href(lang, "/join")}>{d.joinFree}</Link>
          </p>
        </ActionForm>
      </div>
    </Box>
  );
}
