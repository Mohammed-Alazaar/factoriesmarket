import "server-only";
import type { User } from "@supabase/supabase-js";
import { createAdminClient } from "./supabase/server";

/** Company details typed on the join form, kept with the account until the email is confirmed. */
export type PendingCompany = { name: string; kind: "buyer" | "seller"; country: string | null; business_type: string | null };

const businessTypes = ["manufacturer", "trading_company", "manufacturer_and_trader", "agent", "service_provider"];

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9؀-ۿ]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

/**
 * Creates the member's company from the join form the first time they arrive signed in, which needs a
 * confirmed email. Nothing is listed publicly before that. If it fails, the dashboard asks for the company.
 */
export async function ensureCompany(user: User): Promise<void> {
  const p = user.user_metadata?.pending_company as Partial<PendingCompany> | null | undefined;
  const name = String(p?.name ?? "").trim().slice(0, 200);
  if (!p || !name || !user.email_confirmed_at) return;
  const admin = createAdminClient();
  const { data: member, error: mErr } = await admin.from("company_members").select("company_id").eq("user_id", user.id).limit(1).maybeSingle();
  if (mErr) return;
  if (!member) {
    const kind = p.kind === "seller" ? "seller" : "buyer";
    const country = /^[A-Z]{2}$/.test(String(p.country ?? "")) ? p.country : null;
    const { data: company, error } = await admin
      .from("companies")
      .insert({
        kind,
        status: "active",
        legal_name: name,
        trade_name_en: name,
        slug: `${slugify(name) || "company"}-${Math.random().toString(36).slice(2, 7)}`,
        business_type: kind === "seller" ? (businessTypes.includes(String(p.business_type)) ? p.business_type : "manufacturer") : null,
        country_code: country,
        created_by: user.id,
      })
      .select("id")
      .single();
    if (error) return;
    await admin.from("company_members").insert({ company_id: company.id, user_id: user.id, role: "owner" });
    await admin.from("profiles").update({ default_company_id: company.id }).eq("id", user.id);
  }
  await admin.auth.admin.updateUserById(user.id, { user_metadata: { pending_company: null } });
}
