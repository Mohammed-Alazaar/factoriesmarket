import { createServerClient } from "@supabase/ssr";
import { createClient as createJsClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabaseConfigured = Boolean(url && anon);

/** Supabase client acting as the signed-in visitor (RLS applies). */
export async function createClient() {
  const store = await cookies();
  return createServerClient(url!, anon!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Called from a Server Component: cookies are read-only there. The proxy refreshes sessions.
        }
      },
    },
  });
}

/** For requests that send an email link (confirm, reset): the link then works in any browser or device, not only this one. */
export function createEmailLinkClient() {
  return createJsClient(url!, anon!, { auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false } });
}

/** Server-only client with the secret key. Bypasses RLS: only use after checking who the user is. */
export function createAdminClient() {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secret) throw new Error("Supabase secret key is not configured");
  return createJsClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function getUser() {
  if (!supabaseConfigured) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

/** Anonymous client without cookies (public data only, RLS applies). For the sitemap and other routes with no visitor. */
export function createPublicClient() {
  return createJsClient(url!, anon!, { auth: { persistSession: false, autoRefreshToken: false } });
}
