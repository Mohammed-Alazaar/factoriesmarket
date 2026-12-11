import Link from "next/link";
import Box from "@/components/Box";
import CategoryList from "@/components/CategoryList";
import ProductCard from "@/components/ProductCard";
import { getCategory, getSupplier, products, t } from "@/lib/data";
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
  const cat = category ? getCategory(category) : undefined;
  const needle = q.trim().toLowerCase();

  const list = products.filter((p) => {
    if (cat && p.category !== cat.slug) return false;
    if (!needle) return true;
    const s = getSupplier(p.supplierId);
    const hay = [p.name.en, p.name.ar, p.description.en, p.description.ar, s?.name.en, s?.name.ar, s?.country.en, s?.country.ar]
      .join(" ")
      .toLowerCase();
    return hay.includes(needle);
  });

  const title = cat ? t(cat.name, lang) : d.allProducts;

  return (
    <>
      <div className="crumbs">
        <Link href={href(lang, "/")}>{d.home}</Link> › <Link href={href(lang, "/products")}>{d.products}</Link>
        {cat && <> › {t(cat.name, lang)}</>}
      </div>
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
