// Cloudinary holds the public website images: product photos, logos, covers and article images.
// Private documents never go here. Without the three CLOUDINARY_ variables the site uses Supabase Storage.
import "server-only";
import { createHash } from "node:crypto";
import { cloudinaryId, IMAGE_ROOT } from "./images";

function config() {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const key = process.env.CLOUDINARY_API_KEY?.trim();
  const secret = process.env.CLOUDINARY_API_SECRET?.trim();
  return cloud && key && secret ? { cloud, key, secret } : null;
}

export const cloudinaryConfigured = () => config() !== null;

/** Signs the parameters the way Cloudinary expects: sorted by name, "&" escaped, secret at the end. */
export function sign(params: Record<string, string>, secret: string): string {
  const text = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`.replace(/&/g, "%26"))
    .join("&");
  return createHash("sha1").update(text + secret).digest("hex");
}

async function call(method: "upload" | "destroy", params: Record<string, string>, file?: File) {
  const c = config();
  if (!c) throw new Error("Cloudinary is not configured");
  const signed = { ...params, timestamp: String(Math.floor(Date.now() / 1000)) };
  const body = new FormData();
  for (const [k, v] of Object.entries(signed)) body.set(k, v);
  body.set("signature", sign(signed, c.secret));
  body.set("api_key", c.key);
  if (file) body.set("file", file);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(c.cloud)}/image/${method}`, { method: "POST", body, cache: "no-store", signal: AbortSignal.timeout(20_000) });
  const data = (await res.json().catch(() => ({}))) as { secure_url?: string; result?: string; error?: { message?: string } };
  if (!res.ok || data.error) {
    const message = data.error?.message ?? "no details";
    if (res.status === 400 && /invalid image/i.test(message)) throw new Error("badImage");
    throw new Error(`Cloudinary ${method} failed (${res.status}): ${message}`);
  }
  return data;
}

/**
 * Uploads an image and returns its public address. Returns null when Cloudinary is not set up or can't
 * take the image right now (for example the plan is used up), so the caller can store it in Supabase.
 * `maxSide` makes a larger image smaller before it is stored.
 */
export async function uploadToCloudinary(file: File, name: string, maxSide?: number): Promise<string | null> {
  if (!cloudinaryConfigured()) return null;
  try {
    const { secure_url } = await call("upload", {
      public_id: `${IMAGE_ROOT}/${name}`,
      ...(maxSide ? { transformation: `c_limit,h_${maxSide},w_${maxSide}` } : {}),
    }, file);
    if (!secure_url) throw new Error("Cloudinary upload returned no address");
    return secure_url;
  } catch (e) {
    if (e instanceof Error && e.message === "badImage") throw e;
    console.error("Image stored in Supabase instead of Cloudinary:", e);
    return null;
  }
}

/** Deletes one of our images. `folder` must match, so a wrong address can't remove someone else's image. */
export async function deleteFromCloudinary(url: string, folder: string): Promise<void> {
  const c = config();
  const id = c && cloudinaryId(url, c.cloud);
  if (!id || !id.startsWith(`${IMAGE_ROOT}/${folder}/`)) return;
  await call("destroy", { public_id: id, invalidate: "true" });
}
