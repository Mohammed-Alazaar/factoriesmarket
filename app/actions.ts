"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAccount } from "@/lib/account";
import { href, isLang, type Lang } from "@/lib/i18n";
import { createAdminClient, createClient, supabaseConfigured } from "@/lib/supabase/server";

export type FormState = { error?: string; ok?: string } | undefined;

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const langOf = (f: FormData): Lang => {
  const l = str(f, "lang");
  return isLang(l) ? l : "en";
};
const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9؀-ۿ]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
const suffix = () => Math.random().toString(36).slice(2, 7);

async function siteOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  return `${proto}://${host}`;
}

// ---------------- Join (sign up) ----------------
export async function signUpAction(_: FormState, f: FormData): Promise<FormState> {
  if (!supabaseConfigured) return { error: "notConfigured" };
  const lang = langOf(f);
  const type = str(f, "type") === "supplier" ? "seller" : "buyer";
  const fullName = str(f, "fullName");
  const companyName = str(f, "company");
  const country = str(f, "country") || null;
  const email = str(f, "email").toLowerCase();
  const password = str(f, "password");
  if (!fullName || !companyName || !email || password.length < 8) return { error: "missingFields" };

  const sb = await createClient();
  const { data, error } = await sb.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName, role: type, locale: lang },
      emailRedirectTo: `${await siteOrigin()}/auth/callback?next=${encodeURIComponent(href(lang, "/account"))}`,
    },
  });
  if (error) return { error: error.message };
  const user = data.user;
  if (!user || (user.identities && user.identities.length === 0)) return { error: "emailTaken" };

  // Create the company and make this user its owner (server-side, after sign-up succeeded).
  const admin = createAdminClient();
  const { data: company, error: cErr } = await admin
    .from("companies")
    .insert({
      kind: type,
      status: "active",
      legal_name: companyName,
      trade_name_en: companyName,
      slug: `${slugify(companyName) || "company"}-${suffix()}`,
      business_type: type === "seller" ? "manufacturer" : null,
      country_code: country,
      created_by: user.id,
    })
    .select("id")
    .single();
  if (cErr) return { error: cErr.message };
  await admin.from("company_members").insert({ company_id: company.id, user_id: user.id, role: "owner" });
  await admin.from("profiles").update({ default_company_id: company.id, country_code: country }).eq("id", user.id);
  await admin.from("consent_log").insert({ user_id: user.id, consent_type: "terms", granted: true, policy_version: "2026-12" }).then(() => null, () => null);

  if (data.session) redirect(href(lang, "/account"));
  return { ok: "checkEmail" };
}

// ---------------- Sign in / out ----------------
export async function signInAction(_: FormState, f: FormData): Promise<FormState> {
  if (!supabaseConfigured) return { error: "notConfigured" };
  const lang = langOf(f);
  const sb = await createClient();
  const { error } = await sb.auth.signInWithPassword({ email: str(f, "email").toLowerCase(), password: str(f, "password") });
  if (error) return { error: error.message === "Email not confirmed" ? "emailNotConfirmed" : "badLogin" };
  const next = str(f, "next");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : href(lang, "/account"));
}

export async function signOutAction(f: FormData) {
  const sb = await createClient();
  await sb.auth.signOut();
  redirect(href(langOf(f), "/"));
}

// ---------------- Seller: add a product ----------------
export async function addProductAction(_: FormState, f: FormData): Promise<FormState> {
  const lang = langOf(f);
  const acc = await getAccount();
  if (!acc) redirect(href(lang, "/sign-in"));
  if (!acc.company || acc.company.kind === "buyer") return { error: "notSeller" };

  const titleEn = str(f, "titleEn");
  const titleAr = str(f, "titleAr");
  const categorySlug = str(f, "category");
  const moq = Number(str(f, "moq"));
  if (!(titleEn || titleAr) || !categorySlug) return { error: "missingFields" };

  const sb = await createClient();
  const { data: cat } = await sb.from("categories").select("id").eq("slug", categorySlug).maybeSingle();
  if (!cat) return { error: "missingFields" };

  const { error } = await sb.from("products").insert({
    company_id: acc.company.id,
    category_id: cat.id,
    status: "published",
    published_at: new Date().toISOString(),
    slug: `${slugify(titleEn || titleAr) || "product"}-${suffix()}`,
    title_en: titleEn || null,
    title_ar: titleAr || null,
    description_en: str(f, "descEn") || null,
    description_ar: str(f, "descAr") || null,
    moq: Number.isFinite(moq) && moq > 0 ? moq : null,
    moq_unit: str(f, "unit") || null,
  });
  if (error) return { error: error.message };
  return { ok: "productAdded" };
}

// ---------------- Buyer: post a buying request ----------------
export async function postRequestAction(_: FormState, f: FormData): Promise<FormState> {
  const lang = langOf(f);
  const acc = await getAccount();
  if (!acc) redirect(`${href(lang, "/sign-in")}?next=${encodeURIComponent(href(lang, "/post-request"))}`);
  if (!acc.company) return { error: "noCompany" };

  const title = str(f, "product");
  const quantity = Number(str(f, "quantity"));
  const unit = str(f, "unit") || "pcs";
  if (!title || !Number.isFinite(quantity) || quantity <= 0) return { error: "missingFields" };

  const sb = await createClient();
  const categorySlug = str(f, "category");
  const { data: cat } = categorySlug ? await sb.from("categories").select("id").eq("slug", categorySlug).maybeSingle() : { data: null };

  // Inserted server-side for the signed-in member's company. The full buyer-profile gate comes in a later sprint.
  const admin = createAdminClient();
  const { error } = await admin.from("rfqs").insert({
    buyer_company_id: acc.company.id,
    created_by: acc.userId,
    status: "open",
    visibility: "public",
    title,
    category_id: cat?.id ?? null,
    description: str(f, "details") || null,
    quantity,
    unit,
    destination_country: str(f, "country") || null,
  });
  if (error) return { error: error.message };
  return { ok: "requestPosted" };
}
