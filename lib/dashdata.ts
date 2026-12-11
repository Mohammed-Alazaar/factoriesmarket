import "server-only";
import { cache } from "react";
import { db } from "./session";

/** Unread message count for a company, on whichever side of each conversation it is. */
export const unreadMessages = cache(async (companyId: string) => {
  const sb = db();
  const [a, b] = await Promise.all([
    sb.from("conversations").select("seller_unread").eq("seller_company_id", companyId).gt("seller_unread", 0),
    sb.from("conversations").select("buyer_unread").eq("buyer_company_id", companyId).gt("buyer_unread", 0),
  ]);
  return (a.data ?? []).reduce((s, r) => s + (r.seller_unread ?? 0), 0) + (b.data ?? []).reduce((s, r) => s + (r.buyer_unread ?? 0), 0);
});

export const unreadNotifications = cache(async (userId: string) => {
  const { count } = await db().from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).is("read_at", null);
  return count ?? 0;
});

export const companyName = (c: { trade_name_en?: string | null; trade_name_ar?: string | null; legal_name?: string | null } | null | undefined, lang: "en" | "ar") =>
  c ? (lang === "ar" ? c.trade_name_ar || c.trade_name_en || c.legal_name : c.trade_name_en || c.legal_name) || "" : "";

export const productTitle = (p: { title_en?: string | null; title_ar?: string | null } | null | undefined, lang: "en" | "ar") =>
  p ? (lang === "ar" ? p.title_ar || p.title_en : p.title_en || p.title_ar) || "" : "";

export function fmtDate(iso: string | null | undefined, lang: "en" | "ar", withTime = false) {
  if (!iso) return "";
  const d = new Date(iso);
  const opts: Intl.DateTimeFormatOptions = { year: "numeric", month: "short", day: "numeric", ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}), timeZone: "UTC" };
  return d.toLocaleString(lang === "ar" ? "ar-EG" : "en-GB", { ...opts, numberingSystem: "latn" } as Intl.DateTimeFormatOptions);
}

export const money = (v: number | string | null | undefined, cur?: string | null) =>
  v === null || v === undefined || v === "" ? "" : `${Number(v).toLocaleString("en-US", { maximumFractionDigits: 2 })} ${cur ?? "USD"}`;
