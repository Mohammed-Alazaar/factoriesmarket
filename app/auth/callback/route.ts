import { NextResponse, type NextRequest } from "next/server";
import { ensureCompany } from "@/lib/company";
import { createClient } from "@/lib/supabase/server";

// Links in the confirmation and password reset emails land here, on whatever device they are opened.
// Supabase puts the session after the "#", which only the browser can read, so GET returns a tiny page
// (no analytics, nothing else on it) that posts it back; POST signs the member in and moves on.

const safeNext = (v: string | null) => (v && v.startsWith("/") && !v.startsWith("//") && !v.includes("\\") ? v : "/dashboard");

/** Where to go when a link is expired, already used or incomplete. */
function failedPath(next: string) {
  const ar = next === "/ar" || next.startsWith("/ar/");
  const page = next.endsWith("/reset-password") ? "/forgot-password" : "/resend-confirmation";
  return `${ar ? "/ar" : ""}${page}?expired=1`;
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const next = safeNext(url.searchParams.get("next"));
  const failed = failedPath(next);
  const code = url.searchParams.get("code");
  if (code) {
    // Links sent before this page existed.
    const sb = await createClient();
    const { data, error } = await sb.auth.exchangeCodeForSession(code);
    if (error) return NextResponse.redirect(new URL(failed, url.origin));
    await ensureCompany(data.user);
    return NextResponse.redirect(new URL(next, url.origin));
  }
  const js = (v: string) => JSON.stringify(v).replace(/</g, "\\u003c");
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tawreedy</title></head><body>
<form method="post" action="/auth/callback"><input type="hidden" name="access_token"><input type="hidden" name="refresh_token"><input type="hidden" name="next"></form>
<script>(function(){var h=new URLSearchParams(location.hash.slice(1)),a=h.get("access_token"),r=h.get("refresh_token");history.replaceState(null,"","/auth/callback");
if(!a||!r){location.replace(${js(failed)});return}var f=document.forms[0];f.access_token.value=a;f.refresh_token.value=r;f.next.value=${js(next)};f.submit()})()</script>
<noscript>Please turn on JavaScript and open the link again. يرجى تفعيل JavaScript ثم فتح الرابط مرة أخرى.</noscript></body></html>`;
  return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "same-origin" } });
}

export async function POST(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const origin = request.headers.get("origin");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) return new NextResponse("Forbidden", { status: 403 });
  const f = await request.formData();
  const next = safeNext(String(f.get("next") ?? ""));
  const sb = await createClient();
  const { data, error } = await sb.auth.setSession({ access_token: String(f.get("access_token") ?? ""), refresh_token: String(f.get("refresh_token") ?? "") });
  if (error || !data.user) return NextResponse.redirect(new URL(failedPath(next), origin), 303);
  await ensureCompany(data.user);
  return NextResponse.redirect(new URL(next, origin), 303);
}
