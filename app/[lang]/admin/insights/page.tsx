import { adminCategoryAction } from "@/app/dash-actions";
import ActionForm, { Submit } from "@/components/ActionForm";
import Box from "@/components/Box";
import { formMessages, getDict, tr, type Lang } from "@/lib/i18n";
import { db } from "@/lib/session";

export const metadata = { title: "Insights" };

function top<T>(rows: T[], key: (r: T) => string | null | undefined, n = 15) {
  const m = new Map<string, number>();
  rows.forEach((r) => {
    const k = key(r);
    if (k) m.set(k, (m.get(k) ?? 0) + 1);
  });
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
}

export default async function Insights({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  const d = getDict(lang);
  const sb = db();
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const [{ data: searches }, { data: rfqs }, { data: companies }, { data: cats }, { data: products }] = await Promise.all([
    sb.from("search_logs").select("query_normalized,result_count,filters").gte("created_at", since).limit(20000),
    sb.from("rfqs").select("category_id,destination_country,quantity").gte("created_at", since),
    sb.from("companies").select("kind,country_code"),
    sb.from("categories").select("id,name_en,name_ar,slug,sort_order,parent_id").order("sort_order"),
    sb.from("products").select("category_id").eq("status", "published"),
  ]);
  const s = searches ?? [];
  // Roll sub-categories up into their sector.
  const sectorOf = new Map((cats ?? []).map((c) => [c.id, c.parent_id ?? c.id]));
  const sectors = (cats ?? []).filter((c) => !c.parent_id);
  const catName = new Map((cats ?? []).map((c) => [c.id, lang === "ar" ? c.name_ar : c.name_en]));
  const table = (rows: [string, number][], head: string) =>
    rows.length ? (
      <table>
        <thead><tr><th>{head}</th><th className="end">#</th></tr></thead>
        <tbody>{rows.map(([k, v]) => <tr key={k}><td>{k}</td><td className="end">{v}</td></tr>)}</tbody>
      </table>
    ) : <p className="empty">{tr(lang, "No data yet.", "لا توجد بيانات بعد.")}</p>;
  const supply = top(products ?? [], (p) => sectorOf.get(p.category_id) ?? p.category_id, 50);
  const demand = top(rfqs ?? [], (r) => (r.category_id ? sectorOf.get(r.category_id) ?? r.category_id : null), 50);
  const gap = sectors.map((c) => [c.id, supply.find(([k]) => k === c.id)?.[1] ?? 0, demand.find(([k]) => k === c.id)?.[1] ?? 0] as const);

  return (
    <>
      <Box as="h1" title={tr(lang, "Demand insights, last 30 days", "مؤشرات الطلب، آخر 30 يوماً")}>
        <div className="stats">
          <div className="stat"><b>{s.length}</b><span>{tr(lang, "Searches", "عمليات بحث")}</span></div>
          <div className="stat"><b>{s.filter((x) => x.result_count === 0).length}</b><span>{tr(lang, "Searches with no results", "بحث بدون نتائج")}</span></div>
          <div className="stat"><b>{(rfqs ?? []).length}</b><span>{tr(lang, "Buying requests", "طلبات شراء")}</span></div>
        </div>
      </Box>
      <div className="row">
        <Box title={tr(lang, "Top searches", "أكثر عمليات البحث")} style={{ flex: "1 1 300px" }}>{table(top(s, (x) => x.query_normalized), tr(lang, "Search", "البحث"))}</Box>
        <Box title={tr(lang, "Searches with no results (missing supply)", "بحث بدون نتائج (نقص في المعروض)")} style={{ flex: "1 1 300px" }}>{table(top(s.filter((x) => x.result_count === 0), (x) => x.query_normalized), tr(lang, "Search", "البحث"))}</Box>
      </div>
      <div className="row">
        <Box title={tr(lang, "Supply and demand by category", "العرض والطلب حسب الفئة")} style={{ flex: "1 1 380px" }}>
          <table>
            <thead><tr><th>{d.category}</th><th className="end">{tr(lang, "Products", "المنتجات")}</th><th className="end">{tr(lang, "Requests (30d)", "الطلبات (30 يوماً)")}</th></tr></thead>
            <tbody>{gap.map(([id, sup, dem]) => <tr key={id}><td>{catName.get(id)}</td><td className="end">{sup}</td><td className="end" style={{ fontWeight: dem > sup ? "bold" : undefined, color: dem > sup ? "#C4561A" : undefined }}>{dem}</td></tr>)}</tbody>
          </table>
        </Box>
        <Box title={tr(lang, "Companies by country", "الشركات حسب الدولة")} style={{ flex: "1 1 300px" }}>
          {table(top(companies ?? [], (c) => (c.country_code ? `${c.country_code} · ${c.kind}` : null), 30), d.country)}
        </Box>
        <Box title={tr(lang, "Buyer countries (requests)", "دول المشترين (الطلبات)")} style={{ flex: "1 1 240px" }}>
          {table(top(rfqs ?? [], (r) => r.destination_country), d.country)}
        </Box>
      </div>
      <Box title={tr(lang, "Add a category", "إضافة فئة")}>
        <div className="box-body">
          <ActionForm action={adminCategoryAction} messages={formMessages(d)} lang={lang}>
            <div className="cols2">
              <label>{tr(lang, "Name in English", "الاسم بالإنجليزية")}<input name="nameEn" required /></label>
              <label>{tr(lang, "Name in Arabic", "الاسم بالعربية")}<input name="nameAr" dir="rtl" required /></label>
            </div>
            <label>{tr(lang, "Under sector (leave empty for a new sector)", "ضمن القطاع (اتركه فارغاً لإضافة قطاع جديد)")}
              <select name="parent" defaultValue="">
                <option value="">—</option>
                {sectors.map((c) => <option key={c.id} value={c.id}>{lang === "ar" ? c.name_ar : c.name_en}</option>)}
              </select>
            </label>
            <div><Submit label={tr(lang, "Add category", "إضافة")} busy={d.working} className="btn-sm" /></div>
          </ActionForm>
        </div>
      </Box>
    </>
  );
}
