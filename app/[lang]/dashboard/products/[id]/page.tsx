import Link from "next/link";
import { smallImage } from "@/lib/images";
import { notFound } from "next/navigation";
import { deleteProductAction, deleteProductImageAction } from "@/app/dash-actions";
import Box from "@/components/Box";
import ProductForm from "@/components/ProductForm";
import Status from "@/components/Status";
import { href, tr, type Lang } from "@/lib/i18n";
import { productStatus } from "@/lib/labels";
import { db, isUuid, requireSeller } from "@/lib/session";
import PendingButton from "@/components/PendingButton";

export const metadata = { title: "Product" };

export default async function EditProduct({ params, searchParams }: { params: Promise<{ lang: string; id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { lang: l, id } = await params;
  const lang = l as Lang;
  const acc = await requireSeller(lang, `/dashboard/products/${id}`);
  const crumbs = (
    <div className="crumbs">
      <Link href={href(lang, "/dashboard")}>{tr(lang, "Dashboard", "لوحة التحكم")}</Link> › <Link href={href(lang, "/dashboard/products")}>{tr(lang, "My products", "منتجاتي")}</Link>
    </div>
  );
  if (id === "new") {
    return (
      <>
        {crumbs}
        <Box as="h1" title={tr(lang, "Add a product", "إضافة منتج")}>
          <div className="box-body"><ProductForm lang={lang} /></div>
        </Box>
      </>
    );
  }
  if (!isUuid(id)) notFound();
  const { data: p } = await db().from("products").select("*,category:categories(slug),product_media(id,url,position)").eq("id", id).eq("company_id", acc.company.id).maybeSingle();
  if (!p) notFound();
  const media = [...(p.product_media ?? [])].sort((a, b) => a.position - b.position);
  const saved = (await searchParams).saved;
  return (
    <>
      {crumbs}
      {saved && <p className="ok">{tr(lang, "Product saved.", "تم حفظ المنتج.")}</p>}
      <Box
        as="h1"
        title={<>{lang === "ar" ? p.title_ar || p.title_en : p.title_en || p.title_ar} <Status map={productStatus} value={p.status} lang={lang} /></>}
        more={p.status === "published" ? <Link href={href(lang, `/products/${p.id}`)}>{tr(lang, "View on site", "عرض في الموقع")}</Link> : undefined}
      >
        {media.length > 0 && (
          <div className="box-body gallery" style={{ borderBottom: "1px solid #EEE" }}>
            {media.map((m) => (
              <form key={m.id} action={deleteProductImageAction}>
                <img src={smallImage(m.url)} alt="" />
                <input type="hidden" name="lang" value={lang} />
                <input type="hidden" name="mediaId" value={m.id} />
                <input type="hidden" name="productId" value={p.id} />
                <PendingButton className="linkbtn danger" style={{ fontSize: 12 }}>{tr(lang, "Remove", "حذف")}</PendingButton>
              </form>
            ))}
          </div>
        )}
        <div className="box-body"><ProductForm lang={lang} product={p} categorySlug={p.category?.slug} /></div>
      </Box>
      <Box title={tr(lang, "Delete product", "حذف المنتج")}>
        <form action={deleteProductAction} className="box-body inline-form">
          <input type="hidden" name="lang" value={lang} />
          <input type="hidden" name="id" value={p.id} />
          <span className="muted">{tr(lang, "This removes the product and its photos. Conversations about it stay.", "سيتم حذف المنتج وصوره. تبقى المحادثات المتعلقة به.")}</span>
          <PendingButton className="btn-sm danger" style={{ borderColor: "#E3B5B5" }}>{tr(lang, "Delete", "حذف")}</PendingButton>
        </form>
      </Box>
    </>
  );
}
