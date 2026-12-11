import Link from "next/link";
import { redirect } from "next/navigation";
import { addProductAction } from "@/app/actions";
import ActionForm, { Submit } from "@/components/ActionForm";
import Box from "@/components/Box";
import UnitSelect from "@/components/UnitSelect";
import { getAccount } from "@/lib/account";
import { getCategories, t } from "@/lib/db";
import { formMessages, getDict, href, type Lang } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  return { title: getDict((await params).lang as Lang).myAccount };
}

export default async function AccountPage({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  const d = getDict(lang);
  const acc = await getAccount();
  if (!acc) redirect(`${href(lang, "/sign-in")}?next=${encodeURIComponent(href(lang, "/account"))}`);
  const isSeller = acc.company?.kind === "seller" || acc.company?.kind === "both";
  const sb = await createClient();

  const [categories, productsRes, rfqsRes] = await Promise.all([
    getCategories(),
    isSeller && acc.company
      ? sb.from("products").select("id,title_en,title_ar,status,created_at").eq("company_id", acc.company.id).order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as { id: string; title_en: string | null; title_ar: string | null; status: string }[] }),
    acc.company
      ? sb.from("rfqs").select("id,title,quantity,unit,status,created_at").eq("buyer_company_id", acc.company.id).order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as { id: string; title: string; quantity: number; unit: string; status: string }[] }),
  ]);
  const products = productsRes.data ?? [];
  const rfqs = rfqsRes.data ?? [];

  return (
    <>
      <div className="crumbs">
        <Link href={href(lang, "/")}>{d.home}</Link> › {d.myAccount}
      </div>
      <Box as="h1" title={d.accountTitle}>
        <div className="box-body">
          <dl className="specs">
            <dt>{d.fullName}</dt><dd>{acc.fullName || "—"}</dd>
            <dt>{d.email}</dt><dd>{acc.email}</dd>
            <dt>{d.yourCompany}</dt><dd>{acc.company?.name ?? "—"}</dd>
            <dt>{d.accountType2}</dt><dd>{isSeller ? d.sellerAcc : d.buyerAcc}</dd>
          </dl>
        </div>
      </Box>

      {isSeller && (
        <div className="row">
          <Box title={d.addProduct} style={{ flex: "1 1 420px" }}>
            <div className="box-body">
              <ActionForm action={addProductAction} messages={formMessages(d)} lang={lang}>
                <label>
                  {d.titleEn}
                  <input type="text" name="titleEn" />
                </label>
                <label>
                  {d.titleAr}
                  <input type="text" name="titleAr" dir="rtl" />
                </label>
                <label>
                  {d.category}
                  <select name="category" required defaultValue="">
                    <option value="" disabled>—</option>
                    {categories.map((c) => (
                      <option key={c.slug} value={c.slug}>{t(c.name, lang)}</option>
                    ))}
                  </select>
                </label>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <label style={{ flex: "1 1 140px" }}>
                    {d.moq}
                    <input type="number" name="moq" min="1" step="any" />
                  </label>
                  <label style={{ flex: "1 1 140px" }}>
                    {d.unit}
                    <UnitSelect lang={lang} />
                  </label>
                </div>
                <label>
                  {d.descEn} ({d.optional})
                  <textarea name="descEn" />
                </label>
                <label>
                  {d.descAr} ({d.optional})
                  <textarea name="descAr" dir="rtl" />
                </label>
                <div><Submit label={d.publish} busy={d.working} className="btn btn-orange" /></div>
              </ActionForm>
            </div>
          </Box>
          <Box title={d.myProducts} style={{ flex: "1 1 420px" }}>
            {products.length ? (
              <ul className="rfq">
                {products.map((p) => (
                  <li key={p.id}>
                    <Link href={href(lang, `/products/${p.id}`)}>{(lang === "ar" ? p.title_ar || p.title_en : p.title_en || p.title_ar) ?? ""}</Link>
                    <div className="muted">{p.status}</div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="box-body muted" style={{ margin: 0 }}>{d.none}</p>
            )}
          </Box>
        </div>
      )}

      <Box title={d.myRequests} more={<Link href={href(lang, "/post-request")}>{d.postBuyingRequest}</Link>}>
        {rfqs.length ? (
          <ul className="rfq">
            {rfqs.map((r) => (
              <li key={r.id}>
                {r.title}
                <div className="muted">
                  {Number(r.quantity).toLocaleString("en-US")} {r.unit} · {r.status}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="box-body muted" style={{ margin: 0 }}>{d.none}</p>
        )}
      </Box>
    </>
  );
}
