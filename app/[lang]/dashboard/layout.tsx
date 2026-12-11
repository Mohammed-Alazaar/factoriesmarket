import type { ReactNode } from "react";
import { noIndex } from "@/lib/site";

export const metadata = noIndex;
import DashNav, { type NavItem } from "@/components/DashNav";
import { isBuyerKind, isSellerKind } from "@/lib/account";
import { unreadMessages } from "@/lib/dashdata";
import { roleLabels } from "@/lib/labels";
import { href, tr, type Lang } from "@/lib/i18n";
import { requireAccount } from "@/lib/session";

export default async function DashboardLayout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang;
  const acc = await requireAccount(lang, "/dashboard");
  const c = acc.company;
  const unread = c ? await unreadMessages(c.id) : 0;
  const h = (p: string) => href(lang, p);
  const items: NavItem[] = [{ href: h("/dashboard"), label: tr(lang, "Overview", "نظرة عامة") }];
  if (c) {
    items.push({ href: h("/dashboard/messages"), label: tr(lang, "Messages", "الرسائل"), badge: unread });
    if (isSellerKind(c.kind)) {
      const g = tr(lang, "Selling", "البيع");
      items.push(
        { href: h("/dashboard/leads"), label: tr(lang, "Leads (CRM)", "العملاء المحتملون"), group: g },
        { href: h("/dashboard/rfqs"), label: tr(lang, "Buying requests for you", "طلبات شراء تناسبك"), group: g },
        { href: h("/dashboard/products"), label: tr(lang, "My products", "منتجاتي"), group: g },
        { href: h("/dashboard/stats"), label: tr(lang, "Statistics", "الإحصائيات"), group: g },
      );
    }
    if (isBuyerKind(c.kind)) {
      const g = tr(lang, "Buying", "الشراء");
      items.push(
        { href: h("/dashboard/requests"), label: tr(lang, "My buying requests", "طلبات الشراء الخاصة بي"), group: g },
        { href: h("/dashboard/saved"), label: tr(lang, "Saved items", "المحفوظات"), group: g },
      );
    }
    const g = tr(lang, "Account", "الحساب");
    items.push(
      { href: h("/dashboard/deals"), label: tr(lang, "Deals & reviews", "الصفقات والتقييمات"), group: g },
      { href: h("/dashboard/company"), label: tr(lang, "Company profile", "ملف الشركة"), group: g },
    );
  }
  items.push({ href: h("/dashboard/settings"), label: tr(lang, "Account settings", "إعدادات الحساب"), group: c ? tr(lang, "Account", "الحساب") : undefined });
  if (acc.isAdmin) items.push({ href: h("/admin"), label: tr(lang, "Admin panel", "لوحة الإدارة"), group: tr(lang, "Admin", "الإدارة") });

  return (
    <div className="dash">
      <aside className="dash-side">
        <DashNav title={c?.name ?? tr(lang, "My Dashboard", "لوحتي")} items={items} roles={roleLabels(acc.isAdmin, c?.kind, lang)} roleLabel={tr(lang, "Role:", "الدور:")} />
      </aside>
      <div className="dash-main">{children}</div>
    </div>
  );
}
