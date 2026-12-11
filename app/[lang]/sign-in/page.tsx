import Link from "next/link";
import Box from "@/components/Box";
import PreviewForm from "@/components/PreviewForm";
import { getDict, href, type Lang } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  return { title: getDict((await params).lang as Lang).signIn };
}

export default async function SignInPage({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  const d = getDict(lang);
  return (
    <Box as="h1" title={d.signInTitle} style={{ maxWidth: 440, width: "100%", alignSelf: "center" }}>
      <div className="box-body">
        <PreviewForm done={d.formNotSaved}>
          <label>
            {d.email}
            <input type="email" name="email" required />
          </label>
          <label>
            {d.password}
            <input type="password" name="password" required />
          </label>
          <button type="submit" className="btn btn-navy">{d.signIn}</button>
          <p className="muted" style={{ margin: 0 }}>
            {d.noAccount} <Link href={href(lang, "/join")}>{d.joinFree}</Link>
          </p>
        </PreviewForm>
      </div>
    </Box>
  );
}
