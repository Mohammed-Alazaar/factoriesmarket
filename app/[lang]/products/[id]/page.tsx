import Link from "next/link";
import { notFound } from "next/navigation";
import Box from "@/components/Box";
import { ProductThumb } from "@/components/ProductCard";
import { getCategory, getProduct, getSupplier, products, t } from "@/lib/data";
import { getDict, href, locales, type Lang } from "@/lib/i18n";

export function generateStaticParams() {
  return locales.flatMap((lang) => products.map((p) => ({ lang, id: p.id })));
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang, id } = await params;
  const p = getProduct(id);
  return { title: p ? t(p.name, lang as Lang) : "Product" };
}

export default async function ProductPage({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang: l, id } = await params;
  const lang = l as Lang;
  const p = getProduct(id);
  if (!p) notFound();
  const d = getDict(lang);
  const s = getSupplier(p.supplierId)!;
  const cat = getCategory(p.category)!;

  return (
    <>
      <div className="crumbs">
        <Link href={href(lang, "/")}>{d.home}</Link> › <Link href={href(lang, "/products")}>{d.products}</Link> ›{" "}
        <Link href={href(lang, `/products?category=${cat.slug}`)}>{t(cat.name, lang)}</Link>
      </div>
      <div className="row">
        <Box title={d.productDetails} style={{ flex: "999 1 600px", minWidth: 0 }}>
          <div className="box-body detail">
            <div className="pic"><ProductThumb /></div>
            <div className="info">
              <h1>{t(p.name, lang)}</h1>
              <dl className="specs">
                <dt>{d.moq}</dt><dd>{t(p.moq, lang)}</dd>
                <dt>{d.category}</dt><dd>{t(cat.name, lang)}</dd>
                <dt>{d.origin}</dt><dd>{t(s.country, lang)}</dd>
                <dt>{d.supplier}</dt><dd><Link href={href(lang, `/suppliers/${s.id}`)}>{t(s.name, lang)}</Link></dd>
              </dl>
              <p style={{ margin: 0, fontSize: 14 }}>{t(p.description, lang)}</p>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <Link href={href(lang, "/join")} className="btn btn-navy">{d.sendInquiry}</Link>
                <Link href={href(lang, `/suppliers/${s.id}`)} className="btn btn-outline">{d.viewSupplier}</Link>
              </div>
              <p className="muted" style={{ margin: 0 }}>{d.inquiryNote}</p>
            </div>
          </div>
        </Box>
        <Box title={d.supplierInfo} style={{ flex: "1 1 280px" }}>
          <div className="box-body">
            <dl className="specs">
              <dt>{d.company}</dt><dd><Link href={href(lang, `/suppliers/${s.id}`)} style={{ fontWeight: "bold" }}>{t(s.name, lang)}</Link></dd>
              <dt>{d.businessType}</dt><dd>{t(s.type, lang)}</dd>
              <dt>{d.location}</dt><dd>{t(s.city, lang)}, {t(s.country, lang)}</dd>
              <dt>{d.mainProducts}</dt><dd>{t(s.products, lang)}</dd>
            </dl>
          </div>
        </Box>
      </div>
    </>
  );
}
