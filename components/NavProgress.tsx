"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/** Thin bar at the top of the window from the moment an internal link is clicked until the new page shows. */
export default function NavProgress() {
  const path = usePathname();
  const search = useSearchParams();
  const [on, setOn] = useState(false);

  useEffect(() => setOn(false), [path, search]);

  useEffect(() => {
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname.startsWith("/ingest")) return;
      if (url.pathname === location.pathname && url.search === location.search) return; // same page or #anchor
      setOn(true);
    };
    document.addEventListener("click", click);
    return () => document.removeEventListener("click", click);
  }, []);

  // Safety net: never leave the bar running if a navigation is cancelled.
  useEffect(() => {
    if (!on) return;
    const t = setTimeout(() => setOn(false), 15000);
    return () => clearTimeout(t);
  }, [on]);

  return on ? <div className="nav-progress" role="progressbar" aria-label="Loading" /> : null;
}
