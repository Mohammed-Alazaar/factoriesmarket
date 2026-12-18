import { cache } from "react";
import { createClient, supabaseConfigured } from "./supabase/server";

export type CompanyKind = "buyer" | "seller" | "both";
export type Account = {
  userId: string;
  email: string;
  fullName: string;
  role: "buyer" | "seller" | "both" | "admin";
  isAdmin: boolean;
  company: { id: string; name: string; kind: CompanyKind; status: string; verification: string; logo: string | null } | null;
};

/** The signed-in user with their profile and first company, or null. */
export const getAccount = cache(async (): Promise<Account | null> => {
  if (!supabaseConfigured) return null;
  const sb = await createClient();
  // The proxy has already refreshed the session; getClaims() verifies the token (locally with Supabase's
  // newer signing keys) instead of asking the Auth server again on every page.
  const { data: auth } = await sb.auth.getClaims();
  const claims = auth?.claims;
  if (!claims?.sub) return null;
  const user = { id: claims.sub, email: claims.email, user_metadata: claims.user_metadata as Record<string, unknown> | undefined };
  const [{ data: profile }, { data: member }] = await Promise.all([
    sb.from("profiles").select("full_name,role,default_company_id,is_admin").eq("id", user.id).maybeSingle(),
    sb
      .from("company_members")
      .select("company:companies(id,legal_name,trade_name_en,kind,status,verification_level,logo_url)")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle(),
  ]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const c = (member as any)?.company;
  return {
    userId: user.id,
    email: user.email ?? "",
    fullName: profile?.full_name ?? (user.user_metadata?.full_name as string) ?? "",
    role: (profile?.role as Account["role"]) ?? "buyer",
    isAdmin: Boolean(profile?.is_admin),
    company: c
      ? { id: c.id, name: c.trade_name_en || c.legal_name, kind: c.kind, status: c.status, verification: c.verification_level, logo: c.logo_url }
      : null,
  };
});

export const isSellerKind = (k?: CompanyKind | null) => k === "seller" || k === "both";
export const isBuyerKind = (k?: CompanyKind | null) => k === "buyer" || k === "both";
