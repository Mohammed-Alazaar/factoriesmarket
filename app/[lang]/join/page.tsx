import Link from "next/link";
import { pageMeta } from "@/lib/site";
import { redirect } from "next/navigation";
import { signUpAction } from "@/app/actions";
import ActionForm, { Submit } from "@/components/ActionForm";
import Box from "@/components/Box";
import CountrySelect from "@/components/CountrySelect";
import { getAccount } from "@/lib/account";
import { formMessages, getDict, href, tr, type Lang } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  return pageMeta(lang, "/join", getDict(lang).joinFree, tr(lang, "Suppliers and manufacturers from any country: list your products free and reach business buyers across the Middle East and the Gulf.", "للموردين والمصانع من أي دولة: اعرض منتجاتك مجاناً وتواصل مع المشترين من الشركات في الشرق الأوسط والخليج."));
}

export default async function JoinPage({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ next?: string; type?: string }> }) {
  const lang = (await params).lang as Lang;
  const sp = await searchParams;
  const next = sp.next && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "";
  const d = getDict(lang);
  if (await getAccount()) redirect(next || href(lang, "/account"));
  return (
    <Box as="h1" title={d.joinTitle} style={{ maxWidth: 560, width: "100%", alignSelf: "center" }}>
      <div className="box-body">
        <p style={{ marginTop: 0 }}>{d.joinIntro}</p>
        <ActionForm action={signUpAction} messages={formMessages(d)} lang={lang} hideOnSuccess trackEvent="signup_started">
          <input type="hidden" name="next" value={next} />
          <fieldset className="acct-type" style={{ border: 0, padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 6 }}>
            <legend style={{ color: "#555", marginBottom: 4 }}>{d.accountType}</legend>
            <label className="radio"><input type="radio" name="type" value="buyer" defaultChecked={sp.type !== "supplier"} /> {d.iAmBuyer}</label>
            <label className="radio"><input type="radio" name="type" value="supplier" defaultChecked={sp.type === "supplier"} /> {d.iAmSupplier}</label>
          </fieldset>
          <label className="supplier-only">
            {tr(lang, "Your business is a", "نوع نشاطك")}
            <select name="businessType" defaultValue="manufacturer">
              <option value="manufacturer">{tr(lang, "Manufacturer / factory", "مصنع / شركة مصنّعة")}</option>
              <option value="trading_company">{tr(lang, "Trading company", "شركة تجارية")}</option>
              <option value="manufacturer_and_trader">{tr(lang, "Manufacturer and trader", "مصنع وتاجر")}</option>
              <option value="agent">{tr(lang, "Agent", "وكيل")}</option>
              <option value="service_provider">{tr(lang, "Service provider", "مزود خدمات")}</option>
            </select>
          </label>
          <label>
            {d.fullName}
            <input type="text" name="fullName" required autoComplete="name" />
          </label>
          <label>
            {d.companyName}
            <input type="text" name="company" required autoComplete="organization" />
          </label>
          <label>
            {d.country}
            <CountrySelect lang={lang} d={d} required />
          </label>
          <label>
            {d.email}
            <input type="email" name="email" required autoComplete="email" />
          </label>
          <label>
            {d.password}
            <input type="password" name="password" required minLength={8} autoComplete="new-password" />
          </label>
          <p className="muted" style={{ margin: 0 }}>
            {tr(lang, "By creating an account you agree to the", "بإنشاء حساب فإنك توافق على")} <Link href={href(lang, "/terms")}>{d.terms}</Link> {tr(lang, "and the", "و")} <Link href={href(lang, "/privacy")}>{d.privacy}</Link>.
          </p>
          <Submit label={d.createAccount} busy={d.working} />
          <p className="muted" style={{ margin: 0 }}>
            <Link href={next ? `${href(lang, "/sign-in")}?next=${encodeURIComponent(next)}` : href(lang, "/sign-in")}>{d.signIn}</Link>
          </p>
        </ActionForm>
      </div>
    </Box>
  );
}
