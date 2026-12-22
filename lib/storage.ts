import "server-only";
import { after } from "next/server";
import { deleteFromCloudinary, uploadToCloudinary } from "./cloudinary";
import { createAdminClient } from "./supabase/server";

const BUCKET = "media";
let ensured = false;

async function ensureBucket() {
  if (ensured) return;
  const sb = createAdminClient();
  const { data } = await sb.storage.getBucket(BUCKET);
  if (!data) await sb.storage.createBucket(BUCKET, { public: true, fileSizeLimit: 3 * 1024 * 1024, allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"] });
  ensured = true;
}

const ext: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Uploads an image file from a form and returns its public URL, or null when there is no usable file. */
export async function uploadImage(file: FormDataEntryValue | null, folder: string): Promise<string | null> {
  if (!file || typeof file === "string" || file.size === 0) return null;
  if (!ext[file.type]) throw new Error("badImage");
  if (file.size > 3 * 1024 * 1024) throw new Error("imageTooBig");
  const name = `${folder}/${crypto.randomUUID()}`;
  const hosted = await uploadToCloudinary(file, name);
  if (hosted) return hosted;
  await ensureBucket();
  const sb = createAdminClient();
  const path = `${name}.${ext[file.type]}`;
  const { error } = await sb.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false, cacheControl: "31536000" });
  if (error) throw new Error(error.message);
  return sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Deletes a public image from wherever it is stored: Cloudinary, or a Supabase bucket for older images. */
async function deleteImage(url: string, folder: string, bucket: string) {
  await deleteFromCloudinary(url, folder);
  const base = `${process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "")}/storage/v1/object/public/${bucket}/`;
  if (!url.startsWith(`${base}${folder}/`)) return;
  const { error } = await createAdminClient().storage.from(bucket).remove([decodeURIComponent(url.slice(base.length))]);
  if (error) throw new Error(error.message);
}

/**
 * Removes image files that no page uses any more, after the response is sent. Only files inside `folder`
 * are touched. A file that can't be removed is logged and never blocks the user.
 */
export function removeImages(urls: (string | null | undefined)[], folder: string, bucket = BUCKET) {
  const mine = [...new Set(urls)].filter((u): u is string => Boolean(u));
  if (!mine.length) return;
  after(async () => {
    const results = await Promise.allSettled(mine.map((u) => deleteImage(u, folder, bucket)));
    for (const r of results) if (r.status === "rejected") console.error("Image file was not removed:", r.reason);
  });
}

const PRIVATE = "private-docs";
let ensuredPrivate = false;

/** Uploads a document to a private bucket and returns its storage path (not a public link). */
export async function uploadPrivate(file: FormDataEntryValue | null, folder: string): Promise<string | null> {
  if (!file || typeof file === "string" || file.size === 0) return null;
  const type = file.type === "application/pdf" ? "pdf" : ext[file.type];
  if (!type) throw new Error("badDocument");
  if (file.size > 3 * 1024 * 1024) throw new Error("imageTooBig");
  const sb = createAdminClient();
  if (!ensuredPrivate) {
    const { data } = await sb.storage.getBucket(PRIVATE);
    if (!data) await sb.storage.createBucket(PRIVATE, { public: false, fileSizeLimit: 3 * 1024 * 1024 });
    ensuredPrivate = true;
  }
  const path = `${folder}/${crypto.randomUUID()}.${type}`;
  const { error } = await sb.storage.from(PRIVATE).upload(path, file, { contentType: file.type });
  if (error) throw new Error(error.message);
  return path;
}

/** Short-lived link to a private document, for admins. */
export async function privateUrl(path: string): Promise<string | null> {
  const { data } = await createAdminClient().storage.from(PRIVATE).createSignedUrl(path, 600);
  return data?.signedUrl ?? null;
}
