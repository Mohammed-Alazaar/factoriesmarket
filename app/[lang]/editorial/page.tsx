import Link from "next/link";
import Box from "@/components/Box";
import EditorialNotice from "@/components/EditorialNotice";
import { pickL, statusLabels } from "@/lib/articles/data";
import { fmtDate } from "@/lib/dashdata";
import { href, tr, type Lang } from "@/lib/i18n";
import { db } from "@/lib/session";

export const metadata = { title: "Articles desk" };

type Row = {
  id: string;
  status: string;
  primary_keyword: string | null;
  priority: number;
  updated_at: string;
  scheduled_at: string | null;
  cluster: { id: string; name: string } | null;
  translations: { language: string; title: string; content_markdown: string | null }[];
  sources: { verification_status: string }[];
};

export default async function EditorialHome({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ ok?: string; err?: string; status?: string }> }) {
  const lang = (await params).lang as Lang;
  const sp = await searchParams;
  const sb = db();
  const [{ data }, { count: clusters }] = await Promise.all([
    sb
      .from("blog_articles")
      .select("id,status,primary_keyword,priority,updated_at,scheduled_at,cluster:blog_clusters(id,name),translations:blog_article_translations(language,title,content_markdown),sources:blog_article_sources(verification_status)")
      .order("updated_at", { ascending: false })
      .limit(1000),
    sb.from("blog_clusters").select("id", { count: "exact", head: true }),
  ]);
  const rows = (data ?? []) as unknown as Row[];
  const by = (s: string) => rows.filter((r) => r.status === s).length;
  const missing = rows.filter((r) => r.status !== "archived" && ["en", "ar"].some((l) => !r.translations.some((t) => t.language === l && (t.content_markdown ?? "").trim())));
  const research = rows.filter((r) => r.status !== "archived" && (!r.sources.length || r.sources.some((s) => s.verification_status !== "verified")));
  const list = sp.status === "missing" ? missing : sp.status === "research" ? research : sp.status ? rows.filter((r) => r.status === sp.status) : rows.slice(0, 40);
  const stat = (key: string, n: number, label: string) => (
    <Link key={key} className="stat" href={`${href(lang, "/editorial")}?status=${key}`} style={sp.status === key ? { background: "#F2F6FA" } : undefined}>
      <b>{n}</b>
      <span>{label}</span>
    </Link>
  );
  return (
    <>
      <EditorialNotice lang={lang} ok={sp.ok} err={sp.err} />
      <Box as="h1" title={tr(lang, "Articles overview", "نظرة عامة على المقالات")} more={<Link href={href(lang, "/editorial/clusters")}>{tr(lang, "+ New content cluster", "+ مجموعة محتوى جديدة")}</Link>}>
        <div className="stats">
          <Link className="stat" href={href(lang, "/editorial")}><b>{rows.length}</b><span>{tr(lang, "Total articles", "إجمالي المقالات")}</span></Link>
          {stat("draft", by("draft"), tr(lang, "Drafts", "مسودات"))}
          {stat("in_review", by("in_review"), tr(lang, "In review", "قيد المراجعة"))}
          {stat("approved", by("approved"), tr(lang, "Approved", "معتمدة"))}
          {stat("scheduled", by("scheduled"), tr(lang, "Scheduled", "مجدولة"))}
          {stat("published", by("published"), tr(lang, "Published", "منشورة"))}
          <Link className="stat" href={href(lang, "/editorial/clusters")}><b>{clusters ?? 0}</b><span>{tr(lang, "Content clusters", "مجموعات المحتوى")}</span></Link>
          {stat("missing", missing.length, tr(lang, "Missing translations", "ترجمات ناقصة"))}
          {stat("research", research.length, tr(lang, "Incomplete research", "بحث غير مكتمل"))}
        </div>
      </Box>
      <Box title={sp.status ? `${tr(lang, "Filtered", "مصفّاة")} (${list.length})` : tr(lang, "Recently updated", "آخر التعديلات")}>
        {list.length ? (
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>{tr(lang, "Article", "المقال")}</th>
                  <th>{tr(lang, "Cluster", "المجموعة")}</th>
                  <th>{tr(lang, "Primary keyword", "الكلمة الرئيسية")}</th>
                  <th>EN / AR</th>
                  <th>{tr(lang, "Sources", "المصادر")}</th>
                  <th>{tr(lang, "Status", "الحالة")}</th>
                  <th>{tr(lang, "Updated", "آخر تعديل")}</th>
                </tr>
              </thead>
              <tbody>
                {list.map((r) => {
                  const title = r.translations.find((t) => t.language === lang)?.title ?? r.translations[0]?.title ?? tr(lang, "(untitled)", "(بدون عنوان)");
                  const ok = r.sources.filter((s) => s.verification_status === "verified").length;
                  return (
                    <tr key={r.id}>
                      <td><Link href={href(lang, `/editorial/articles/${r.id}`)} style={{ fontWeight: "bold" }}>{title}</Link></td>
                      <td>{r.cluster && <Link href={href(lang, `/editorial/clusters/${r.cluster.id}`)}>{r.cluster.name}</Link>}</td>
                      <td>{r.primary_keyword ?? "—"}</td>
                      <td className="nowrap">{["en", "ar"].map((l) => (r.translations.some((t) => t.language === l && (t.content_markdown ?? "").trim()) ? `✓${l}` : `✗${l}`)).join(" ")}</td>
                      <td className="nowrap">{ok}/{r.sources.length}</td>
                      <td><span className={`status s-${r.status}`}>{pickL(statusLabels, r.status, lang)}</span>{r.scheduled_at && r.status === "scheduled" && <div className="muted small">{fmtDate(r.scheduled_at, lang, true)}</div>}</td>
                      <td className="nowrap muted">{fmtDate(r.updated_at, lang)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">{tr(lang, "No articles yet. Start by creating a content cluster for a product.", "لا توجد مقالات بعد. ابدأ بإنشاء مجموعة محتوى لمنتج.")}</p>
        )}
      </Box>
    </>
  );
}
