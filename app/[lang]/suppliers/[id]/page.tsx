import Link from "next/link";
import { smallImage } from "@/lib/images";
import { notFound } from "next/navigation";
import Box from "@/components/Box";
import ContactForm from "@/components/ContactForm";
import { CrateMark } from "@/components/Logo";
import ProductCard from "@/components/ProductCard";
import ReportButton from "@/components/ReportButton";
import SaveButton from "@/components/SaveButton";
import { Verified } from "@/components/Status";
import { TrackView } from "@/components/Track";
import { getAccount } from "@/lib/account";
import { getSupplier, t } from "@/lib/db";
import { jsonLd, localPath, pageMeta, siteUrl } from "@/lib/site";
import { logEvent } from "@/lib/events";
import { getDict, href, tr, type Lang } from "@/lib/i18n";
import { employees, label, moneyRanges } from "@/lib/labels";
import GateNotice from "@/components/GateNotice";
import { buyerGate } from "@/lib/score";
import { createAdminClient, createClient } from "@/lib/supabase/server";

export async function generateMetadata({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang, id } = await params;
  const r = await getSupplier(id);
  if (!r) return { title: "Supplier" };
  const L = lang as Lang;
  const s = r.supplier;
  const place = [t(s.city, L), t(s.country, L)].filter(Boolean).join(", ");
  const title = `${t(s.name, L)}${t(s.type, L) ? ` - ${t(s.type, L)}` : ""}${place ? `, ${place}` : ""}`;
  const desc = (t(s.about, L) || `${t(s.name, L)}: ${t(s.products, L)}`).replace(/\s+/g, " ").slice(0, 160);
  return { ...pageMeta(L, `/suppliers/${id}`, title, desc, s.logo) };
}

const stars = (n: number) => "★".repeat(Math.round(n)) + "☆".repeat(5 - Math.round(n));

export default async function SupplierPage({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang: l, id } = await params;
  const lang = l as Lang;
  const r = await getSupplier(id);
  if (!r) notFound();
  const { supplier: s, products } = r;
  const d = getDict(lang);
  const acc = await getAccount();
  const loc = [t(s.city, lang), t(s.country, lang)].filter(Boolean).join(", ");
  const back = href(lang, `/suppliers/${id}`);

  // Extra profile details for real companies.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let extra: any = null;
  let gate: Awaited<ReturnType<typeof buyerGate>> | null = null;
  let contact: { website: string | null; phone: string | null; address: string | null } | null = null;
  {
    const sb = await createClient();
    const [c, cap, certs, markets, reviews] = await Promise.all([
      sb.from("companies").select("cover_url,revenue_range,export_share_pct,languages,video_url,verification_level").eq("id", id).maybeSingle(),
      sb.from("seller_capabilities").select("*").eq("company_id", id).maybeSingle(),
      sb.from("company_certifications").select("cert_type,issuer,verified").eq("company_id", id),
      sb.from("company_markets").select("country:countries(name_en,name_ar)").eq("company_id", id).eq("kind", "current_export"),
      sb.from("reviews").select("quality,communication,delivery,accuracy,body,seller_reply,created_at").eq("seller_company_id", id).eq("status", "published").order("created_at", { ascending: false }).limit(20),
    ]);
    // Contact details are read with the secret key, and only for members who completed the required profile.
    gate = acc?.company ? await buyerGate(acc.company.id, acc.company.kind, acc.userId) : null;
    const own = acc?.company?.id === id;
    if (own || acc?.isAdmin || gate?.ok) {
      const { data: ct } = await createAdminClient().from("companies").select("website,phone,address").eq("id", id).maybeSingle();
      contact = ct;
    }
    extra = { c: c.data, cap: cap.data, certs: certs.data ?? [], markets: markets.data ?? [], reviews: reviews.data ?? [] };
    logEvent("company_profile_viewed", { companyId: id, userId: acc?.userId, properties: { locale: lang } });
  }
  const reviews = extra?.reviews ?? [];
  const avg = reviews.length
    ? reviews.reduce((a: number, x: { quality: number; communication: number; delivery: number; accuracy: number }) => a + ((x.quality ?? 0) + (x.communication ?? 0) + (x.delivery ?? 0) + (x.accuracy ?? 0)) / 4, 0) / reviews.length
    : 0;
  const cap = extra?.cap;
  const caps = cap
    ? [cap.oem && "OEM", cap.odm && "ODM", cap.private_label && tr(lang, "Private label", "علامة خاصة"), cap.rnd_team && tr(lang, "R&D team", "فريق بحث وتطوير"), cap.qc_lab && tr(lang, "QC lab", "مختبر جودة")].filter(Boolean)
    : [];

  const ld = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: t(s.name, lang),
    url: `${siteUrl}${localPath(lang, `/suppliers/${s.id}`)}`,
    logo: s.logo || undefined,
    description: t(s.about, lang) || undefined,
    foundingDate: s.year ? String(s.year) : undefined,
    address: { "@type": "PostalAddress", addressLocality: t(s.city, lang) || undefined, addressCountry: s.countryCode || undefined },
    ...(reviews.length ? { aggregateRating: { "@type": "AggregateRating", ratingValue: avg.toFixed(1), reviewCount: reviews.length, bestRating: 5, worstRating: 1 } } : {}),
  };

  return (
    <>
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />}
      <TrackView event="company_profile_viewed" props={{ company_id: s.id }} />
      <div className="crumbs">
        <Link href={href(lang, "/")}>{d.home}</Link> › <Link href={href(lang, "/suppliers")}>{d.manufacturers}</Link> › {t(s.name, lang)}
      </div>
      <section className="box">
        <div className="box-body detail" style={{ alignItems: "center" }}>
          {s.logo ? (
            <img src={smallImage(s.logo)} alt={`${t(s.name, lang)} logo`} style={{ width: 96, height: 96, objectFit: "contain", border: "1px solid #DDD" }} />
          ) : (
            <div style={{ width: 96, height: 96, border: "1px solid #DDD", display: "flex", alignItems: "center", justifyContent: "center", opacity: 0.5 }} aria-hidden="true">
              <CrateMark size={56} />
            </div>
          )}
          <div className="info">
            <h1>
              {t(s.name, lang)}
              <Verified level={extra?.c?.verification_level} lang={lang} />
            </h1>
            <span className="muted">
              {[t(s.type, lang), loc, s.year ? `${tr(lang, "Since", "منذ")} ${s.year}` : "", s.employees ? `${label(employees, s.employees, lang)} ${tr(lang, "staff", "موظف")}` : ""].filter(Boolean).join(" · ")}
            </span>
            {reviews.length > 0 && <span><span className="stars">{stars(avg)}</span> {avg.toFixed(1)} ({reviews.length} {tr(lang, "reviews", "تقييم")})</span>}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <a href="#contact" className="btn btn-navy">{d.contactNow}</a>
            {<SaveButton lang={lang} type="company" id={s.id} back={back} />}
          </div>
        </div>
      </section>
      <div className="row">
        <div style={{ flex: "1 1 300px", display: "flex", flexDirection: "column", gap: 16 }}>
          <Box title={d.supplierInfo}>
            <div className="box-body form">
              {t(s.about, lang) && <p style={{ margin: 0, fontSize: 14, whiteSpace: "pre-line" }}>{t(s.about, lang)}</p>}
              <dl className="specs">
                <dt>{d.businessType}</dt><dd>{t(s.type, lang)}</dd>
                {t(s.products, lang) && (<><dt>{d.mainProducts}</dt><dd>{t(s.products, lang)}</dd></>)}
                {loc && (<><dt>{d.location}</dt><dd>{loc}</dd></>)}
                {s.year && (<><dt>{tr(lang, "Year founded", "سنة التأسيس")}</dt><dd>{s.year}</dd></>)}
                {s.employees && (<><dt>{tr(lang, "Employees", "الموظفون")}</dt><dd>{label(employees, s.employees, lang)}</dd></>)}
                {extra?.c?.revenue_range && (<><dt>{tr(lang, "Annual revenue", "الإيرادات السنوية")}</dt><dd>{label(moneyRanges, extra.c.revenue_range, lang)}</dd></>)}
                {extra?.c?.export_share_pct !== null && extra?.c?.export_share_pct !== undefined && (<><dt>{tr(lang, "Export share", "نسبة التصدير")}</dt><dd>{extra.c.export_share_pct}%</dd></>)}
                {extra?.markets?.length > 0 && (<><dt>{tr(lang, "Main markets", "الأسواق الرئيسية")}</dt><dd>{extra.markets.map((m: { country: { name_en: string; name_ar: string } }) => (lang === "ar" ? m.country?.name_ar : m.country?.name_en)).join(", ")}</dd></>)}
                {extra?.c?.languages?.length > 0 && (<><dt>{tr(lang, "Languages", "اللغات")}</dt><dd>{extra.c.languages.join(", ").toUpperCase()}</dd></>)}
                {contact?.website && (<><dt>{tr(lang, "Website", "الموقع")}</dt><dd dir="ltr"><a href={contact.website.startsWith("http") ? contact.website : `https://${contact.website}`} rel="nofollow noopener" target="_blank">{contact.website}</a></dd></>)}
                {contact?.phone && (<><dt>{tr(lang, "Phone", "الهاتف")}</dt><dd dir="ltr">{contact.phone}</dd></>)}
                {contact?.address && (<><dt>{tr(lang, "Address", "العنوان")}</dt><dd>{contact.address}</dd></>)}
              </dl>
              {!contact && <GateNotice lang={lang} signedIn={Boolean(acc)} gate={gate ?? (acc ? { ok: false, emailConfirmed: true, missing: [{ en: "Company profile", ar: "ملف الشركة" }] } : null)} back={back} what="details" />}
            </div>
          </Box>
          {cap && (
            <Box title={tr(lang, "Factory & capabilities", "المصنع والقدرات")}>
              <div className="box-body">
                <dl className="specs">
                  {cap.factory_area_m2 && (<><dt>{tr(lang, "Factory area", "مساحة المصنع")}</dt><dd>{Number(cap.factory_area_m2).toLocaleString("en-US")} m²</dd></>)}
                  {cap.production_lines && (<><dt>{tr(lang, "Production lines", "خطوط الإنتاج")}</dt><dd>{cap.production_lines}</dd></>)}
                  {cap.monthly_capacity_note && (<><dt>{tr(lang, "Capacity", "الطاقة الإنتاجية")}</dt><dd>{cap.monthly_capacity_note}</dd></>)}
                  {caps.length > 0 && (<><dt>{tr(lang, "Services", "الخدمات")}</dt><dd>{caps.join(", ")}</dd></>)}
                  {cap.sample_lead_days && (<><dt>{tr(lang, "Samples in", "العينات خلال")}</dt><dd>{cap.sample_lead_days} {tr(lang, "days", "يوم")}</dd></>)}
                  {cap.bulk_lead_days && (<><dt>{tr(lang, "Bulk orders in", "الطلبات الكبيرة خلال")}</dt><dd>{cap.bulk_lead_days} {tr(lang, "days", "يوم")}</dd></>)}
                  {cap.incoterms?.length > 0 && (<><dt>{tr(lang, "Delivery terms", "شروط التسليم")}</dt><dd>{cap.incoterms.join(", ")}</dd></>)}
                  {cap.payment_terms?.length > 0 && (<><dt>{tr(lang, "Payment", "الدفع")}</dt><dd>{cap.payment_terms.join(", ")}</dd></>)}
                  {cap.nearest_port && (<><dt>{tr(lang, "Nearest port", "أقرب ميناء")}</dt><dd>{cap.nearest_port}</dd></>)}
                  {cap.trade_shows?.length > 0 && (<><dt>{tr(lang, "Trade shows", "المعارض")}</dt><dd>{cap.trade_shows.join(", ")}</dd></>)}
                </dl>
              </div>
            </Box>
          )}
          {extra?.certs?.length > 0 && (
            <Box title={tr(lang, "Certificates", "الشهادات")}>
              <ul className="rfq">
                {extra.certs.map((c: { cert_type: string; issuer: string | null; verified: boolean }, i: number) => (
                  <li key={i}><strong>{c.cert_type}</strong>{c.issuer ? ` · ${c.issuer}` : ""} {c.verified && <span className="verified">✓</span>}</li>
                ))}
              </ul>
            </Box>
          )}
        </div>
        <div style={{ flex: "999 1 560px", minWidth: 0, display: "flex", flexDirection: "column", gap: 16 }}>
          {extra?.c?.cover_url && <img src={extra.c.cover_url} alt="" style={{ width: "100%", maxHeight: 320, objectFit: "cover", border: "1px solid #DDD" }} />}
          <Box title={`${d.productsBy} (${products.length})`}>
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
          {reviews.length > 0 && (
            <Box title={`${tr(lang, "Buyer reviews", "تقييمات المشترين")} (${reviews.length})`}>
              <ul className="rfq">
                {reviews.map((x: { quality: number; body: string | null; seller_reply: string | null; created_at: string }, i: number) => (
                  <li key={i}>
                    <span className="stars">{stars(x.quality ?? 0)}</span> <span className="muted">{x.created_at.slice(0, 10)}</span>
                    {x.body && <div style={{ whiteSpace: "pre-line" }}>{x.body}</div>}
                    {x.seller_reply && <div className="muted" style={{ marginTop: 4 }}>{tr(lang, "Supplier reply:", "رد المورد:")} {x.seller_reply}</div>}
                  </li>
                ))}
              </ul>
            </Box>
          )}
          <section className="box" id="contact">
            <div className="box-head"><h2>{tr(lang, "Contact this supplier", "تواصل مع هذا المورد")}</h2></div>
            <ContactForm lang={lang} sellerId={s.id} back={back} />
          </section>
          {<ReportButton lang={lang} targetType="company" targetId={s.id} />}
        </div>
      </div>
    </>
  );
}
