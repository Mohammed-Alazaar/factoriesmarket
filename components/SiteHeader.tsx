import Link from "next/link";
import { signOutAction } from "@/app/actions";
import { getAccount } from "@/lib/account";
import { articleRole } from "@/lib/articles/server";
import { unreadMessages } from "@/lib/dashdata";
import { href, tr, type Dict, type Lang } from "@/lib/i18n";
import { CrateMark } from "./Logo";
import LangSwitch from "./LangSwitch";
import SearchBar from "./SearchBar";
import PendingButton from "@/components/PendingButton";

export default async function SiteHeader({ lang, d }: { lang: Lang; d: Dict }) {
  const base = lang === "en" ? "" : "/ar";
  const acc = await getAccount();
  const secret = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  // Both lookups at once, not one after the other.
  const [staffRole, unread] = await Promise.all([
    acc && secret ? articleRole(acc).catch(() => null) : null,
    acc?.company && secret ? unreadMessages(acc.company.id) : 0,
  ]);
  return (
    <>
      <div className="topbar">
        <div className="wrap">
          {acc ? (
            <span className="acct">
              <span>
                {d.hello}, {acc.fullName || acc.email}
              </span>
              <Link href={href(lang, "/dashboard")}>{tr(lang, "My Dashboard", "لوحة التحكم")}</Link>
              {acc.company && (
                <Link href={href(lang, "/dashboard/messages")}>
                  {tr(lang, "Messages", "الرسائل")}
                  {unread ? <> <span className="badge">{unread}</span></> : null}
                </Link>
              )}
              {acc.isAdmin && <Link href={href(lang, "/admin")}>{tr(lang, "Admin", "الإدارة")}</Link>}
              {staffRole && <Link href={href(lang, "/editorial")}>{tr(lang, "Articles desk", "إدارة المقالات")}</Link>}
              <span className="sep">|</span>
              <form action={signOutAction}>
                <input type="hidden" name="lang" value={lang} />
                <PendingButton type="submit" className="linkbtn">{d.signOut}</PendingButton>
              </form>
            </span>
          ) : (
            <>
              <span>{d.welcome}</span>
              <Link href={href(lang, "/sign-in")}>{d.signIn}</Link>
              <span className="sep">|</span>
              <Link href={href(lang, "/join")}>{d.joinFree}</Link>
            </>
          )}
          <nav aria-label="Top">
            <Link href={href(lang, "/buying-requests")}>{d.buyerCenter}</Link>
            <Link href={acc ? href(lang, "/dashboard") : `${href(lang, "/join")}?type=supplier`}>{d.supplierCenter}</Link>
            <Link href={href(lang, "/about")}>{d.help}</Link>
            <LangSwitch lang={lang} label={d.otherLang} />
          </nav>
        </div>
      </div>
      <header className="header">
        <div className="wrap">
          <Link href={href(lang, "/")} className="logo" aria-label="Tawreedy">
            <CrateMark />
            <span dir="ltr">Tawreedy</span>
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
          <Link href={href(lang, "/categories")} className="cats">
            ☰&#160;&#160;{d.allCategories}
          </Link>
          <Link href={href(lang, "/")}>{d.home}</Link>
          <Link href={href(lang, "/products")}>{d.products}</Link>
          <Link href={href(lang, "/suppliers")}>{d.manufacturers}</Link>
          <Link href={href(lang, "/buying-requests")}>{d.buyingRequests}</Link>
          <Link href={href(lang, "/suppliers")}>{d.verifiedSuppliers}</Link>
          <Link href={href(lang, "/articles")}>{tr(lang, "Articles", "المقالات")}</Link>
        </div>
      </nav>
    </>
  );
}
