import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Daily job (vercel.json): marks scheduled articles whose time has passed as published.
 * Scheduled articles already appear on the site at their exact time (the database treats a
 * scheduled article as live once scheduled_at has passed); this job just records the final status.
 * When CRON_SECRET is set in Vercel, only Vercel's scheduler (which sends it) can call this.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    const { data, error } = await createAdminClient().rpc("blog_publish_due");
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (data) revalidatePath("/", "layout");
    return NextResponse.json({ published: data ?? 0 });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
