import type { ReactNode } from "react";
import DashNav from "@/components/DashNav";
import { requireStaff } from "@/lib/articles/server";
import { href, tr, type Lang } from "@/lib/i18n";
import { db } from "@/lib/session";
import { noIndex } from "@/lib/site";

export const metadata = noIndex;

const roleName = { admin: ["Admin", "مدير"], reviewer: ["Reviewer", "مراجع"], writer: ["Writer", "كاتب"] } as const;

export default async function EditorialLayout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  const me = await requireStaff(lang);
  const { count } = await db().from("blog_articles").select("id", { count: "exact", head: true }).eq("status", "in_review");
  const h = (p: string) => href(lang, p);
  return (
    <div className="dash">
      <aside className="dash-side">
        <DashNav
          title={tr(lang, "Articles desk", "إدارة المقالات")}
          roles={[tr(lang, roleName[me.articleRole][0], roleName[me.articleRole][1])]}
          roleLabel={tr(lang, "Role:", "الدور:")}
          items={[
            { href: h("/editorial"), label: tr(lang, "Overview", "نظرة عامة"), badge: count ?? 0 },
            { href: h("/editorial/clusters"), label: tr(lang, "Content clusters", "مجموعات المحتوى") },
            { href: h("/editorial/sources"), label: tr(lang, "Research sources", "مصادر البحث") },
            { href: h("/editorial/keywords"), label: tr(lang, "Keyword map", "خريطة الكلمات المفتاحية") },
            ...(me.articleRole === "admin" ? [{ href: h("/editorial/team"), label: tr(lang, "Writers & reviewers", "الكتّاب والمراجعون") }] : []),
            { href: h("/articles"), label: tr(lang, "View articles on the site", "عرض المقالات على الموقع"), group: "—" },
            ...(me.articleRole === "admin" ? [{ href: h("/admin"), label: tr(lang, "Back to admin panel", "العودة للوحة الإدارة"), group: "—" }] : []),
          ]}
        />
      </aside>
      <div className="dash-main">{children}</div>
    </div>
  );
}
