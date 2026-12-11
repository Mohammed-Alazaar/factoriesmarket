import { NextResponse } from "next/server";
import { createClient, supabaseConfigured } from "@/lib/supabase/server";

// Database connectivity check: reports row counts and error messages only (no data, no keys).
export const dynamic = "force-dynamic";

export async function GET() {
  if (!supabaseConfigured) return NextResponse.json({ configured: false });
  const sb = await createClient();
  const out: Record<string, unknown> = { configured: true };
  for (const table of ["countries", "categories", "products", "companies", "rfqs"]) {
    const { data, error, status } = await sb.from(table).select("*").limit(50);
    out[table] = error ? { status, error: error.message, code: error.code, hint: error.hint } : { status, rows: data?.length ?? 0 };
  }
  return NextResponse.json(out);
}
