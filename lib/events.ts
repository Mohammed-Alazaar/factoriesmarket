import "server-only";
import { after } from "next/server";
import { supabaseConfigured, createAdminClient } from "./supabase/server";

/**
 * First-party counters for supplier statistics (profile and product views).
 * Written after the response is sent; failures never affect the page.
 */
export function logEvent(name: string, data: { companyId?: string | null; userId?: string | null; properties?: Record<string, unknown> }) {
  if (!supabaseConfigured || !process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  after(async () => {
    try {
      await createAdminClient().from("events").insert({ event_name: name, company_id: data.companyId ?? null, user_id: data.userId ?? null, properties: data.properties ?? {} });
    } catch {
      /* ignore */
    }
  });
}

/** Search log for demand data (what buyers look for, and what returns nothing). */
export function logSearch(data: { query: string; lang: string; scope: string; results: number; userId?: string | null; companyId?: string | null; filters?: Record<string, unknown> }) {
  if (!supabaseConfigured || !process.env.SUPABASE_SERVICE_ROLE_KEY || !data.query) return;
  after(async () => {
    try {
      await createAdminClient().from("search_logs").insert({
        query_raw: data.query.slice(0, 200),
        query_normalized: data.query.toLowerCase().trim().slice(0, 200),
        language: data.lang,
        user_id: data.userId ?? null,
        company_id: data.companyId ?? null,
        filters: { scope: data.scope, ...(data.filters ?? {}) },
        result_count: data.results,
      });
    } catch {
      /* ignore */
    }
  });
}
