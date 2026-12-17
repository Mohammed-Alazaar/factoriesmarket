import Link from "next/link";
import { Fragment } from "react";
import Box from "@/components/Box";
import ClusterForm from "@/components/ClusterForm";
import EditorialNotice from "@/components/EditorialNotice";
import { pickL, researchLabels, statusLabels } from "@/lib/articles/data";
import { canReview, requireStaff } from "@/lib/articles/server";
import { getCategoryTree, t } from "@/lib/db";
import { href, tr, type Lang } from "@/lib/i18n";
import { db } from "@/lib/session";

export const metadata = { title: "Content clusters" };

export default async function ClustersPage({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ ok?: string; err?: string }> }) {
  const lang = (await params).lang as Lang;
  const sp = await searchParams;
  const me = await requireStaff(lang);
  const [{ data }, tree] = await Promise.all([
    db().from("blog_clusters").select("id,name,name_ar,slug,category_id,product_name,product_name_ar,research_status,status,sort_order,articles:blog_articles(status)").order("sort_order").order("name"),
    getCategoryTree(),
  ]);
  const catName = new Map<string, { sector: string; name: string; order: number }>();
  tree.forEach((s, i) => {
    if (s.id) catName.set(s.id, { sector: t(s.name, lang), name: t(s.name, lang), order: i });
    s.children.forEach((c) => c.id && catName.set(c.id, { sector: t(s.name, lang), name: t(c.name, lang), order: i }));
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = ((data ?? []) as any[]).sort((a, b) => (catName.get(a.category_id)?.order ?? 999) - (catName.get(b.category_id)?.order ?? 999));
  let lastSector = "";
  return (
    <>
      <EditorialNotice lang={lang} ok={sp.ok} err={sp.err} />
      <Box as="h1" title={`${tr(lang, "Content clusters", "مجموعات المحتوى")} (${rows.length})`}>
        {rows.length ? (
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>{tr(lang, "Cluster", "المجموعة")}</th>
                  <th>{tr(lang, "Category", "الفئة")}</th>
                  <th>{tr(lang, "Product / topic", "المنتج / الموضوع")}</th>
                  <th>{tr(lang, "Articles", "المقالات")}</th>
                  <th>{tr(lang, "Research", "البحث")}</th>
                  <th>{tr(lang, "Published", "المنشور")}</th>
                  <th>{tr(lang, "Status", "الحالة")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => {
                  const cat = catName.get(c.category_id);
                  const total = c.articles.filter((a: { status: string }) => a.status !== "archived").length;
                  const pub = c.articles.filter((a: { status: string }) => a.status === "published").length;
                  const head = cat && cat.sector !== lastSector ? cat.sector : null;
                  if (cat) lastSector = cat.sector;
                  return (
                    <Fragment key={c.id}>
                      {head && <tr key={`h-${c.id}`}><th colSpan={7} style={{ background: "#F2F2F2", textAlign: "start" }}>{head}</th></tr>}
                      <tr>
                        <td><Link href={href(lang, `/editorial/clusters/${c.id}`)} style={{ fontWeight: "bold" }}>{lang === "ar" ? c.name_ar || c.name : c.name}</Link></td>
                        <td>{cat?.name ?? "—"}</td>
                        <td>{(lang === "ar" ? c.product_name_ar || c.product_name : c.product_name) ?? "—"}</td>
                        <td>{total}</td>
                        <td>{pickL(researchLabels, c.research_status, lang)}</td>
                        <td className="nowrap"><span className="meter" title={`${pub}/${total}`}><i style={{ width: `${total ? Math.round((pub / total) * 100) : 0}%` }} /></span> {pub}/{total}</td>
                        <td><span className={`status s-${c.status === "active" ? "active" : c.status}`}>{pickL(statusLabels, c.status, lang)}</span></td>
                      </tr>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">{tr(lang, "No clusters yet. Create the first one below.", "لا توجد مجموعات بعد. أنشئ أول مجموعة أدناه.")}</p>
        )}
      </Box>
      <Box title={tr(lang, "New content cluster", "مجموعة محتوى جديدة")}>
        <p className="notebox" style={{ margin: 12 }}>
          {tr(
            lang,
            "Workflow: pick the category → name the product → add synonyms → research manufacturers and models → build the keyword map → propose one article per search intent → review → set the cluster to Active.",
            "خطوات العمل: اختر الفئة ← سمِّ المنتج ← أضف المرادفات ← ابحث عن المصانع والموديلات ← ابنِ خريطة الكلمات ← اقترح مقالاً لكل نية بحث ← راجع ← اجعل المجموعة نشطة.",
          )}
        </p>
        <ClusterForm lang={lang} canPublish={canReview(me.articleRole)} />
      </Box>
    </>
  );
}
