import "server-only";
import type { Metadata } from "next";
import type { Lang } from "@/lib/i18n";
import { localPath, siteUrl } from "@/lib/site";
import { mediaUrl, type FullArticle } from "./data";
import { plainText } from "./markdown";

export const articlePath = (slug: string) => `/articles/${slug}`;
export const decodeSlug = (s: string) => {
  try {
    return decodeURIComponent(s).normalize("NFC");
  } catch {
    return s;
  }
};

/** Title, description, canonical, hreflang (each language has its own slug) and social preview for an article. */
export function articleMetadata(a: FullArticle, lang: Lang): Metadata {
  const t = a.t;
  const own = localPath(lang, articlePath(t.slug));
  const languages: Record<string, string> = { [lang]: own };
  if (a.other) languages[a.other.language] = localPath(a.other.language, articlePath(a.other.slug));
  languages["x-default"] = languages.en ?? own;
  const title = t.seo_title || t.title;
  const description = t.meta_description || t.excerpt || undefined;
  const cover = mediaUrl(t.cover_image_path);
  return {
    title: { absolute: title },
    description,
    keywords: t.secondary_keywords?.length ? t.secondary_keywords : undefined,
    alternates: { canonical: t.canonical_url || own, languages },
    robots: t.is_indexable ? { index: true, follow: true, "max-image-preview": "large" } : { index: false, follow: true },
    openGraph: {
      type: "article",
      title: t.og_title || title,
      description: t.og_description || description,
      url: own,
      locale: lang === "ar" ? "ar_JO" : "en_US",
      publishedTime: a.publishedAt,
      modifiedTime: a.updatedAt,
      authors: t.author_display_name ? [t.author_display_name] : undefined,
      tags: t.secondary_keywords,
      ...(cover ? { images: [{ url: cover, alt: t.cover_image_alt ?? "" }] } : {}),
    },
    twitter: { card: cover ? "summary_large_image" : "summary", title: t.og_title || title, description: t.og_description || description, ...(cover ? { images: [cover] } : {}) },
  };
}

export type Crumb = { name: string; path?: string };

export const breadcrumbLd = (lang: Lang, items: Crumb[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map((c, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: c.name,
    ...(c.path ? { item: `${siteUrl}${localPath(lang, c.path)}` } : {}),
  })),
});

/** BlogPosting (Article) and, when the page shows FAQs, FAQPage structured data. Both match what is visible on the page. */
export function articleLd(a: FullArticle, lang: Lang, section: string | null) {
  const t = a.t;
  const url = `${siteUrl}${localPath(lang, articlePath(t.slug))}`;
  const cover = mediaUrl(t.cover_image_path);
  const out: unknown[] = [
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      "@id": `${url}#article`,
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      headline: (t.h1 || t.title).slice(0, 110),
      name: t.title,
      description: t.meta_description || t.excerpt || undefined,
      inLanguage: lang,
      datePublished: a.publishedAt,
      dateModified: a.updatedAt,
      ...(cover ? { image: [cover] } : { image: [`${siteUrl}/tawreedy-share.png`] }),
      author: t.author_display_name ? { "@type": "Person", name: t.author_display_name } : { "@type": "Organization", name: "Tawreedy", url: siteUrl },
      publisher: { "@type": "Organization", name: "Tawreedy", url: siteUrl, logo: { "@type": "ImageObject", url: `${siteUrl}/icon-512.png` } },
      ...(section ? { articleSection: section } : {}),
      ...(t.secondary_keywords?.length ? { keywords: t.secondary_keywords.join(", ") } : {}),
      ...(a.cluster.productName ? { about: { "@type": "Thing", name: lang === "ar" ? a.cluster.productNameAr || a.cluster.productName : a.cluster.productName } } : {}),
      ...(a.sources.length ? { citation: a.sources.map((s) => ({ "@type": "CreativeWork", name: s.source_title, url: s.source_url })) } : {}),
      ...(t.reading_time_minutes ? { timeRequired: `PT${t.reading_time_minutes}M` } : {}),
    },
  ];
  if (a.faqs.length) {
    out.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: a.faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: plainText(f.answer) } })),
    });
  }
  return out;
}
