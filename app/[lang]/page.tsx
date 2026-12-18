import Link from "next/link";
import Box from "@/components/Box";
import CategoryList from "@/components/CategoryList";
import ProductCard from "@/components/ProductCard";
import { TrackLink } from "@/components/Track";
import { listProducts, listRfqs, listSuppliers, t } from "@/lib/db";
import { getDict, href, tr, type Lang } from "@/lib/i18n";
import { alternates, jsonLd, siteUrl } from "@/lib/site";
import PendingButton from "@/components/PendingButton";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  return { alternates: alternates((await params).lang as Lang, "/") };
}

export default async function Home({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  const d = getDict(lang);
  const L = (p: string) => href(lang, p);
  const [products, suppliers, buyingRequests] = await Promise.all([listProducts({ limit: 6 }), listSuppliers({ limit: 5 }), listRfqs({ limit: 6 })]);

  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": `${siteUrl}/#org`, name: "Tawreedy", alternateName: "توريدي", url: siteUrl, logo: `${siteUrl}/logo.png`, description: "Global B2B marketplace connecting manufacturers and suppliers worldwide with business buyers in the Middle East.", areaServed: ["Worldwide", "Middle East"] },
      {
        "@type": "WebSite", name: lang === "ar" ? "توريدي" : "Tawreedy", alternateName: lang === "ar" ? "Tawreedy" : "توريدي", url: siteUrl + (lang === "ar" ? "/ar" : ""), inLanguage: lang,
        publisher: { "@id": `${siteUrl}/#org` },
        potentialAction: { "@type": "SearchAction", target: `${siteUrl}${lang === "ar" ? "/ar" : ""}/products?q={search_term_string}`, "query-input": "required name=search_term_string" },
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />
      <div className="hero">
        <CategoryList lang={lang} limit={11} />
        <div className="banner">
          <h2>{d.bannerTitle}</h2>
          <p>{d.bannerText}</p>
          <div className="actions">
            <Link className="a1" href={L("/products")}>{d.bannerBuyers}</Link>
            <Link className="a2" href={`${L("/join")}?type=supplier`}>{d.bannerSuppliers}</Link>
          </div>
          <span className="crates" aria-hidden="true">
            <svg width="180" height="180" viewBox="0 0 64 64">
              <circle cx="32" cy="32" r="27" fill="none" stroke="#fff" strokeWidth="2" />
              <path d="M5 26Q32 15 59 26V33Q32 22 5 33Z" fill="#fff" />
              <rect x="27" y="23" width="10" height="36" fill="#fff" />
              <path d="M6 46Q32 37 58 46V49Q32 40 6 49Z" fill="#fff" />
            </svg>
          </span>
        </div>
        <div className="side">
          <div className="box box-body form">
            <strong style={{ fontSize: 14 }}>{d.welcomeBox}</strong>
            <Link href={L("/sign-in")} className="btn btn-navy">{d.signIn}</Link>
            <Link href={L("/join")} className="btn btn-outline">{d.joinFree}</Link>
          </div>
          <div className="box box-body" style={{ flex: 1 }}>
            <form className="form" action={L("/post-request")} method="get">
              <strong style={{ fontSize: 14 }}>{d.postRequestTitle}</strong>
              <label>
                {d.productName}
                <input type="text" name="product" required />
              </label>
              <label>
                {d.quantity}
                <input type="number" name="quantity" min="1" />
              </label>
              <PendingButton type="submit" className="btn btn-orange">{d.submitRequest}</PendingButton>
            </form>
          </div>
        </div>
      </div>

      <section className="box suppliers-cta">
        <div className="box-body">
          <div>
            <h2>{lang === "ar" ? "هل تورّد إلى الشرق الأوسط؟" : "Supplying the Middle East?"}</h2>
            <p>
              {lang === "ar"
                ? "سواء كان مصنعك في الصين أو تركيا أو الهند أو أوروبا أو أي دولة أخرى، أضف شركتك ومنتجاتك مجاناً واستقبل طلبات الشراء من الشركات في السعودية والإمارات والخليج والأردن والعراق ومصر."
                : "Whether your factory is in China, Turkey, India, Europe or anywhere else, list your company and products free and receive buying requests from businesses in Saudi Arabia, the UAE, the Gulf, Jordan, Iraq and Egypt."}
            </p>
          </div>
          <Link className="btn btn-navy" href={`${L("/join")}?type=supplier`}>{d.bannerSuppliers}</Link>
        </div>
      </section>

      <Box title={d.newProducts} more={<Link href={L("/products")}>{d.more}</Link>}>
        {products.length ? (
          <div className="grid">
            {products.map((p) => (
              <ProductCard key={p.id} p={p} lang={lang} d={d} />
            ))}
          </div>
        ) : (
          <p className="empty">
            {tr(lang, "New products appear here as suppliers list them.", "تظهر المنتجات الجديدة هنا عندما يضيفها الموردون.")} <Link href={`${L("/join")}?type=supplier`}>{d.bannerSuppliers}</Link>
          </p>
        )}
      </Box>

      <div className="row">
        <Box title={d.featuredManufacturers} more={<Link href={L("/suppliers")}>{d.more}</Link>} style={{ flex: "999 1 600px", minWidth: 0 }}>
          {!suppliers.length && <p className="empty">{tr(lang, "Suppliers appear here as they join.", "يظهر الموردون هنا عند انضمامهم.")} <Link href={L("/join")}>{d.joinFree}</Link></p>}
          <div className="tablewrap" hidden={!suppliers.length}>
            <table className="stack">
              <thead>
                <tr>
                  <th scope="col">{d.company}</th>
                  <th scope="col">{d.mainProducts}</th>
                  <th scope="col">{d.location}</th>
                  <th scope="col"><span className="sr">{d.contactNow}</span></th>
                </tr>
              </thead>
              <tbody>
                {suppliers.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <Link href={L(`/suppliers/${s.id}`)} style={{ fontWeight: "bold" }}>{t(s.name, lang)}</Link>
                      <div className="muted" style={{ marginTop: 2 }}>{t(s.type, lang)}</div>
                    </td>
                    <td>{t(s.products, lang)}</td>
                    <td className="nowrap">{[t(s.city, lang), t(s.country, lang)].filter(Boolean).join(", ")}</td>
                    <td className="end"><TrackLink href={L(`/suppliers/${s.id}`)} event="contact_reveal_clicked" props={{ company_id: s.id, button: "home_table", gated: false }} className="btn-sm">{d.contactNow}</TrackLink></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Box>
        <Box title={d.latestRequests} more={<Link href={L("/buying-requests")}>{d.more}</Link>} style={{ flex: "1 1 320px" }}>
          {!buyingRequests.length && <p className="empty">{tr(lang, "No open buying requests yet.", "لا توجد طلبات شراء مفتوحة بعد.")} <Link href={L("/post-request")}>{d.postBuyingRequest}</Link></p>}
          <ul className="rfq">
            {buyingRequests.map((r) => (
              <li key={r.id}>
                <Link href={L(`/buying-requests/${r.id}`)}>{t(r.what, lang)}</Link>
                <div className="muted" style={{ marginTop: 3 }}>
                  {t(r.qty, lang)} · {t(r.country, lang)} · {t(r.date, lang)}
                </div>
              </li>
            ))}
          </ul>
        </Box>
      </div>
    </>
  );
}
