"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string; badge?: number; group?: string };

/** Left-hand menu for the dashboards. Marks the current section. */
export default function DashNav({ title, items, roles = [], roleLabel }: { title: string; items: NavItem[]; roles?: string[]; roleLabel?: string }) {
  const path = usePathname();
  const active = items
    .filter((i) => path === i.href || path.startsWith(`${i.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  let lastGroup: string | undefined;
  return (
    <section className="box dashnav">
      <div className="box-head"><h2>{title}</h2></div>
      {roles.length > 0 && (
        <div className="roles">
          {roleLabel && <span className="muted">{roleLabel}</span>}
          {roles.map((r) => <span key={r} className="role">{r}</span>)}
        </div>
      )}
      <ul className="catlist">
        {items.map((i) => {
          const head = i.group && i.group !== lastGroup ? i.group : null;
          lastGroup = i.group;
          return (
            <li key={i.href}>
              {head && <div className="navgroup">{head}</div>}
              <Link href={i.href} className={i.href === active ? "on" : undefined}>
                {i.label}
                {i.badge ? <span className="badge">{i.badge}</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
