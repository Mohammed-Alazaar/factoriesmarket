import Link from "next/link";
import { notFound } from "next/navigation";
import Box from "@/components/Box";
import { CrateMark } from "@/components/Logo";
import ProductCard from "@/components/ProductCard";
import { getSupplier, products, suppliers, t } from "@/lib/data";
import { getDict, href, locales, type Lang } from "@/lib/i18n";

export function generateStaticParams() {
  return locales.flatMap((lang) => suppliers.map((s) => ({ lang, id: s.id })));
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang, id } = await params;
  const s = getSupplier(id);
  return { title: s ? t(s.name, lang as Lang) : "Supplier" };
}

export default async function SupplierPage({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang: l, id } = await params;
  const lang = l as Lang;
  const s = getSupplier(id);
  if (!s) notFound();
  const d = getDict(lang);
  const own = products.filter((p) => p.supplierId === s.id);

  return (
    <>
      <div className="crumbs">
        <Link href={href(lang, "/")}>{d.home}</Link> › <Link href={href(lang, "/suppliers")}>{d.manufacturers}</Link> › {t(s.name, lang)}
      </div>
      <section className="box">
        <div className="box-body detail" style={{ alignItems: "center" }}>
          <div style={{ width: 96, height: 96, border: "1px solid #DDD", display: "flex", alignItems: "center", justifyContent: "center", opacity: 0.5 }} aria-hidden="true">
            <CrateMark size={56} />
          </div>
          <div className="info">
            <h1>{t(s.name, lang)}</h1>
            <span className="muted">{t(s.type, lang)} · {t(s.city, lang)}, {t(s.country, lang)}</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <Link href={href(lang, "/join")} className="btn btn-navy">{d.contactNow}</Link>
          </div>
        </div>
      </section>
      <div className="row">
        <Box title={d.supplierInfo} style={{ flex: "1 1 300px" }}>
          <div className="box-body form">
            <p style={{ margin: 0, fontSize: 14 }}>{t(s.about, lang)}</p>
            <dl className="specs">
              <dt>{d.businessType}</dt><dd>{t(s.type, lang)}</dd>
              <dt>{d.mainProducts}</dt><dd>{t(s.products, lang)}</dd>
              <dt>{d.location}</dt><dd>{t(s.city, lang)}, {t(s.country, lang)}</dd>
            </dl>
            <p className="muted" style={{ margin: 0 }}>{d.inquiryNote}</p>
          </div>
        </Box>
        <Box title={d.productsBy} style={{ flex: "999 1 560px", minWidth: 0 }}>
          <div className="grid">
            {own.map((p) => (
              <ProductCard key={p.id} p={p} lang={lang} d={d} />
            ))}
          </div>
        </Box>
      </div>
    </>
  );
}
