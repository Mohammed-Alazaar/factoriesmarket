import Link from "next/link";
import { toggleSaveAction } from "@/app/dash-actions";
import Box from "@/components/Box";
import { companyName, productTitle } from "@/lib/dashdata";
import { getDict, href, tr, type Lang } from "@/lib/i18n";
import { db, requireAccount } from "@/lib/session";
import PendingButton from "@/components/PendingButton";

export const metadata = { title: "Saved items" };

export default async function Saved({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  const d = getDict(lang);
  const acc = await requireAccount(lang, "/dashboard/saved");
  const sb = db();
  const { data: items } = await sb.from("saved_items").select("item_type,item_id,created_at").eq("user_id", acc.userId).order("created_at", { ascending: false });
  const ids = (t: string) => (items ?? []).filter((i) => i.item_type === t).map((i) => i.item_id);
  const [p, c, r] = await Promise.all([
    ids("product").length ? sb.from("products").select("id,title_en,title_ar,status,company:companies(trade_name_en,trade_name_ar,legal_name)").in("id", ids("product")) : Promise.resolve({ data: [] }),
    ids("company").length ? sb.from("companies").select("id,trade_name_en,trade_name_ar,legal_name,country_code,city").in("id", ids("company")) : Promise.resolve({ data: [] }),
    ids("rfq").length ? sb.from("rfqs").select("id,title,quantity,unit,status").in("id", ids("rfq")) : Promise.resolve({ data: [] }),
  ]);
  const h = (x: string) => href(lang, x);
  const remove = (type: string, id: string) => (
    <form action={toggleSaveAction} className="inline">
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="saved" value="1" />
      <PendingButton className="linkbtn muted" style={{ fontSize: 12 }}>{tr(lang, "Remove", "إزالة")}</PendingButton>
    </form>
  );
  const empty = <p className="empty">{tr(lang, "Nothing saved yet. Use the Save button on products, suppliers and buying requests.", "لا شيء محفوظ بعد. استخدم زر الحفظ في المنتجات والموردين وطلبات الشراء.")}</p>;
  return (
    <>
      <Box as="h1" title={`${tr(lang, "Saved products", "المنتجات المحفوظة")} (${(p.data ?? []).length})`}>
        {(p.data ?? []).length ? (
          <ul className="rfq">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(p.data ?? []).map((x: any) => (
              <li key={x.id}><Link href={h(`/products/${x.id}`)}>{productTitle(x, lang)}</Link> <span className="muted">· {companyName(x.company, lang)}</span> {remove("product", x.id)}</li>
            ))}
          </ul>
        ) : empty}
      </Box>
      <Box title={`${tr(lang, "Saved suppliers", "الموردون المحفوظون")} (${(c.data ?? []).length})`}>
        {(c.data ?? []).length ? (
          <ul className="rfq">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(c.data ?? []).map((x: any) => (
              <li key={x.id}><Link href={h(`/suppliers/${x.id}`)}>{companyName(x, lang)}</Link> <span className="muted">· {[x.city, x.country_code].filter(Boolean).join(", ")}</span> {remove("company", x.id)}</li>
            ))}
          </ul>
        ) : <p className="empty">—</p>}
      </Box>
      <Box title={`${tr(lang, "Saved buying requests", "طلبات الشراء المحفوظة")} (${(r.data ?? []).length})`}>
        {(r.data ?? []).length ? (
          <ul className="rfq">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {(r.data ?? []).map((x: any) => (
              <li key={x.id}><Link href={h(`/buying-requests/${x.id}`)}>{x.title}</Link> <span className="muted">· {Number(x.quantity).toLocaleString("en-US")} {x.unit} · {x.status}</span> {remove("rfq", x.id)}</li>
            ))}
          </ul>
        ) : <p className="empty">—</p>}
      </Box>
      <p className="muted">{d.searchProducts}: <Link href={h("/products")}>{d.products}</Link> · <Link href={h("/suppliers")}>{d.suppliers}</Link></p>
    </>
  );
}
