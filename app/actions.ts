"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAccount } from "@/lib/account";
import { track } from "@/lib/analytics/server";
import { href, isLang, type Lang } from "@/lib/i18n";
import { ensureCompany, type PendingCompany } from "@/lib/company";
import { createAdminClient, createClient, createEmailLinkClient, supabaseConfigured } from "@/lib/supabase/server";
import { buyerGate } from "@/lib/score";
import { notify } from "@/lib/session";

/** Only same-site paths are accepted as a place to return to. */
const safeNext = (v: string, fallback: string) => (v.startsWith("/") && !v.startsWith("//") ? v : fallback);

export type FormState = { error?: string; ok?: string } | undefined;

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const langOf = (f: FormData): Lang => {
  const l = str(f, "lang");
  return isLang(l) ? l : "en";
};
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
  const next = safeNext(str(f, "next"), href(lang, "/dashboard"));
  const businessTypes = ["manufacturer", "trading_company", "manufacturer_and_trader", "agent", "service_provider"];
  const businessType = businessTypes.includes(str(f, "businessType")) ? str(f, "businessType") : "manufacturer";

  const pending: PendingCompany = { name: companyName, kind: type, country, business_type: type === "seller" ? businessType : null };
  const { data, error } = await createEmailLinkClient().auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName, role: type, locale: lang, pending_company: pending },
      emailRedirectTo: `${await siteOrigin()}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });
  if (error) return { error: error.message };
  const user = data.user;
  if (!user || (user.identities && user.identities.length === 0)) return { error: "emailTaken" };

  // The company is created once the email is confirmed (lib/company.ts), so unconfirmed sign-ups are never listed.
  const admin = createAdminClient();
  await admin.from("profiles").update({ country_code: country }).eq("id", user.id);
  await admin.from("consent_log").insert({ user_id: user.id, consent_type: "terms", granted: true, policy_version: "2026-12" }).then(() => null, () => null);

  const freeMail = /@(gmail|yahoo|hotmail|outlook|live|icloud|aol|proton(mail)?|yandex|mail)\./i.test(email);
  await track("signup_completed", { role: type, country, email_domain_type: freeMail ? "free" : "company", locale: lang }, user.id);

  if (data.session) {
    // Only when email confirmation is turned off in Supabase.
    await (await createClient()).auth.setSession(data.session);
    await ensureCompany(user);
    redirect(next);
  }
  return { ok: "checkEmail" };
}

// ---------------- Sign in / out ----------------
export async function signInAction(_: FormState, f: FormData): Promise<FormState> {
  if (!supabaseConfigured) return { error: "notConfigured" };
  const lang = langOf(f);
  const sb = await createClient();
  const { data, error } = await sb.auth.signInWithPassword({ email: str(f, "email").toLowerCase(), password: str(f, "password") });
  if (error) {
    const reason = error.message === "Email not confirmed" ? "emailNotConfirmed" : "badLogin";
    await track("login_failed", { method: "email", failure_reason: reason, locale: lang });
    return { error: reason };
  }
  await ensureCompany(data.user);
  await track("login_succeeded", { method: "email", locale: lang }, data.user?.id);
  redirect(safeNext(str(f, "next"), href(lang, "/dashboard")));
}

// ---------------- Forgot / reset password ----------------
export async function forgotPasswordAction(_: FormState, f: FormData): Promise<FormState> {
  if (!supabaseConfigured) return { error: "notConfigured" };
  const lang = langOf(f);
  const email = str(f, "email").toLowerCase();
  if (!email) return { error: "missingFields" };
  // The reply is the same whether or not the address has an account, so nobody can probe for members.
  await createEmailLinkClient().auth.resetPasswordForEmail(email, { redirectTo: `${await siteOrigin()}/auth/callback?next=${encodeURIComponent(href(lang, "/reset-password"))}` });
  return { ok: "resetSent" };
}

export async function resendConfirmationAction(_: FormState, f: FormData): Promise<FormState> {
  if (!supabaseConfigured) return { error: "notConfigured" };
  const lang = langOf(f);
  const email = str(f, "email").toLowerCase();
  if (!email) return { error: "missingFields" };
  // Same reply for every address, as above.
  await createEmailLinkClient().auth.resend({ type: "signup", email, options: { emailRedirectTo: `${await siteOrigin()}/auth/callback?next=${encodeURIComponent(href(lang, "/dashboard"))}` } });
  return { ok: "confirmSent" };
}

export async function resetPasswordAction(_: FormState, f: FormData): Promise<FormState> {
  if (!supabaseConfigured) return { error: "notConfigured" };
  const lang = langOf(f);
  const password = str(f, "password");
  if (password.length < 8) return { error: "missingFields" };
  if (password !== str(f, "confirm")) return { error: "passwordsDiffer" };
  const sb = await createClient();
  const { data } = await sb.auth.getUser();
  if (!data.user) return { error: "resetExpired" };
  const { error } = await sb.auth.updateUser({ password });
  if (error) return { error: error.message };
  redirect(`${href(lang, "/dashboard")}`);
}

export async function signOutAction(f: FormData) {
  const sb = await createClient();
  await sb.auth.signOut();
  redirect(href(langOf(f), "/"));
}

// ---------------- Buyer: post a buying request ----------------
export async function postRequestAction(_: FormState, f: FormData): Promise<FormState> {
  const lang = langOf(f);
  const acc = await getAccount();
  // The form keeps a draft in the browser, so nothing typed is lost on the way through sign-in.
  if (!acc) redirect(`${href(lang, "/sign-in")}?next=${encodeURIComponent(href(lang, "/post-request"))}`);
  if (!acc.company) return { error: "noCompany" };
  const gate = await buyerGate(acc.company.id, acc.company.kind, acc.userId);
  if (!gate.ok) return { error: "profileGate" };

  const title = str(f, "product");
  const quantity = Number(str(f, "quantity"));
  const unit = str(f, "unit") || "pcs";
  if (!title || !Number.isFinite(quantity) || quantity <= 0) return { error: "missingFields" };

  const sb = await createClient();
  const categorySlug = str(f, "category");
  const { data: cat } = categorySlug ? await sb.from("categories").select("id").eq("slug", categorySlug).maybeSingle() : { data: null };

  // Inserted server-side for the signed-in member's company. The full buyer-profile gate comes in a later sprint.
  const admin = createAdminClient();
  const { data: rfq, error } = await admin.from("rfqs").insert({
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
    destination_port: str(f, "port") || null,
    target_price: Number(str(f, "targetPrice")) > 0 ? Number(str(f, "targetPrice")) : null,
    currency: str(f, "currency") || "USD",
    incoterm: ["EXW", "FCA", "FOB", "CFR", "CIF", "DAP", "DDP"].includes(str(f, "incoterm")) ? str(f, "incoterm") : null,
    deadline: /^\d{4}-\d{2}-\d{2}$/.test(str(f, "deadline")) ? str(f, "deadline") : null,
    recurrence: ["one_off", "monthly", "quarterly", "yearly"].includes(str(f, "recurrence")) ? str(f, "recurrence") : "one_off",
  }).select("id").single();
  if (error) return { error: error.message };

  // Match suppliers that sell in this category, or chose it as a main category on their profile.
  if (cat?.id) {
    // Match the chosen category, its sub-categories, and its parent sector.
    const { data: rel } = await admin.from("categories").select("id,parent_id").or(`id.eq.${cat.id},parent_id.eq.${cat.id}`);
    const matchIds = new Set<string>([cat.id]);
    for (const r of rel ?? []) { matchIds.add(r.id); if (r.parent_id) matchIds.add(r.parent_id); }
    const [{ data: sellers }, { data: declared }] = await Promise.all([
      admin
        .from("products")
        .select("company_id,companies!inner(status)")
        .in("category_id", [...matchIds])
        .eq("status", "published")
        .eq("companies.status", "active")
        .neq("company_id", acc.company.id)
        .limit(500),
      admin
        .from("seller_categories")
        .select("company_id,companies!inner(status)")
        .in("category_id", [...matchIds])
        .eq("companies.status", "active")
        .neq("company_id", acc.company.id)
        .limit(500),
    ]);
    const ids = [...new Set([...(sellers ?? []), ...(declared ?? [])].map((x) => x.company_id as string))].slice(0, 100);
    if (ids.length) {
      await admin.from("rfq_recipients").insert(ids.map((seller_company_id) => ({ rfq_id: rfq.id, seller_company_id, notified_at: new Date().toISOString() }))).then(() => null, () => null);
      const { data: members } = await admin.from("company_members").select("user_id").in("company_id", ids);
      const users = [...new Set((members ?? []).map((m) => m.user_id as string))];
      await notify(users, "new_rfq", { rfq_id: rfq.id, title, quantity: `${quantity} ${unit}` });
    }
  }
  await track(
    "rfq_created",
    { rfq_id: rfq.id, category_id: cat?.id ?? null, quantity, unit, destination_country: str(f, "country") || null, company_id: acc.company.id, locale: lang },
    acc.userId,
  );
  redirect(`${href(lang, `/dashboard/requests/${rfq.id}`)}`);
}

// ---------------- Cookie consent ----------------
export async function recordConsentAction(granted: boolean, lang: string) {
  const acc = await getAccount();
  if (acc && supabaseConfigured) {
    const admin = createAdminClient();
    await admin.from("consent_log").insert({ user_id: acc.userId, consent_type: "analytics", granted, policy_version: "2026-12" });
  }
  await track("consent_updated", { analytics: granted, policy_version: "2026-12", locale: lang }, granted ? acc?.userId : null);
}
