import Link from "next/link";
import { pageMeta } from "@/lib/site";
import Box from "@/components/Box";
import { getDict, href, tr, type Lang } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  return pageMeta(lang, "/about", getDict(lang).aboutUs, tr(lang, "About Tawreedy, a free global B2B marketplace for manufacturers and suppliers worldwide who supply buyers in the Middle East.", "عن توريدي، منصة B2B عالمية مجانية للمصانع والموردين من حول العالم الذين يوردون للمشترين في الشرق الأوسط."));
}

export default async function AboutPage({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  const d = getDict(lang);
  return (
    <>
      <div className="crumbs">
        <Link href={href(lang, "/")}>{d.home}</Link> › {d.aboutUs}
      </div>
      <Box as="h1" title={d.aboutTitle}>
        <div className="box-body prose">
          <p>{d.aboutP1}</p>
          <p>{d.aboutP2}</p>
          <p>{d.aboutP3}</p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 6 }}>
            <Link href={href(lang, "/products")} className="btn btn-navy">{d.searchProducts}</Link>
            <Link href={`${href(lang, "/join")}?type=supplier`} className="btn btn-outline">{d.bannerSuppliers}</Link>
          </div>
        </div>
      </Box>
    </>
  );
}
