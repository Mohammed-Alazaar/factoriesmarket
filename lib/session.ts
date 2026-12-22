import "server-only";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { getAccount, isBuyerKind, isSellerKind, type Account } from "./account";
import { href, isLang, type Lang } from "./i18n";
import { createAdminClient } from "./supabase/server";
import { mailFor, recipients, sendEmail } from "./email";

export type WithCompany = Account & { company: NonNullable<Account["company"]> };

/** Server-side database access with the secret key. Every caller checks who the user is first. */
export const db = () => createAdminClient();

export async function requireAccount(lang: Lang, next: string): Promise<Account> {
  const acc = await getAccount();
  if (!acc) redirect(`${href(lang, "/sign-in")}?next=${encodeURIComponent(href(lang, next))}`);
  return acc;
}

export async function requireCompany(lang: Lang, next: string): Promise<WithCompany> {
  const acc = await requireAccount(lang, next);
  if (!acc.company) redirect(href(lang, "/dashboard"));
  return acc as WithCompany;
}

export async function requireSeller(lang: Lang, next: string): Promise<WithCompany> {
  const acc = await requireCompany(lang, next);
  if (!isSellerKind(acc.company.kind)) redirect(href(lang, "/dashboard/company"));
  return acc;
}

export async function requireBuyer(lang: Lang, next: string): Promise<WithCompany> {
  const acc = await requireCompany(lang, next);
  if (!isBuyerKind(acc.company.kind)) redirect(href(lang, "/dashboard/company"));
  return acc;
}

export async function requireAdmin(lang: Lang): Promise<Account> {
  const acc = await requireAccount(lang, "/admin");
  if (!acc.isAdmin) notFound();
  return acc;
}

export const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
export const num = (f: FormData, k: string) => {
  const v = str(f, k);
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
export const list = (f: FormData, k: string) => f.getAll(k).map(String).filter(Boolean);
export const langOf = (f: FormData): Lang => {
  const l = str(f, "lang");
  return isLang(l) ? l : "en";
};
export const isUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

export function refresh() {
  revalidatePath("/", "layout");
}

/** Safe in-site redirect target from a form field. */
export function back(f: FormData, fallback: string): never {
  const to = str(f, "back");
  redirect(to.startsWith("/") && !to.startsWith("//") ? to : fallback);
}

/** In-app notification for each user, plus an email for the types that need one (when email is set up). */
export async function notify(userIds: string[], type: string, payload: Record<string, unknown>) {
  if (!userIds.length) return;
  await db().from("notifications").insert(userIds.map((user_id) => ({ user_id, type, payload }))).then(() => null, () => null);
  if (!mailFor(type, payload, "en")) return;
  // After the reply, so nobody waits for the mail server.
  after(async () => {
    try {
      const people = await recipients(userIds);
      await Promise.all(people.map((r) => sendEmail(r.email, mailFor(type, payload, r.lang)!)));
    } catch {
      // Email is best effort: the in-app notification is already saved.
    }
  });
}

export async function companyUserIds(companyId: string): Promise<string[]> {
  const { data } = await db().from("company_members").select("user_id").eq("company_id", companyId);
  return (data ?? []).map((r) => r.user_id as string);
}

export async function audit(adminId: string, action: string, targetType: string, targetId: string | null, details: Record<string, unknown> = {}) {
  await db().from("admin_audit_log").insert({ admin_id: adminId, action, target_type: targetType, target_id: targetId, details }).then(() => null, () => null);
}
