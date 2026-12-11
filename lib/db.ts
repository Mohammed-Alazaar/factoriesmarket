// Data access for pages. Reads from Supabase when it is configured and has data;
// otherwise falls back to the sample listings in lib/data.ts so the site never looks empty.
import { cache } from "react";
import * as sample from "./data";
import type { Lang } from "./i18n";
import { createClient, supabaseConfigured } from "./supabase/server";

export type T = { en: string; ar: string };
const both = (en?: string | null, ar?: string | null): T => ({ en: en || ar || "", ar: ar || en || "" });

export type ProductVM = {
  id: string;
  name: T;
  categorySlug: string;
  moq: T;
  description: T;
  supplier: { id: string; name: T; city: T; country: T; verified: boolean; type: T } | null;
  sample: boolean;
  image: string | null;
  price: T;
};
export type SupplierVM = {
  id: string;
  name: T;
  type: T;
  products: T;
  city: T;
  country: T;
  about: T;
  sample: boolean;
  logo?: string | null;
  verified?: boolean;
  year?: number | null;
  employees?: string | null;
  countryCode?: string | null;
};
export type ListOpts = { q?: string; category?: string; limit?: number; country?: string; verified?: boolean; businessType?: string; sort?: string };
const verifiedLevels = ["documents", "video_call", "onsite_audit"];
export type RfqVM = { id: string; what: T; qty: T; country: T; date: T; sample: boolean };
export type CategoryVM = { id: string | null; slug: string; name: T };
export type CategoryNode = CategoryVM & { parentSlug: string | null; children: CategoryVM[] };

export const units: Record<string, T> = {
  pcs: { en: "pcs", ar: "قطعة" },
  units: { en: "units", ar: "وحدة" },
  sets: { en: "sets", ar: "طقم" },
  cartons: { en: "cartons", ar: "كرتونة" },
  kg: { en: "kg", ar: "كغ" },
  tons: { en: "tons", ar: "طن" },
  m: { en: "m", ar: "م" },
  m2: { en: "m²", ar: "م²" },
  liters: { en: "liters", ar: "لتر" },
  containers: { en: "containers", ar: "حاوية" },
};

const businessTypes: Record<string, T> = {
  manufacturer: { en: "Manufacturer", ar: "مصنع" },
  trading_company: { en: "Trading Company", ar: "شركة تجارية" },
  manufacturer_and_trader: { en: "Manufacturer & Trader", ar: "مصنع وتاجر" },
  agent: { en: "Agent", ar: "وكيل" },
  service_provider: { en: "Service Provider", ar: "مزود خدمات" },
};

function fmtQty(n: number | string | null, unit: string | null): T {
  if (n === null || n === undefined || n === "") return { en: "", ar: "" };
  const num = Number(n);
  const u = (unit && units[unit]) || { en: unit || "", ar: unit || "" };
  return {
    en: `${num.toLocaleString("en-US")} ${u.en}`.trim(),
    ar: `${num.toLocaleString("en-US")} ${u.ar}`.trim(),
  };
}

function fmtDate(iso: string): T {
  const d = new Date(iso);
  return {
    en: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    ar: d.toLocaleDateString("ar", { month: "long", day: "numeric", numberingSystem: "latn" } as Intl.DateTimeFormatOptions),
  };
}

const clean = (q: string) => q.replace(/[,()%*\\]/g, " ").trim();

// ---------- sample fallbacks ----------
function sampleProduct(p: sample.Product): ProductVM {
  const s = sample.getSupplier(p.supplierId);
  return {
    id: p.id,
    name: p.name,
    categorySlug: p.category,
    moq: p.moq,
    description: p.description,
    supplier: s ? { id: s.id, name: s.name, city: s.city, country: s.country, verified: false, type: s.type } : null,
    sample: true,
    image: null,
    price: { en: "", ar: "" },
  };
}
const sampleSupplier = (s: sample.Supplier): SupplierVM => ({ ...s, sample: true });
const sampleRfq = (r: sample.BuyingRequest): RfqVM => ({ ...r, sample: true });

// ---------- categories ----------
export const getCategories = cache(async (): Promise<CategoryVM[]> => {
  if (supabaseConfigured) {
    const sb = await createClient();
    const { data } = await sb.from("categories").select("id,slug,name_en,name_ar").eq("level", 1).order("sort_order");
    if (data?.length) return data.map((c) => ({ id: c.id, slug: c.slug, name: both(c.name_en, c.name_ar) }));
  }
  return sample.categories.map((c) => ({ id: null, slug: c.slug, name: c.name }));
});

/** Every active category: sectors (level 1) with their sub-categories. */
export const getCategoryTree = cache(async (): Promise<CategoryNode[]> => {
  if (supabaseConfigured) {
    const sb = await createClient();
    const { data } = await sb.from("categories").select("id,slug,name_en,name_ar,parent_id,level,sort_order").eq("is_active", true).order("sort_order");
    if (data?.length) {
      const top = data.filter((c) => !c.parent_id);
      return top.map((p) => ({
        id: p.id, slug: p.slug, name: both(p.name_en, p.name_ar), parentSlug: null,
        children: data.filter((c) => c.parent_id === p.id).map((c) => ({ id: c.id, slug: c.slug, name: both(c.name_en, c.name_ar) })),
      }));
    }
  }
  return sample.categories.map((c) => ({ id: null, slug: c.slug, name: c.name, parentSlug: null, children: [] }));
});

/** Find a sector or sub-category by slug, with its parent. */
export async function findCategory(slug: string): Promise<{ cat: CategoryVM; parent: CategoryNode | null; node: CategoryNode | null } | null> {
  for (const p of await getCategoryTree()) {
    if (p.slug === slug) return { cat: p, parent: null, node: p };
    const ch = p.children.find((c) => c.slug === slug);
    if (ch) return { cat: ch, parent: p, node: null };
  }
  return null;
}

/** Ids to filter by: a sector includes all its sub-categories. */
export async function categoryIds(slug: string): Promise<string[]> {
  const f = await findCategory(slug);
  if (!f) return [];
  return [f.cat.id, ...(f.node?.children.map((c) => c.id) ?? [])].filter((x): x is string => Boolean(x));
}

// ---------- products ----------
const productSelect =
  "id,title_en,title_ar,description_en,description_ar,moq,moq_unit,price_min,price_max,currency,price_basis,product_media(url,position),category:categories(slug),company:companies!inner(id,legal_name,trade_name_en,trade_name_ar,city,country_code,status,business_type,verification_level,country:countries!companies_country_code_fkey(name_en,name_ar))";

function fmtPrice(min: number | null, max: number | null, cur: string | null, unit: string | null): T {
  if (min === null || min === undefined) return { en: "Price on request", ar: "السعر عند الطلب" };
  const n = (v: number) => Number(v).toLocaleString("en-US", { maximumFractionDigits: 2 });
  const range = max !== null && max !== undefined && Number(max) !== Number(min) ? `${n(min)} - ${n(max)}` : n(min);
  const u = (unit && units[unit]) || null;
  return { en: `${cur ?? "USD"} ${range}${u ? ` / ${u.en}` : ""}`, ar: `${range} ${cur ?? "USD"}${u ? ` / ${u.ar}` : ""}` };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapProduct(r: any): ProductVM {
  const c = r.company;
  return {
    id: r.id,
    name: both(r.title_en, r.title_ar),
    categorySlug: r.category?.slug ?? "",
    moq: fmtQty(r.moq, r.moq_unit),
    description: both(r.description_en, r.description_ar),
    supplier: c
      ? {
          id: c.id,
          name: both(c.trade_name_en || c.legal_name, c.trade_name_ar || c.legal_name),
          city: both(c.city, c.city),
          country: both(c.country?.name_en, c.country?.name_ar),
          verified: verifiedLevels.includes(c.verification_level),
          type: businessTypes[c.business_type] ?? businessTypes.manufacturer,
        }
      : null,
    sample: false,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    image: [...(r.product_media ?? [])].sort((a: any, b: any) => a.position - b.position)[0]?.url ?? null,
    price: fmtPrice(r.price_min, r.price_max, r.currency, r.moq_unit),
  };
}

const dbHasProducts = cache(async () => {
  if (!supabaseConfigured) return false;
  const sb = await createClient();
  const { count, error } = await sb.from("products").select("id", { count: "exact", head: true }).eq("status", "published");
  return !error && (count ?? 0) > 0;
});

export async function listProducts(opts: ListOpts = {}): Promise<ProductVM[]> {
  const q = clean(opts.q ?? "");
  if (await dbHasProducts()) {
    const sb = await createClient();
    let query = sb.from("products").select(productSelect).eq("status", "published").eq("company.status", "active");
    if (opts.sort === "price_asc") query = query.order("price_usd_min", { ascending: true, nullsFirst: false });
    else if (opts.sort === "price_desc") query = query.order("price_usd_max", { ascending: false, nullsFirst: false });
    else query = query.order("quality_score", { ascending: false }).order("published_at", { ascending: false });
    if (opts.country) query = query.eq("company.country_code", opts.country);
    if (opts.businessType) query = query.eq("company.business_type", opts.businessType);
    if (opts.verified) query = query.in("company.verification_level", verifiedLevels);
    if (opts.category) {
      const ids = await categoryIds(opts.category);
      if (!ids.length) return [];
      query = query.in("category_id", ids);
    }
    if (q) query = query.or(`title_en.ilike.%${q}%,title_ar.ilike.%${q}%,description_en.ilike.%${q}%,description_ar.ilike.%${q}%`);
    if (opts.limit) query = query.limit(opts.limit);
    const { data, error } = await query;
    if (!error && data) return data.map(mapProduct);
  }
  if (opts.country || opts.verified || opts.businessType) return [];
  const needle = q.toLowerCase();
  return sample.products
    .filter((p) => !opts.category || p.category === opts.category)
    .map(sampleProduct)
    .filter((p) => !needle || [p.name.en, p.name.ar, p.description.en, p.description.ar, p.supplier?.name.en, p.supplier?.name.ar].join(" ").toLowerCase().includes(needle))
    .slice(0, opts.limit ?? 999);
}

const isUuid = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

export async function getProduct(id: string): Promise<ProductVM | null> {
  if (isUuid(id) && supabaseConfigured) {
    const sb = await createClient();
    const { data } = await sb.from("products").select(productSelect).eq("id", id).eq("company.status", "active").maybeSingle();
    return data ? mapProduct(data) : null;
  }
  const p = sample.getProduct(id);
  return p ? sampleProduct(p) : null;
}

// ---------- suppliers ----------
const companySelect =
  "id,legal_name,trade_name_en,trade_name_ar,business_type,city,country_code,description_en,description_ar,logo_url,verification_level,year_founded,employees,completeness_score,country:countries!companies_country_code_fkey(name_en,name_ar),products(title_en,title_ar,status,category_id)";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapCompany(c: any): SupplierVM {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const prods = ((c.products ?? []) as any[]).filter((p) => p.status === "published").slice(0, 3);
  return {
    id: c.id,
    name: both(c.trade_name_en || c.legal_name, c.trade_name_ar || c.legal_name),
    type: businessTypes[c.business_type] ?? businessTypes.manufacturer,
    products: { en: prods.map((p) => p.title_en || p.title_ar).join(", "), ar: prods.map((p) => p.title_ar || p.title_en).join("، ") },
    city: both(c.city, c.city),
    country: both(c.country?.name_en, c.country?.name_ar),
    about: both(c.description_en, c.description_ar),
    sample: false,
    logo: c.logo_url ?? null,
    verified: verifiedLevels.includes(c.verification_level),
    year: c.year_founded ?? null,
    employees: c.employees ?? null,
    countryCode: c.country_code ?? null,
  };
}

export async function listSuppliers(opts: ListOpts = {}): Promise<SupplierVM[]> {
  const q = clean(opts.q ?? "");
  if (supabaseConfigured) {
    const sb = await createClient();
    let query = sb
      .from("companies")
      .select(companySelect)
      .eq("status", "active")
      .in("kind", ["seller", "both"])
      .order("completeness_score", { ascending: false })
      .order("created_at", { ascending: false });
    if (opts.country) query = query.eq("country_code", opts.country);
    if (opts.businessType) query = query.eq("business_type", opts.businessType);
    if (opts.verified) query = query.in("verification_level", verifiedLevels);
    if (q) query = query.or(`legal_name.ilike.%${q}%,trade_name_en.ilike.%${q}%,trade_name_ar.ilike.%${q}%,city.ilike.%${q}%`);
    if (opts.limit) query = query.limit(opts.limit);
    const { data, error } = await query;
    if (!error && data) {
      let rows = data;
      if (opts.category) {
        const ids = await categoryIds(opts.category);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        rows = rows.filter((c: any) => (c.products ?? []).some((p: any) => p.status === "published" && ids.includes(p.category_id)));
      }
      if (rows.length) return rows.map(mapCompany);
    }
  }
  if (opts.country || opts.verified || opts.businessType || opts.category) return [];
  const needle = q.toLowerCase();
  return sample.suppliers
    .map(sampleSupplier)
    .filter((s) => !needle || [s.name.en, s.name.ar, s.products.en, s.products.ar, s.country.en, s.country.ar, s.city.en, s.city.ar].join(" ").toLowerCase().includes(needle))
    .slice(0, opts.limit ?? 999);
}

export async function getSupplier(id: string): Promise<{ supplier: SupplierVM; products: ProductVM[] } | null> {
  if (isUuid(id) && supabaseConfigured) {
    const sb = await createClient();
    const { data } = await sb.from("companies").select(companySelect).eq("id", id).maybeSingle();
    if (!data) return null;
    const { data: prods } = await sb.from("products").select(productSelect).eq("company_id", id).eq("status", "published");
    return { supplier: mapCompany(data), products: (prods ?? []).map(mapProduct) };
  }
  const s = sample.getSupplier(id);
  if (!s) return null;
  return { supplier: sampleSupplier(s), products: sample.products.filter((p) => p.supplierId === s.id).map(sampleProduct) };
}

// ---------- buying requests ----------
export async function listRfqs(opts: { q?: string; limit?: number } = {}): Promise<RfqVM[]> {
  const q = clean(opts.q ?? "");
  if (supabaseConfigured) {
    const sb = await createClient();
    let query = sb
      .from("rfqs")
      .select("id,title,quantity,unit,created_at,country:countries!rfqs_destination_country_fkey(name_en,name_ar)")
      .eq("status", "open")
      .eq("visibility", "public")
      .order("created_at", { ascending: false });
    if (q) query = query.ilike("title", `%${q}%`);
    if (opts.limit) query = query.limit(opts.limit);
    const { data, error } = await query;
    if (!error && data?.length) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return data.map((r: any) => ({
        id: r.id,
        what: both(r.title, r.title),
        qty: fmtQty(r.quantity, r.unit),
        country: both(r.country?.name_en, r.country?.name_ar),
        date: fmtDate(r.created_at),
        sample: false,
      }));
    }
  }
  const needle = q.toLowerCase();
  return sample.buyingRequests
    .map(sampleRfq)
    .filter((r) => !needle || [r.what.en, r.what.ar, r.country.en, r.country.ar].join(" ").toLowerCase().includes(needle))
    .slice(0, opts.limit ?? 999);
}

// ---------- countries ----------
export const getCountries = cache(async (): Promise<{ code: string; name: T }[]> => {
  if (supabaseConfigured) {
    const sb = await createClient();
    const { data } = await sb.from("countries").select("code,name_en,name_ar").order("name_en");
    if (data?.length) return data.map((c) => ({ code: c.code, name: both(c.name_en, c.name_ar) }));
  }
  return [];
});

export const t = (v: T, lang: Lang) => v[lang];
