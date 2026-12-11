import Link from "next/link";
import { notFound } from "next/navigation";
import Box from "@/components/Box";
import { CrateMark } from "@/components/Logo";
import ProductCard, { SampleTag } from "@/components/ProductCard";
import { TrackLink, TrackView } from "@/components/Track";
import { getAccount } from "@/lib/account";
import { getSupplier, t } from "@/lib/db";
import { getDict, href, type Lang } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang, id } = await params;
  const r = await getSupplier(id);
  return { title: r ? t(r.supplier.name, lang as Lang) : "Supplier" };
}

export default async function SupplierPage({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang: l, id } = await params;
  const lang = l as Lang;
  const r = await getSupplier(id);
  if (!r) notFound();
  const { supplier: s, products } = r;
  const d = getDict(lang);
  const acc = await getAccount();
  const loc = [t(s.city, lang), t(s.country, lang)].filter(Boolean).join(", ");

  return (
    <>
      <TrackView event="company_profile_viewed" props={{ company_id: s.id, is_sample: s.sample }} />
      <div className="crumbs">
        <Link href={href(lang, "/")}>{d.home}</Link> › <Link href={href(lang, "/suppliers")}>{d.manufacturers}</Link> › {t(s.name, lang)}
      </div>
      <section className="box">
        <div className="box-body detail" style={{ alignItems: "center" }}>
          <div style={{ width: 96, height: 96, border: "1px solid #DDD", display: "flex", alignItems: "center", justifyContent: "center", opacity: 0.5 }} aria-hidden="true">
            <CrateMark size={56} />
          </div>
          <div className="info">
            <h1>
              {t(s.name, lang)}
              <SampleTag show={s.sample} d={d} />
            </h1>
            <span className="muted">{[t(s.type, lang), loc].filter(Boolean).join(" · ")}</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <TrackLink href={href(lang, acc ? "/account" : "/join")} event="contact_reveal_clicked" props={{ company_id: s.id, gated: !acc, button: "contact_now" }} className="btn btn-navy">{d.contactNow}</TrackLink>
          </div>
        </div>
      </section>
      <div className="row">
        <Box title={d.supplierInfo} style={{ flex: "1 1 300px" }}>
          <div className="box-body form">
            {t(s.about, lang) && <p style={{ margin: 0, fontSize: 14 }}>{t(s.about, lang)}</p>}
            <dl className="specs">
              <dt>{d.businessType}</dt><dd>{t(s.type, lang)}</dd>
              {t(s.products, lang) && (<><dt>{d.mainProducts}</dt><dd>{t(s.products, lang)}</dd></>)}
              {loc && (<><dt>{d.location}</dt><dd>{loc}</dd></>)}
            </dl>
            <p className="muted" style={{ margin: 0 }}>{d.inquiryNote}</p>
          </div>
        </Box>
        <Box title={d.productsBy} style={{ flex: "999 1 560px", minWidth: 0 }}>
          {products.length ? (
            <div className="grid">
              {products.map((p) => (
                <ProductCard key={p.id} p={p} lang={lang} d={d} />
              ))}
            </div>
          ) : (
            <p className="box-body muted" style={{ margin: 0 }}>{d.none}</p>
          )}
        </Box>
      </div>
    </>
  );
}
