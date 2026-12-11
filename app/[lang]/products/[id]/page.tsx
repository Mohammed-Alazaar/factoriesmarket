import Link from "next/link";
import { notFound } from "next/navigation";
import Box from "@/components/Box";
import ContactForm from "@/components/ContactForm";
import ProductCard, { ProductThumb, SampleTag } from "@/components/ProductCard";
import ReportButton from "@/components/ReportButton";
import SaveButton from "@/components/SaveButton";
import { TrackView } from "@/components/Track";
import { getAccount } from "@/lib/account";
import { findCategory, getProduct, listProducts, t, units } from "@/lib/db";
import { jsonLd, localPath, noIndex, pageMeta, siteUrl } from "@/lib/site";
import { logEvent } from "@/lib/events";
import { getDict, href, tr, type Lang } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang, id } = await params;
  const p = await getProduct(id);
  if (!p) return { title: "Product" };
  const L = lang as Lang;
  const where = p.supplier ? ` - ${t(p.supplier.name, L)}, ${t(p.supplier.country, L)}` : "";
  const desc = (t(p.description, L) || `${t(p.name, L)}${where}. MOQ: ${t(p.moq, L)}. ${t(p.price, L)}`).replace(/\s+/g, " ").slice(0, 160);
  return { ...pageMeta(L, `/products/${id}`, `${t(p.name, L)}${where}`, desc, p.image), ...(p.sample ? noIndex : {}) };
}

export default async function ProductPage({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang: l, id } = await params;
  const lang = l as Lang;
  const p = await getProduct(id);
  if (!p) notFound();
  const d = getDict(lang);
  const s = p.supplier;
  const found = await findCategory(p.categorySlug);
  const cat = found?.cat;
  const acc = await getAccount();
  const back = href(lang, `/products/${id}`);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let row: any = null;
  let media: { url: string }[] = [];
  if (!p.sample) {
    const sb = await createClient();
    const { data } = await sb.from("products").select("price_min,price_max,currency,price_basis,lead_time_days,monthly_capacity,capacity_unit,sample_available,certifications,customization,product_media(url,position)").eq("id", id).maybeSingle();
    row = data;
    media = [...(data?.product_media ?? [])].sort((a, b) => a.position - b.position);
    logEvent("product_viewed", { companyId: s?.id, userId: acc?.userId, properties: { product_id: id, locale: lang } });
  }
  const more = s && !p.sample ? (await listProducts({ limit: 60 })).filter((x) => x.supplier?.id === s.id && x.id !== p.id).slice(0, 6) : [];
  const unitName = (u: string | null) => (u && units[u] ? units[u][lang] : u ?? "");
  const customLabels: Record<string, [string, string]> = {
    logo: ["Custom logo", "شعار مخصص"],
    packaging: ["Custom packaging", "تغليف مخصص"],
    size: ["Custom size", "مقاس مخصص"],
    colour: ["Custom colour", "لون مخصص"],
    formula: ["Custom formula", "تركيبة مخصصة"],
  };

  const ld = p.sample ? null : {
    "@context": "https://schema.org",
    "@type": "Product",
    name: t(p.name, lang),
    description: t(p.description, lang) || undefined,
    image: media.length ? media.map((m) => m.url) : undefined,
    category: cat ? t(cat.name, lang) : undefined,
    url: `${siteUrl}${localPath(lang, `/products/${p.id}`)}`,
    brand: s ? { "@type": "Brand", name: t(s.name, lang) } : undefined,
    ...(row?.price_min != null ? { offers: { "@type": "AggregateOffer", priceCurrency: row?.currency ?? "USD", lowPrice: row.price_min, highPrice: row.price_max ?? row.price_min, availability: "https://schema.org/InStock", seller: s ? { "@type": "Organization", name: t(s.name, lang) } : undefined } } : {}),
  };

  return (
    <>
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />}
      <TrackView event="product_viewed" props={{ product_id: p.id, seller_id: s?.id ?? null, category_slug: p.categorySlug, is_sample: p.sample }} />
      <div className="crumbs">
        <Link href={href(lang, "/")}>{d.home}</Link> › <Link href={href(lang, "/products")}>{d.products}</Link>
        {found?.parent && <> › <Link href={href(lang, `/products?category=${found.parent.slug}`)}>{t(found.parent.name, lang)}</Link></>}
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
            <div className="pic">
              {media.length ? (
                <>
                  <img src={media[0].url} alt={t(p.name, lang)} className="mainpic" />
                  {media.length > 1 && (
                    <div className="gallery" style={{ marginTop: 8 }}>
                      {media.slice(1).map((m) => (
                        <a key={m.url} href={m.url} target="_blank" rel="noopener"><img src={m.url} alt={t(p.name, lang)} loading="lazy" /></a>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <ProductThumb />
              )}
            </div>
            <div className="info">
              <h1>
                {t(p.name, lang)}
                <SampleTag show={p.sample} d={d} />
              </h1>
              {t(p.price, lang) && (
                <div style={{ fontSize: 18, fontWeight: "bold", color: "#222" }}>
                  {t(p.price, lang)} {row?.price_basis && <span className="muted" style={{ fontSize: 13, fontWeight: "normal" }}>({row.price_basis})</span>}
                </div>
              )}
              <dl className="specs">
                {t(p.moq, lang) && (<><dt>{d.moq}</dt><dd>{t(p.moq, lang)}</dd></>)}
                {row?.lead_time_days && (<><dt>{tr(lang, "Lead time", "مدة التسليم")}</dt><dd>{row.lead_time_days} {tr(lang, "days", "يوم")}</dd></>)}
                {row?.monthly_capacity && (<><dt>{tr(lang, "Supply ability", "القدرة التوريدية")}</dt><dd>{Number(row.monthly_capacity).toLocaleString("en-US")} {unitName(row.capacity_unit)} / {tr(lang, "month", "شهر")}</dd></>)}
                {row?.sample_available && (<><dt>{tr(lang, "Samples", "العينات")}</dt><dd>{tr(lang, "Available", "متوفرة")}</dd></>)}
                {row?.certifications?.length > 0 && (<><dt>{tr(lang, "Certifications", "الشهادات")}</dt><dd>{row.certifications.join(", ")}</dd></>)}
                {row?.customization?.length > 0 && (<><dt>{tr(lang, "Customization", "التخصيص")}</dt><dd>{row.customization.map((c: string) => customLabels[c]?.[lang === "ar" ? 1 : 0] ?? c).join(", ")}</dd></>)}
                {cat && (<><dt>{d.category}</dt><dd>{t(cat.name, lang)}</dd></>)}
                {s && t(s.country, lang) && (<><dt>{d.origin}</dt><dd>{t(s.country, lang)}</dd></>)}
                {s && (<><dt>{d.supplier}</dt><dd><Link href={href(lang, `/suppliers/${s.id}`)}>{t(s.name, lang)}</Link></dd></>)}
              </dl>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <a href="#contact" className="btn btn-orange">{d.sendInquiry}</a>
                {!p.sample && <SaveButton lang={lang} type="product" id={p.id} back={back} />}
                {s && <Link href={href(lang, `/suppliers/${s.id}`)} className="btn btn-outline">{d.viewSupplier}</Link>}
              </div>
            </div>
          </div>
          {t(p.description, lang) && (
            <div className="box-body prose" style={{ borderTop: "1px solid #EEE" }}>
              <h2 style={{ fontSize: 15, marginBottom: 8 }}>{tr(lang, "Description", "الوصف")}</h2>
              <p style={{ whiteSpace: "pre-line" }}>{t(p.description, lang)}</p>
            </div>
          )}
        </Box>
        <div style={{ flex: "1 1 280px", display: "flex", flexDirection: "column", gap: 16 }}>
          {s && (
            <Box title={d.supplierInfo}>
              <div className="box-body">
                <dl className="specs">
                  <dt>{d.company}</dt>
                  <dd>
                    <Link href={href(lang, `/suppliers/${s.id}`)} style={{ fontWeight: "bold" }}>{t(s.name, lang)}</Link>{" "}
                    {s.verified && <span className="verified">✓ {tr(lang, "Verified", "موثق")}</span>}
                  </dd>
                  <dt>{d.businessType}</dt><dd>{t(s.type, lang)}</dd>
                  <dt>{d.location}</dt><dd>{[t(s.city, lang), t(s.country, lang)].filter(Boolean).join(", ")}</dd>
                </dl>
              </div>
            </Box>
          )}
          <section className="box" id="contact">
            <div className="box-head"><h2>{tr(lang, "Send an inquiry", "أرسل استفساراً")}</h2></div>
            {p.sample || !s ? (
              <p className="empty">{tr(lang, "This is a sample listing.", "هذه قائمة نموذجية.")}</p>
            ) : (
              <ContactForm lang={lang} sellerId={s.id} productId={p.id} back={back} productName={t(p.name, lang)} />
            )}
          </section>
          {!p.sample && <ReportButton lang={lang} targetType="product" targetId={p.id} />}
        </div>
      </div>
      {more.length > 0 && (
        <Box title={d.productsBy}>
          <div className="grid">
            {more.map((x) => <ProductCard key={x.id} p={x} lang={lang} d={d} />)}
          </div>
        </Box>
      )}
    </>
  );
}
