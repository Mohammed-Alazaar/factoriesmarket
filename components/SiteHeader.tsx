import Link from "next/link";
import { href, type Dict, type Lang } from "@/lib/i18n";
import { CrateMark } from "./Logo";
import LangSwitch from "./LangSwitch";
import SearchBar from "./SearchBar";

export default function SiteHeader({ lang, d }: { lang: Lang; d: Dict }) {
  const base = lang === "en" ? "" : "/ar";
  return (
    <>
      <div className="topbar">
        <div className="wrap">
          <span>{d.welcome}</span>
          <Link href={href(lang, "/sign-in")}>{d.signIn}</Link>
          <span className="sep">|</span>
          <Link href={href(lang, "/join")}>{d.joinFree}</Link>
          <nav aria-label="Top">
            <Link href={href(lang, "/buying-requests")}>{d.buyerCenter}</Link>
            <Link href={href(lang, "/join")}>{d.supplierCenter}</Link>
            <Link href={href(lang, "/about")}>{d.help}</Link>
            <LangSwitch lang={lang} label={d.otherLang} />
          </nav>
        </div>
      </div>
      <div className="notice">{d.previewNotice}</div>
      <header className="header">
        <div className="wrap">
          <Link href={href(lang, "/")} className="logo" aria-label="Factories Market">
            <CrateMark />
            <span dir="ltr">Factories Market</span>
          </Link>
          <SearchBar
            base={base}
            labels={{
              searchIn: d.searchIn,
              products: d.products,
              suppliers: d.suppliers,
              buyingRequests: d.buyingRequests,
              placeholder: d.searchPlaceholder,
              search: d.search,
            }}
          />
          <Link href={href(lang, "/post-request")} className="btn-request">
            {d.postBuyingRequest}
          </Link>
        </div>
      </header>
      <nav className="mainnav" aria-label="Main">
        <div className="wrap">
          <Link href={href(lang, "/products")} className="cats">
            ☰&#160;&#160;{d.allCategories}
          </Link>
          <Link href={href(lang, "/")}>{d.home}</Link>
          <Link href={href(lang, "/products")}>{d.products}</Link>
          <Link href={href(lang, "/suppliers")}>{d.manufacturers}</Link>
          <Link href={href(lang, "/buying-requests")}>{d.buyingRequests}</Link>
          <Link href={href(lang, "/suppliers")}>{d.verifiedSuppliers}</Link>
        </div>
      </nav>
    </>
  );
}
