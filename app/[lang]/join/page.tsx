import Link from "next/link";
import Box from "@/components/Box";
import PreviewForm from "@/components/PreviewForm";
import { getDict, href, type Lang } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  return { title: getDict((await params).lang as Lang).joinFree };
}

export default async function JoinPage({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  const d = getDict(lang);
  return (
    <Box as="h1" title={d.joinTitle} style={{ maxWidth: 560, width: "100%", alignSelf: "center" }}>
      <div className="box-body">
        <p style={{ marginTop: 0 }}>{d.joinIntro}</p>
        <PreviewForm done={d.formNotSaved}>
          <fieldset style={{ border: 0, padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 6 }}>
            <legend style={{ color: "#555", marginBottom: 4 }}>{d.accountType}</legend>
            <label className="radio"><input type="radio" name="type" value="buyer" defaultChecked /> {d.iAmBuyer}</label>
            <label className="radio"><input type="radio" name="type" value="supplier" /> {d.iAmSupplier}</label>
          </fieldset>
          <label>
            {d.companyName}
            <input type="text" name="company" required />
          </label>
          <label>
            {d.email}
            <input type="email" name="email" required />
          </label>
          <label>
            {d.password}
            <input type="password" name="password" required minLength={8} />
          </label>
          <button type="submit" className="btn btn-navy">{d.createAccount}</button>
          <p className="muted" style={{ margin: 0 }}>
            <Link href={href(lang, "/sign-in")}>{d.signIn}</Link>
          </p>
        </PreviewForm>
      </div>
    </Box>
  );
}
