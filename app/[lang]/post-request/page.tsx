import Link from "next/link";
import { postRequestAction } from "@/app/actions";
import ActionForm, { Submit } from "@/components/ActionForm";
import Box from "@/components/Box";
import CountrySelect from "@/components/CountrySelect";
import UnitSelect from "@/components/UnitSelect";
import { getAccount } from "@/lib/account";
import { getCategories, t } from "@/lib/db";
import { formMessages, getDict, href, type Lang } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  return { title: getDict((await params).lang as Lang).postRequestTitle };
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
  const [acc, categories] = await Promise.all([getAccount(), getCategories()]);
  const next = encodeURIComponent(href(lang, "/post-request"));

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
              <Link href={href(lang, "/join")}>{d.joinFree}</Link>
            </p>
          )}
          <ActionForm action={postRequestAction} messages={formMessages(d)} lang={lang}>
            <label>
              {d.productName}
              <input type="text" name="product" required defaultValue={product} />
            </label>
            <label>
              {d.category}
              <select name="category" defaultValue="">
                <option value="">—</option>
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>{t(c.name, lang)}</option>
                ))}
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
            <label>
              {d.details}
              <textarea name="details" />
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
