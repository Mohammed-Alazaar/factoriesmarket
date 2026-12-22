// Addresses of website images. Safe to import anywhere (no keys, no server code).

/** Every image the site puts on Cloudinary lives under this folder. */
export const IMAGE_ROOT = "tawreedy";

// One small size for every list and thumbnail, in one format: Cloudinary counts each size and
// format of a photo against the monthly plan, so adding another size here costs credits.
// The .webp ending is what makes Cloudinary send WebP.
const SMALL = "c_limit,q_auto,w_400";
const ours = new RegExp(`^(https://res\\.cloudinary\\.com/[^/]+/image/upload/)(v\\d+/${IMAGE_ROOT}/[^?#]+)\\.[a-z0-9]+$`, "i");

/** The small version of an image. Images that are not in our Cloudinary folder are returned unchanged. */
export function smallImage(url: string): string {
  return url.replace(ours, `$1${SMALL}/$2.webp`);
}

/** Cloudinary's id for one of our images, or null for any other address. */
export function cloudinaryId(url: string, cloudName: string): string | null {
  const m = ours.exec(url);
  if (!m || m[1] !== `https://res.cloudinary.com/${cloudName}/image/upload/`) return null;
  return m[2].replace(/^v\d+\//, "");
}
