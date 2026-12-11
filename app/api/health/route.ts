import { NextResponse } from "next/server";
import { createClient, supabaseConfigured } from "@/lib/supabase/server";

// Database connectivity check: reports row counts and error messages only (no data, no keys).
export const dynamic = "force-dynamic";

export async function GET() {
  if (!supabaseConfigured) return NextResponse.json({ configured: false });
  const sb = await createClient();
  const out: Record<string, unknown> = { configured: true };
  for (const table of ["countries", "categories", "products", "companies", "rfqs"]) {
    const { count, error } = await sb.from(table).select("*", { count: "exact", head: true });
    out[table] = error ? { error: error.message, code: error.code } : { count };
  }
  return NextResponse.json(out);
}
