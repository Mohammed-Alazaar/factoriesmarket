import Link from "next/link";
import { pageMeta } from "@/lib/site";
import { postRequestAction } from "@/app/actions";
import ActionForm, { Submit } from "@/components/ActionForm";
import Box from "@/components/Box";
import CountrySelect from "@/components/CountrySelect";
import UnitSelect from "@/components/UnitSelect";
import { getAccount } from "@/lib/account";
import CategoryOptions from "@/components/CategoryOptions";
import DraftKeeper from "@/components/DraftKeeper";
import { buyerGate } from "@/lib/score";
import { formMessages, getDict, href, tr, type Lang } from "@/lib/i18n";
import { currencies, incoterms } from "@/lib/labels";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  return pageMeta(lang, "/post-request", getDict(lang).postRequestTitle, tr(lang, "Tell suppliers what you need and receive quotes for free.", "أخبر الموردين بما تحتاجه واستلم عروض الأسعار مجاناً."));
}

export default async function PostRequestPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ product?: string; quantity?: string }>;
}) {
  const lang = (await params).lang as Lang;
  const { product = "", quantity = "" } = await searchParams;
  const d = getDict(lang);
  const acc = await getAccount();
  const next = encodeURIComponent(href(lang, "/post-request"));
  const gate = acc?.company ? await buyerGate(acc.company.id, acc.company.kind, acc.userId) : null;

  return (
    <>
      <div className="crumbs">
        <Link href={href(lang, "/")}>{d.home}</Link> › {d.postRequestTitle}
      </div>
      <Box as="h1" title={d.postRequestTitle} style={{ maxWidth: 720 }}>
        <div className="box-body form">
          <p style={{ margin: 0 }}>{d.requestFormIntro}</p>
          {!acc && (
            <p className="ok" style={{ background: "#FFF8E6", borderColor: "#F0DDA8", color: "#6B5310" }}>
              {d.signInToPost}{" "}
              <Link href={`${href(lang, "/sign-in")}?next=${next}`}>{d.signIn}</Link> ·{" "}
              <Link href={`${href(lang, "/join")}?next=${next}`}>{d.joinFree}</Link>
            </p>
          )}
          {acc && !acc.company && (
            <p className="notebox">{d.msg_noCompany} <Link href={href(lang, "/dashboard")}>{tr(lang, "Set up your company", "أنشئ ملف شركتك")}</Link></p>
          )}
          {gate && !gate.ok && (
            <p className="notebox">
              {tr(lang, "Before suppliers can see your request, please complete your buyer profile. Missing:", "قبل أن يرى الموردون طلبك، يرجى إكمال ملف المشتري. الناقص:")}{" "}
              <strong>{gate.missing.map((m) => tr(lang, m.en, m.ar)).join(lang === "ar" ? "، " : ", ")}</strong>.{" "}
              <Link href={`${href(lang, "/dashboard/company")}?next=${next}#buyer`}>{tr(lang, "Complete it now", "أكمله الآن")}</Link>.{" "}
              {tr(lang, "What you type below is kept.", "ما تكتبه أدناه يبقى محفوظاً.")}
            </p>
          )}
          <ActionForm action={postRequestAction} messages={formMessages(d)} lang={lang}>
            <DraftKeeper id="post-request" />
            <label>
              {d.productName}
              <input type="text" name="product" required defaultValue={product} />
            </label>
            <label>
              {d.category}
              <select name="category" defaultValue="">
                <option value="">—</option>
                <CategoryOptions lang={lang} />
              </select>
            </label>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <label style={{ flex: "1 1 160px" }}>
                {d.quantity}
                <input type="number" name="quantity" min="1" step="any" required defaultValue={quantity} />
              </label>
              <label style={{ flex: "1 1 160px" }}>
                {d.unit}
                <UnitSelect lang={lang} />
              </label>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <label style={{ flex: "1 1 140px" }}>
                {tr(lang, "Target price per unit (optional)", "السعر المستهدف للوحدة (اختياري)")}
                <input type="number" name="targetPrice" min="0" step="any" />
              </label>
              <label style={{ flex: "0 1 100px" }}>
                {tr(lang, "Currency", "العملة")}
                <select name="currency" defaultValue="USD">{currencies.map((c) => <option key={c}>{c}</option>)}</select>
              </label>
              <label style={{ flex: "1 1 140px" }}>
                {tr(lang, "Delivery terms", "شروط التسليم")}
                <select name="incoterm" defaultValue=""><option value="">—</option>{incoterms.map((c) => <option key={c}>{c}</option>)}</select>
              </label>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <label style={{ flex: "1 1 160px" }}>
                {tr(lang, "Quotes needed by", "آخر موعد لاستلام العروض")}
                <input type="date" name="deadline" />
              </label>
              <label style={{ flex: "1 1 160px" }}>
                {tr(lang, "How often", "تكرار الطلب")}
                <select name="recurrence" defaultValue="one_off">
                  <option value="one_off">{tr(lang, "One-time order", "طلب لمرة واحدة")}</option>
                  <option value="monthly">{tr(lang, "Monthly", "شهرياً")}</option>
                  <option value="quarterly">{tr(lang, "Quarterly", "كل ثلاثة أشهر")}</option>
                  <option value="yearly">{tr(lang, "Yearly", "سنوياً")}</option>
                </select>
              </label>
              <label style={{ flex: "1 1 160px" }}>
                {tr(lang, "Destination port (optional)", "ميناء الوصول (اختياري)")}
                <input name="port" />
              </label>
            </div>
            <label>
              {d.details}
              <textarea name="details" placeholder={tr(lang, "Specifications, packaging, certificates you need...", "المواصفات، التغليف، الشهادات المطلوبة...")} />
            </label>
            <label>
              {d.targetCountry}
              <CountrySelect lang={lang} d={d} />
            </label>
            <div>
              <Submit label={d.submitRequest} busy={d.working} className="btn btn-orange" />
            </div>
          </ActionForm>
        </div>
      </Box>
    </>
  );
}
