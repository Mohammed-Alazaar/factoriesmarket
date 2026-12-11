// Bilingual labels for database enum values.
import type { Lang } from "./i18n";

type L = Record<string, [string, string]>;
const pick = (m: L, k: string | null | undefined, lang: Lang) => (k && m[k] ? m[k][lang === "ar" ? 1 : 0] : k ?? "");

export const stages: L = {
  new: ["New", "جديد"],
  contacted: ["Contacted", "تم التواصل"],
  quote: ["Quote sent", "تم إرسال عرض"],
  negotiation: ["Negotiation", "تفاوض"],
  won: ["Won", "تم الاتفاق"],
  lost: ["Lost", "خسارة"],
};
export const stageOrder = ["new", "contacted", "quote", "negotiation", "won", "lost"] as const;

export const lostReasons: L = {
  price: ["Price", "السعر"],
  moq: ["Minimum order", "الحد الأدنى للطلب"],
  lead_time: ["Lead time", "مدة التسليم"],
  quality: ["Quality", "الجودة"],
  no_reply: ["No reply", "لا يوجد رد"],
  certification: ["Certification", "الشهادات"],
  shipping: ["Shipping", "الشحن"],
  other: ["Other", "أخرى"],
};

export const productStatus: L = {
  draft: ["Draft", "مسودة"],
  pending_review: ["Pending review", "قيد المراجعة"],
  published: ["Published", "منشور"],
  unpublished: ["Hidden", "مخفي"],
  rejected: ["Rejected", "مرفوض"],
};

export const companyStatus: L = {
  draft: ["Draft", "مسودة"],
  pending_review: ["Pending review", "قيد المراجعة"],
  active: ["Active", "نشط"],
  suspended: ["Suspended", "موقوف"],
  rejected: ["Rejected", "مرفوض"],
};

export const rfqStatus: L = {
  draft: ["Draft", "مسودة"],
  pending_review: ["Pending review", "قيد المراجعة"],
  open: ["Open", "مفتوح"],
  awarded: ["Awarded", "تم الترسية"],
  expired: ["Expired", "منتهي"],
  cancelled: ["Closed", "مغلق"],
};

export const quoteStatus: L = {
  submitted: ["New", "جديد"],
  accepted: ["Accepted", "مقبول"],
  rejected: ["Declined", "مرفوض"],
  withdrawn: ["Withdrawn", "مسحوب"],
  expired: ["Expired", "منتهي"],
};

export const businessTypes: L = {
  manufacturer: ["Manufacturer", "مصنع"],
  trading_company: ["Trading Company", "شركة تجارية"],
  manufacturer_and_trader: ["Manufacturer & Trader", "مصنع وتاجر"],
  agent: ["Agent", "وكيل"],
  service_provider: ["Service Provider", "مزود خدمات"],
};

export const buyerTypes: L = {
  importer: ["Importer", "مستورد"],
  distributor: ["Distributor", "موزع"],
  wholesaler: ["Wholesaler", "تاجر جملة"],
  retailer: ["Retailer", "تاجر تجزئة"],
  ecommerce: ["Online store", "متجر إلكتروني"],
  contractor: ["Contractor", "مقاول"],
  manufacturer: ["Manufacturer", "مصنع"],
  government_ngo: ["Government / NGO", "جهة حكومية / منظمة"],
  horeca: ["Hotels & restaurants", "فنادق ومطاعم"],
  sourcing_agent: ["Sourcing agent", "وكيل توريد"],
  other: ["Other", "أخرى"],
};

export const employees: L = {
  "1-10": ["1-10", "1-10"],
  "11-50": ["11-50", "11-50"],
  "51-200": ["51-200", "51-200"],
  "201-500": ["201-500", "201-500"],
  "500+": ["500+", "500+"],
};

export const moneyRanges: L = {
  "<50k": ["Under $50k", "أقل من 50 ألف $"],
  "50k-250k": ["$50k - $250k", "50 - 250 ألف $"],
  "250k-1m": ["$250k - $1M", "250 ألف - مليون $"],
  "1m-5m": ["$1M - $5M", "1 - 5 مليون $"],
  "5m-20m": ["$5M - $20M", "5 - 20 مليون $"],
  "20m+": ["Over $20M", "أكثر من 20 مليون $"],
};

export const verification: L = {
  none: ["Not verified", "غير موثق"],
  email: ["Email verified", "بريد موثق"],
  phone: ["Phone verified", "هاتف موثق"],
  documents: ["Documents verified", "وثائق موثقة"],
  video_call: ["Video verified", "موثق بمكالمة فيديو"],
  onsite_audit: ["Audited on site", "تدقيق ميداني"],
};
export const verifiedLevels = ["documents", "video_call", "onsite_audit"];

export const incoterms = ["EXW", "FCA", "FOB", "CFR", "CIF", "DAP", "DDP"];
export const currencies = ["USD", "EUR", "SAR", "AED", "JOD", "EGP", "TRY"];

export const reportStatus: L = {
  open: ["Open", "مفتوح"],
  reviewing: ["Reviewing", "قيد المراجعة"],
  resolved: ["Resolved", "تمت المعالجة"],
  dismissed: ["Dismissed", "مرفوض"],
};

export const label = pick;

/** Role shown on the dashboards: Admin, Supplier, Buyer, or Supplier & Buyer. */
export function roleLabels(isAdmin: boolean, kind: "buyer" | "seller" | "both" | null | undefined, lang: "en" | "ar"): string[] {
  const ar = lang === "ar";
  const out: string[] = [];
  if (isAdmin) out.push(ar ? "مدير" : "Admin");
  if (kind === "seller") out.push(ar ? "مورّد" : "Supplier");
  else if (kind === "buyer") out.push(ar ? "مشترٍ" : "Buyer");
  else if (kind === "both") out.push(ar ? "مورّد ومشترٍ" : "Supplier & Buyer");
  return out;
}
