import Link from "next/link";
import { smallImage } from "@/lib/images";
import { setProductStatusAction } from "@/app/dash-actions";
import Box from "@/components/Box";
import Status from "@/components/Status";
import { fmtDate, money, productTitle } from "@/lib/dashdata";
import { href, tr, type Lang } from "@/lib/i18n";
import { productStatus } from "@/lib/labels";
import { db, requireSeller } from "@/lib/session";
import PendingButton from "@/components/PendingButton";

export const metadata = { title: "My products" };

export default async function MyProducts({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  const acc = await requireSeller(lang, "/dashboard/products");
  const { data } = await db()
    .from("products")
    .select("id,title_en,title_ar,status,price_min,price_max,currency,moq,moq_unit,updated_at,product_media(url,position),category:categories(name_en,name_ar)")
    .eq("company_id", acc.company.id)
    .order("updated_at", { ascending: false });
  const rows = data ?? [];
  return (
    <Box as="h1" title={`${tr(lang, "My products", "منتجاتي")} (${rows.length})`} more={<Link className="btn btn-orange" style={{ minHeight: 32 }} href={href(lang, "/dashboard/products/new")}>+ {tr(lang, "Add product", "إضافة منتج")}</Link>}>
      {rows.length ? (
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th style={{ width: 64 }}></th>
                <th>{tr(lang, "Product", "المنتج")}</th>
                <th>{tr(lang, "Price", "السعر")}</th>
                <th>{tr(lang, "Status", "الحالة")}</th>
                <th>{tr(lang, "Updated", "آخر تحديث")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {rows.map((p: any) => {
                const img = [...(p.product_media ?? [])].sort((a, b) => a.position - b.position)[0]?.url;
                return (
                  <tr key={p.id}>
                    <td>{img ? <img src={smallImage(img)} alt="" className="logo-sm" /> : <div className="logo-sm" />}</td>
                    <td>
                      <Link href={href(lang, `/dashboard/products/${p.id}`)} style={{ fontWeight: "bold" }}>{productTitle(p, lang) || "—"}</Link>
                      <div className="muted">{lang === "ar" ? p.category?.name_ar : p.category?.name_en}</div>
                    </td>
                    <td className="nowrap">{p.price_min !== null ? `${money(p.price_min, null).trim()}${p.price_max && p.price_max !== p.price_min ? ` - ${money(p.price_max, p.currency)}` : ` ${p.currency}`}` : tr(lang, "On request", "عند الطلب")}</td>
                    <td><Status map={productStatus} value={p.status} lang={lang} /></td>
                    <td className="nowrap muted">{fmtDate(p.updated_at, lang)}</td>
                    <td className="end nowrap">
                      <form action={setProductStatusAction} className="inline-form" style={{ justifyContent: "flex-end" }}>
                        <input type="hidden" name="lang" value={lang} />
                        <input type="hidden" name="id" value={p.id} />
                        {p.status === "published" ? (
                          <PendingButton className="btn-sm" name="status" value="unpublished">{tr(lang, "Hide", "إخفاء")}</PendingButton>
                        ) : p.status === "unpublished" || p.status === "draft" ? (
                          <PendingButton className="btn-sm" name="status" value="published">{tr(lang, "Publish", "نشر")}</PendingButton>
                        ) : null}
                        <Link className="btn-sm" href={href(lang, `/dashboard/products/${p.id}`)}>{tr(lang, "Edit", "تعديل")}</Link>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">{tr(lang, "You have no products yet. Add your first product so buyers can find you.", "لا توجد منتجات بعد. أضف أول منتج ليجدك المشترون.")}</p>
      )}
    </Box>
  );
}
