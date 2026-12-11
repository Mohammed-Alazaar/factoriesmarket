import "server-only";
import { cookies } from "next/headers";
import { after } from "next/server";
import { PostHog } from "posthog-node";

const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com";
let client: PostHog | null = null;

function ph() {
  if (!key) return null;
  client ??= new PostHog(key, { host, flushAt: 1, flushInterval: 0 });
  return client;
}

export const CONSENT_COOKIE = "fm_consent";

/** The browser's PostHog id, only when the visitor accepted analytics cookies. */
async function browserDistinctId(): Promise<string | null> {
  const store = await cookies();
  if (store.get(CONSENT_COOKIE)?.value !== "granted" || !key) return null;
  const raw = store.get(`ph_${key}_posthog`)?.value;
  if (!raw) return null;
  try {
    return (JSON.parse(decodeURIComponent(raw)).distinct_id as string) ?? null;
  } catch {
    return null;
  }
}

/**
 * Send a server-side event (business events that ad-blockers must not drop).
 * Signed-in users are tracked by user id. Visitors who did not accept analytics
 * are counted anonymously, with no person profile and no IP-based location.
 */
export async function track(event: string, properties: Record<string, unknown> = {}, userId?: string | null) {
  const c = ph();
  if (!c) return;
  const distinctId = userId || (await browserDistinctId());
  const anonymous = !distinctId;
  after(async () => {
    try {
      await c.captureImmediate({
        distinctId: distinctId ?? crypto.randomUUID(),
        event,
        properties: { ...properties, source: "server", $process_person_profile: !anonymous },
        disableGeoip: anonymous,
      });
    } catch {
      // Analytics must never break the site.
    }
  });
}
