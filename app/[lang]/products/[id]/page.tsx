import Link from "next/link";
import { notFound } from "next/navigation";
import Box from "@/components/Box";
import { ProductThumb, SampleTag } from "@/components/ProductCard";
import { TrackLink, TrackView } from "@/components/Track";
import { getAccount } from "@/lib/account";
import { getCategories, getProduct, t } from "@/lib/db";
import { getDict, href, type Lang } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang, id } = await params;
  const p = await getProduct(id);
  return { title: p ? t(p.name, lang as Lang) : "Product" };
}

export default async function ProductPage({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang: l, id } = await params;
  const lang = l as Lang;
  const p = await getProduct(id);
  if (!p) notFound();
  const d = getDict(lang);
  const s = p.supplier;
  const cat = (await getCategories()).find((c) => c.slug === p.categorySlug);
  const acc = await getAccount();

  return (
    <>
      <TrackView event="product_viewed" props={{ product_id: p.id, seller_id: s?.id ?? null, category_slug: p.categorySlug, is_sample: p.sample }} />
      <div className="crumbs">
        <Link href={href(lang, "/")}>{d.home}</Link> › <Link href={href(lang, "/products")}>{d.products}</Link>
        {cat && (
          <>
            {" › "}
            <Link href={href(lang, `/products?category=${cat.slug}`)}>{t(cat.name, lang)}</Link>
          </>
        )}
      </div>
      <div className="row">
        <Box title={d.productDetails} style={{ flex: "999 1 600px", minWidth: 0 }}>
          <div className="box-body detail">
            <div className="pic"><ProductThumb /></div>
            <div className="info">
              <h1>
                {t(p.name, lang)}
                <SampleTag show={p.sample} d={d} />
              </h1>
              <dl className="specs">
                {t(p.moq, lang) && (<><dt>{d.moq}</dt><dd>{t(p.moq, lang)}</dd></>)}
                {cat && (<><dt>{d.category}</dt><dd>{t(cat.name, lang)}</dd></>)}
                {s && t(s.country, lang) && (<><dt>{d.origin}</dt><dd>{t(s.country, lang)}</dd></>)}
                {s && (<><dt>{d.supplier}</dt><dd><Link href={href(lang, `/suppliers/${s.id}`)}>{t(s.name, lang)}</Link></dd></>)}
              </dl>
              {t(p.description, lang) && <p style={{ margin: 0, fontSize: 14, whiteSpace: "pre-line" }}>{t(p.description, lang)}</p>}
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <TrackLink href={href(lang, acc ? "/account" : "/join")} event="contact_reveal_clicked" props={{ company_id: s?.id ?? null, product_id: p.id, gated: !acc, button: "send_inquiry" }} className="btn btn-navy">{d.sendInquiry}</TrackLink>
                {s && <Link href={href(lang, `/suppliers/${s.id}`)} className="btn btn-outline">{d.viewSupplier}</Link>}
              </div>
              <p className="muted" style={{ margin: 0 }}>{d.inquiryNote}</p>
            </div>
          </div>
        </Box>
        {s && (
          <Box title={d.supplierInfo} style={{ flex: "1 1 280px" }}>
            <div className="box-body">
              <dl className="specs">
                <dt>{d.company}</dt><dd><Link href={href(lang, `/suppliers/${s.id}`)} style={{ fontWeight: "bold" }}>{t(s.name, lang)}</Link></dd>
                <dt>{d.location}</dt><dd>{[t(s.city, lang), t(s.country, lang)].filter(Boolean).join(", ")}</dd>
              </dl>
            </div>
          </Box>
        )}
      </div>
    </>
  );
}
