import Link from "next/link";
import { href, type Dict, type Lang } from "@/lib/i18n";

export default function SiteFooter({ lang, d }: { lang: Lang; d: Dict }) {
  const L = (p: string) => href(lang, p);
  return (
    <footer className="footer">
      <div className="wrap cols">
        <div>
          <strong>{d.forBuyers}</strong>
          <Link href={L("/products")}>{d.searchProducts}</Link>
          <Link href={L("/post-request")}>{d.postBuyingRequest}</Link>
          <Link href={L("/about")}>{d.buyerHelp}</Link>
        </div>
        <div>
          <strong>{d.forSuppliers}</strong>
          <Link href={`${L("/join")}?type=supplier`}>{d.joinFree}</Link>
          <Link href={L("/buying-requests")}>{d.buyingRequests}</Link>
          <Link href={L("/dashboard")}>{d.sellerDashboard}</Link>
        </div>
        <div>
          <strong>{d.companyCol}</strong>
          <Link href={L("/about")}>{d.aboutUs}</Link>
          <Link href={L("/about")}>{d.contactUs}</Link>
          <Link href={L("/articles")}>{lang === "ar" ? "المقالات" : "Articles"}</Link>
        </div>
        <div>
          <strong>{d.policies}</strong>
          <Link href={L("/terms")}>{d.terms}</Link>
          <Link href={L("/privacy")}>{d.privacy}</Link>
        </div>
      </div>
      <div className="copy">{d.copyright}</div>
    </footer>
  );
}
