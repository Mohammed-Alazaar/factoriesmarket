import Link from "next/link";
import Box from "@/components/Box";
import CategoryList from "@/components/CategoryList";
import Filters from "@/components/Filters";
import ProductCard from "@/components/ProductCard";
import { TrackView } from "@/components/Track";
import { getAccount } from "@/lib/account";
import { track } from "@/lib/analytics/server";
import { getCategories, listProducts, t } from "@/lib/db";
import { logSearch } from "@/lib/events";
import { getDict, href, tr, type Lang } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  return { title: getDict((await params).lang as Lang).products };
}

type SP = { q?: string; category?: string; country?: string; type?: string; verified?: string; sort?: string };

export default async function ProductsPage({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<SP> }) {
  const lang = (await params).lang as Lang;
  const sp = await searchParams;
  const { q = "", category } = sp;
  const d = getDict(lang);
  const cat = category ? (await getCategories()).find((c) => c.slug === category) : undefined;
  const needle = q.trim();
  const list = await listProducts({ q, category: cat?.slug, country: sp.country || undefined, businessType: sp.type || undefined, verified: sp.verified === "1", sort: sp.sort });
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
        {cat && <> › {t(cat.name, lang)}</>}
      </div>
      {cat && !needle && <TrackView event="category_viewed" props={{ category_slug: cat.slug, depth: 1 }} />}
      <div className="row">
        <Box title={d.allCategories} style={{ flex: "0 1 228px" }}>
          <CategoryList lang={lang} active={cat?.slug} />
        </Box>
        <Box as="h1" title={title} more={<span className="muted">{list.length} {d.results}</span>} style={{ flex: "999 1 600px", minWidth: 0 }}>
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
        </Box>
      </div>
    </>
  );
}
