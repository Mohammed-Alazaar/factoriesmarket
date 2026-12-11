import Link from "next/link";
import Box from "@/components/Box";
import CategoryList from "@/components/CategoryList";
import ProductCard from "@/components/ProductCard";
import { TrackView } from "@/components/Track";
import { getAccount } from "@/lib/account";
import { track } from "@/lib/analytics/server";
import { getCategories, listProducts, t } from "@/lib/db";
import { getDict, href, type Lang } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  return { title: getDict((await params).lang as Lang).products };
}

export default async function ProductsPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const lang = (await params).lang as Lang;
  const { q = "", category } = await searchParams;
  const d = getDict(lang);
  const cat = category ? (await getCategories()).find((c) => c.slug === category) : undefined;
  const needle = q.trim();
  const list = await listProducts({ q, category: cat?.slug });
  if (needle || cat) {
    const acc = await getAccount();
    await track(
      "search_performed",
      { search_type: "products", query_raw: needle, language: /[\u0600-\u06ff]/.test(needle) ? "ar" : "en", filters: { category: cat?.slug ?? null }, result_count: list.length, is_zero_result: list.length === 0, locale: lang },
      acc?.userId,
    );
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
            <p className="box-body muted" style={{ margin: 0 }}>{d.noResults}</p>
          )}
        </Box>
      </div>
    </>
  );
}
