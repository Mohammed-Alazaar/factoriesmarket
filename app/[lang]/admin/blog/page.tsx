import Link from "next/link";
import { db, requireAdmin } from "@/lib/session";
import { href, tr, type Lang } from "@/lib/i18n";

export const metadata = { title: "Blog management" };

export default async function AdminBlog({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  await requireAdmin(lang);
  const { data: posts } = await db().from("blog_posts").select("id,slug,title_en,title_ar,status,updated_at,published_at").order("updated_at", { ascending: false });
  const h = (path: string) => href(lang, path);
  return <section className="box">
    <header className="box-head"><h1>{tr(lang, "Blog management", "إدارة المقالات")}</h1><Link className="btn-sm" href={h("/admin/blog/new")}>{tr(lang, "Create article", "إنشاء مقال")}</Link></header>
    <div className="box-body">
      {!posts?.length ? <p className="empty">{tr(lang, "No articles yet. Create your first bilingual article.", "لا توجد مقالات بعد. أنشئ أول مقال باللغتين.")}</p> :
      <div className="tablewrap"><table><thead><tr><th>{tr(lang,"Article","المقال")}</th><th>{tr(lang,"Status","الحالة")}</th><th>{tr(lang,"Updated","آخر تحديث")}</th><th></th></tr></thead><tbody>
      {posts.map(p=><tr key={p.id}><td><strong>{lang==="ar"?p.title_ar:p.title_en}</strong><div className="muted">{p.slug}</div></td><td><span className="status">{p.status}</span></td><td>{new Date(p.updated_at).toLocaleDateString(lang==="ar"?"ar":"en")}</td><td><Link href={h("/admin/blog/new")+"?id="+p.id}>{tr(lang,"Edit","تعديل")}</Link></td></tr>)}
      </tbody></table></div>}
    </div>
  </section>;
}
