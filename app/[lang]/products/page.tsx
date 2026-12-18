import Link from "next/link";
import Box from "@/components/Box";
import CategoryList from "@/components/CategoryList";
import Filters from "@/components/Filters";
import ProductCard from "@/components/ProductCard";
import RelatedArticles from "@/components/RelatedArticles";
import { TrackView } from "@/components/Track";
import { getAccount } from "@/lib/account";
import { track } from "@/lib/analytics/server";
import Pager from "@/components/Pager";
import { findCategory, listProducts, PAGE_SIZE, pageOf, t } from "@/lib/db";
import { alternates, pageMeta } from "@/lib/site";
import { logSearch } from "@/lib/events";
import { getDict, href, tr, type Lang } from "@/lib/i18n";

export async function generateMetadata({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ category?: string; q?: string }> }) {
  const lang = (await params).lang as Lang;
  const sp = await searchParams;
  const f = sp.category ? await findCategory(sp.category) : null;
  const ar = lang === "ar";
  if (f) {
    const name = t(f.cat.name, lang);
    return {
      title: ar ? `${name} - موردون ومصانع للتوريد إلى الشرق الأوسط` : `${name} - Manufacturers & Suppliers for the Middle East`,
      description: ar ? `تصفح منتجات ${name} من مصانع وموردين من حول العالم يوردون إلى الشرق الأوسط والخليج. تواصل مباشرة واطلب عروض أسعار مجاناً.` : `Browse ${name} from manufacturers and suppliers worldwide that supply the Middle East and the Gulf. Contact them directly and request quotes for free.`,
      alternates: alternates(lang, `/products?category=${f.cat.slug}`),
      robots: sp.q ? { index: false } : undefined,
    };
  }
  return { ...pageMeta(lang, "/products", getDict(lang).products, tr(lang, "Browse products from manufacturers and suppliers worldwide that export to the Middle East and the Gulf. Contact suppliers directly for free.", "تصفح منتجات المصانع والموردين من حول العالم الذين يصدّرون إلى الشرق الأوسط والخليج، وتواصل معهم مباشرة مجاناً.")), robots: sp.q ? { index: false } : undefined };
}

type SP = { q?: string; category?: string; country?: string; type?: string; verified?: string; sort?: string; page?: string };

export default async function ProductsPage({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<SP> }) {
  const lang = (await params).lang as Lang;
  const sp = await searchParams;
  const { q = "", category } = sp;
  const d = getDict(lang);
  const found = category ? await findCategory(category) : null;
  const cat = found?.cat;
  const sector = found?.node ?? found?.parent ?? null;
  const needle = q.trim();
  const page = pageOf(sp.page);
  const rows = await listProducts({ q, category: cat?.slug, country: sp.country || undefined, businessType: sp.type || undefined, verified: sp.verified === "1", sort: sp.sort, offset: (page - 1) * PAGE_SIZE, limit: PAGE_SIZE + 1 });
  const hasNext = rows.length > PAGE_SIZE;
  const list = rows.slice(0, PAGE_SIZE);
  if (needle || cat) {
    const acc = await getAccount();
    await track(
      "search_performed",
      { search_type: "products", query_raw: needle, language: /[؀-ۿ]/.test(needle) ? "ar" : "en", filters: { category: cat?.slug ?? null, country: sp.country ?? null, verified: sp.verified === "1" }, result_count: list.length, is_zero_result: list.length === 0, locale: lang },
      acc?.userId,
    );
    if (needle) logSearch({ query: needle, lang, scope: "products", results: list.length, userId: acc?.userId, companyId: acc?.company?.id, filters: { category: cat?.slug ?? null, country: sp.country ?? null } });
  }

  const title = cat ? t(cat.name, lang) : d.allProducts;

  return (
    <>
      <div className="crumbs">
        <Link href={href(lang, "/")}>{d.home}</Link> › <Link href={href(lang, "/products")}>{d.products}</Link>
        {found?.parent && <> › <Link href={href(lang, `/products?category=${found.parent.slug}`)}>{t(found.parent.name, lang)}</Link></>}
        {cat && <> › {t(cat.name, lang)}</>}
      </div>
      {cat && !needle && <TrackView event="category_viewed" props={{ category_slug: cat.slug, depth: found?.parent ? 2 : 1 }} />}
      <div className="row">
        <Box title={d.allCategories} style={{ flex: "0 1 228px" }} className="sidecats">
          <CategoryList lang={lang} active={sector?.slug} />
        </Box>
        <Box as="h1" title={title} more={<span className="muted">{hasNext || page > 1 ? tr(lang, `Page ${page}`, `صفحة ${page}`) : `${list.length} ${d.results}`}</span>} style={{ flex: "999 1 600px", minWidth: 0 }}>
          {sector && sector.children.length > 0 && (
            <div className="subcats">
              <Link href={href(lang, `/products?category=${sector.slug}`)} className={cat?.slug === sector.slug ? "on" : undefined}>{tr(lang, "All", "الكل")}</Link>
              {sector.children.map((c) => (
                <Link key={c.slug} href={href(lang, `/products?category=${c.slug}`)} className={cat?.slug === c.slug ? "on" : undefined}>{t(c.name, lang)}</Link>
              ))}
            </div>
          )}
          <Filters lang={lang} action={href(lang, "/products")} values={sp} showSort />
          {needle && (
            <p className="muted" style={{ margin: 0, padding: "10px 12px", borderBottom: "1px solid #EEE" }}>
              {d.showingFor} “{q}”
            </p>
          )}
          {list.length ? (
            <div className="grid">
              {list.map((p) => (
                <ProductCard key={p.id} p={p} lang={lang} d={d} />
              ))}
            </div>
          ) : (
            <div className="box-body">
              <p style={{ marginTop: 0 }} className="muted">{d.noResults}</p>
              <p style={{ marginBottom: 0 }}>
                {tr(lang, "Can't find it? Post a buying request and let suppliers come to you.", "لم تجد ما تبحث عنه؟ انشر طلب شراء ودع الموردين يتواصلون معك.")}{" "}
                <Link className="btn-sm" href={`${href(lang, "/post-request")}${needle ? `?product=${encodeURIComponent(needle)}` : ""}`}>{d.postBuyingRequest}</Link>
              </p>
            </div>
          )}
          <Pager lang={lang} base={href(lang, "/products")} params={sp} page={page} hasNext={hasNext} />
        </Box>
      </div>
      {cat && <RelatedArticles lang={lang} categorySlug={cat.slug} />}
    </>
  );
}
