import type { ReactNode } from "react";
import { noIndex } from "@/lib/site";

export const metadata = noIndex;
import DashNav from "@/components/DashNav";
import { href, tr, type Lang } from "@/lib/i18n";
import { db, requireAdmin } from "@/lib/session";

export default async function AdminLayout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  await requireAdmin(lang);
  const sb = db();
  const [v, r, rv] = await Promise.all([
    sb.from("verification_requests").select("id", { count: "exact", head: true }).eq("status", "submitted"),
    sb.from("reports").select("id", { count: "exact", head: true }).in("status", ["open", "reviewing"]),
    sb.from("reviews").select("id", { count: "exact", head: true }).eq("status", "pending"),
  ]);
  const h = (p: string) => href(lang, p);
  return (
    <div className="dash">
      <aside className="dash-side">
        <DashNav
          title={tr(lang, "Admin panel", "لوحة الإدارة")}
          roles={[tr(lang, "Admin", "مدير")]}
          roleLabel={tr(lang, "Role:", "الدور:")}
          items={[
            { href: h("/admin"), label: tr(lang, "Overview", "نظرة عامة") },
            { href: h("/admin/companies"), label: tr(lang, "Companies", "الشركات") },
            { href: h("/admin/products"), label: tr(lang, "Products", "المنتجات") },
            { href: h("/admin/rfqs"), label: tr(lang, "Buying requests", "طلبات الشراء") },
            { href: h("/admin/users"), label: tr(lang, "Users", "المستخدمون") },
            { href: h("/admin/moderation"), label: tr(lang, "Verification & reports", "التوثيق والبلاغات"), badge: (v.count ?? 0) + (r.count ?? 0) + (rv.count ?? 0) },
            { href: h("/admin/insights"), label: tr(lang, "Demand insights & categories", "مؤشرات الطلب والفئات") },
            { href: h("/editorial"), label: tr(lang, "Articles (SEO)", "المقالات (SEO)") },
            { href: h("/dashboard"), label: tr(lang, "Back to my dashboard", "العودة إلى لوحتي"), group: "—" },
          ]}
        />
      </aside>
      <div className="dash-main">{children}</div>
    </div>
  );
}
