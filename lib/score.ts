import "server-only";
import { createAdminClient } from "./supabase/server";

type Row = Record<string, unknown>;
type Item = { ok: boolean; points: number; en: string; ar: string };

/** Supplier profile score: the fields buyers look at before they contact a factory. */
export function sellerScoreItems(c: Row): Item[] {
  const fields: [string, string, string][] = [
    ["trade_name_en", "Company name", "اسم الشركة"], ["business_type", "Business type", "نوع النشاط"], ["year_founded", "Year founded", "سنة التأسيس"],
    ["employees", "Employees", "عدد الموظفين"], ["country_code", "Country", "الدولة"], ["city", "City", "المدينة"],
    ["website", "Website", "الموقع الإلكتروني"], ["phone", "Phone", "الهاتف"],
    ["description_en", "Description (English)", "الوصف (بالإنجليزية)"], ["logo_url", "Logo", "الشعار"],
  ];
  return [
    ...fields.map(([k, en, ar]) => ({ ok: Boolean(c[k]), points: 8, en, ar })),
    { ok: Boolean(c.description_ar || c.trade_name_ar), points: 10, en: "Arabic name or description", ar: "الاسم أو الوصف بالعربية" },
    { ok: ((c.languages as string[] | null) ?? []).length > 0, points: 10, en: "Languages spoken", ar: "اللغات" },
  ];
}

/**
 * Buyer profile score: what a supplier needs to answer a buyer well.
 * The four required items add up to 70, the level the database rule buyer_profile_complete() asks for.
 */
export function buyerScoreItems(c: Row, bp: Row | null, interestCount: number, userPhone?: string | null): (Item & { required: boolean })[] {
  return [
    { ok: Boolean(bp?.buyer_type), points: 20, required: true, en: "Type of buyer", ar: "نوع المشتري" },
    { ok: Boolean(c.country_code), points: 15, required: true, en: "Country", ar: "الدولة" },
    { ok: Boolean(c.phone || userPhone), points: 15, required: true, en: "Phone / WhatsApp", ar: "الهاتف / واتساب" },
    { ok: interestCount > 0, points: 20, required: true, en: "Categories you buy", ar: "الفئات التي تشتريها" },
    { ok: Boolean(bp?.annual_volume || bp?.typical_order), points: 10, required: false, en: "Annual purchasing or typical order size", ar: "حجم المشتريات السنوي أو حجم الطلب المعتاد" },
    { ok: Boolean(c.city), points: 10, required: false, en: "City", ar: "المدينة" },
    { ok: Boolean(c.website), points: 10, required: false, en: "Website", ar: "الموقع الإلكتروني" },
  ];
}

export const total = (items: Item[]) => Math.min(100, items.filter((i) => i.ok).reduce((s, i) => s + i.points, 0));

/** Can this company contact suppliers and post buying requests? Returns the missing required fields. */
export async function buyerGate(companyId: string, kind: string, userId: string): Promise<{ ok: boolean; missing: { en: string; ar: string }[] }> {
  if (kind !== "buyer" && kind !== "both") return { ok: true, missing: [] };
  const sb = createAdminClient();
  const [{ data: c }, { data: bp }, { count }, { data: prof }] = await Promise.all([
    sb.from("companies").select("country_code,phone,city,website").eq("id", companyId).single(),
    sb.from("buyer_profiles").select("buyer_type,annual_volume,typical_order").eq("company_id", companyId).maybeSingle(),
    sb.from("buyer_interests").select("category_id", { count: "exact", head: true }).eq("company_id", companyId),
    sb.from("profiles").select("phone").eq("id", userId).maybeSingle(),
  ]);
  const items = buyerScoreItems(c ?? {}, bp, count ?? 0, prof?.phone);
  const missing = items.filter((i) => i.required && !i.ok).map(({ en, ar }) => ({ en, ar }));
  return { ok: missing.length === 0, missing };
}
