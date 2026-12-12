import type { Metadata } from "next";
import type { Lang } from "./i18n";

/** Public address of the site, used for canonical links, the sitemap and social previews. */
export const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
  "https://www.tawreedy.com"
).replace(/\/$/, "");

/** Path in a given language: English at the root, Arabic under /ar. */
export const localPath = (lang: Lang, path: string) => (lang === "ar" ? `/ar${path === "/" ? "" : path}` : path);

/** Canonical link plus the English/Arabic alternates for a page. */
export function alternates(lang: Lang, path: string): Metadata["alternates"] {
  return {
    canonical: localPath(lang, path),
    languages: { en: localPath("en", path), ar: localPath("ar", path), "x-default": localPath("en", path) },
  };
}

/** Social preview image used when a page has no picture of its own. */
export const defaultImage = "/tawreedy-share.png";
export const defaultImageMeta = { url: defaultImage, width: 1200, height: 630, type: "image/png", alt: "Tawreedy" };

/** Standard page metadata: title, description, canonical, and social preview. */
export function pageMeta(lang: Lang, path: string, title: string, description?: string, image?: string | null): Metadata {
  return {
    title,
    description,
    alternates: alternates(lang, path),
    openGraph: {
      title,
      description,
      url: localPath(lang, path),
      images: [image ? { url: image } : defaultImageMeta],
    },
    twitter: { card: image ? "summary" : "summary_large_image", title, description, images: [image || defaultImage] },
  };
}

export const noIndex: Metadata = { robots: { index: false, follow: false } };

/** Inline JSON-LD (structured data for search engines). */
export const jsonLd = (data: unknown) => ({ __html: JSON.stringify(data).replace(/</g, "\\u003c") });
