// Publishing checklist. Used by the editor (to show what is missing) and by the server actions
// (Approve, Schedule and Publish refuse while any "block" item fails).
import { citedNumbers, wordCount, type Block } from "./markdown";

export const LANGS = ["en", "ar"] as const;
export type ArticleLang = (typeof LANGS)[number];

export type ReadyTranslation = {
  language: string;
  title: string | null;
  slug: string | null;
  seo_title: string | null;
  meta_description: string | null;
  h1: string | null;
  excerpt: string | null;
  content: Block[] | null;
  cover_image_path: string | null;
  cover_image_alt: string | null;
  canonical_url: string | null;
};
export type ReadySource = { ref_number: number; verification_status: string; source_url: string; source_type: string };
export type ReadyInput = {
  primary_keyword: string | null;
  translations: ReadyTranslation[];
  sources: ReadySource[];
  brokenLinks: number;
  duplicatePrimary: boolean;
  reviewed: boolean;
};
export type Check = { key: string; ok: boolean; level: "block" | "warn"; en: string; ar: string };

const filled = (v: string | null | undefined) => Boolean(v && v.trim());

export function checkArticle(a: ReadyInput, { forPublish = true } = {}): Check[] {
  const out: Check[] = [];
  const add = (key: string, ok: boolean, level: Check["level"], en: string, ar: string) => out.push({ key, ok, level, en, ar });

  add("keyword", filled(a.primary_keyword), "block", "Primary keyword set", "تم تحديد الكلمة المفتاحية الرئيسية");
  add("cannibal", !a.duplicatePrimary, "block", "No other article targets the same primary keyword", "لا يوجد مقال آخر يستهدف نفس الكلمة المفتاحية");

  for (const lang of LANGS) {
    const L = lang === "en" ? { en: "English", ar: "الإنجليزية" } : { en: "Arabic", ar: "العربية" };
    const t = a.translations.find((x) => x.language === lang);
    const blocks = t?.content ?? [];
    add(`${lang}-exists`, Boolean(t), "block", `${L.en} translation exists`, `الترجمة ${L.ar} موجودة`);
    if (!t) continue;
    add(`${lang}-basics`, filled(t.title) && filled(t.slug) && filled(t.h1), "block", `${L.en}: title, H1 and URL slug`, `${L.ar}: العنوان وH1 والرابط`);
    add(`${lang}-seo`, filled(t.seo_title) && filled(t.meta_description), "block", `${L.en}: SEO title and meta description`, `${L.ar}: عنوان SEO والوصف`);
    const st = (t.seo_title ?? "").length;
    add(`${lang}-seo-len`, st === 0 || (st >= 20 && st <= 65), "warn", `${L.en}: SEO title is 20–65 characters (now ${st})`, `${L.ar}: عنوان SEO بين 20 و65 حرفاً (حالياً ${st})`);
    const md = (t.meta_description ?? "").length;
    add(`${lang}-meta-len`, md === 0 || (md >= 70 && md <= 165), "warn", `${L.en}: meta description is 70–165 characters (now ${md})`, `${L.ar}: الوصف بين 70 و165 حرفاً (حالياً ${md})`);
    const words = wordCount(blocks);
    add(`${lang}-content`, words >= 150, "block", `${L.en}: main content written (${words} words)`, `${L.ar}: المحتوى الرئيسي مكتوب (${words} كلمة)`);
    add(`${lang}-depth`, words >= 600, "warn", `${L.en}: in-depth content, 600+ words`, `${L.ar}: محتوى معمّق، أكثر من 600 كلمة`);
    add(`${lang}-h2`, blocks.some((b) => b.type === "heading"), "warn", `${L.en}: content uses H2/H3 sections`, `${L.ar}: المحتوى مقسم بعناوين H2/H3`);
    const cited = citedNumbers(blocks);
    add(`${lang}-cites`, cited.length > 0, "block", `${L.en}: factual claims cite sources [^n]`, `${L.ar}: المعلومات موثقة بمصادر [^n]`);
    const missing = cited.filter((n) => !a.sources.some((s) => s.ref_number === n));
    add(`${lang}-cites-exist`, missing.length === 0, "block", `${L.en}: every citation matches a source${missing.length ? ` (missing ${missing.map((n) => `[^${n}]`).join(", ")})` : ""}`, `${L.ar}: كل إشارة لها مصدر${missing.length ? ` (ناقص ${missing.map((n) => `[^${n}]`).join("، ")})` : ""}`);
    const weak = cited.filter((n) => a.sources.find((s) => s.ref_number === n && s.verification_status !== "verified"));
    add(`${lang}-cites-verified`, weak.length === 0, "block", `${L.en}: every cited source is verified${weak.length ? ` (not yet: ${weak.map((n) => `[^${n}]`).join(", ")})` : ""}`, `${L.ar}: كل مصدر مستخدم تم التحقق منه${weak.length ? ` (غير محقق: ${weak.map((n) => `[^${n}]`).join("، ")})` : ""}`);
    add(`${lang}-alt`, !t.cover_image_path || filled(t.cover_image_alt), "block", `${L.en}: cover image has alt text`, `${L.ar}: صورة الغلاف لها نص بديل`);
    add(`${lang}-cover`, Boolean(t.cover_image_path), "warn", `${L.en}: cover image (better previews when shared)`, `${L.ar}: صورة غلاف (معاينة أفضل عند المشاركة)`);
    const imgs = blocks.filter((b) => b.type === "image");
    add(`${lang}-img-alt`, imgs.every((b) => b.type === "image" && b.alt.trim().length > 0), "block", `${L.en}: every image in the text has alt text`, `${L.ar}: كل صورة في النص لها نص بديل`);
    add(`${lang}-canonical`, !t.canonical_url || /^https:\/\/\S+$/.test(t.canonical_url), "block", `${L.en}: canonical URL override is a full https address`, `${L.ar}: الرابط الأساسي البديل يبدأ بـ https`);
  }
  add("sources", a.sources.length > 0, "block", "Sources section has at least one source", "قسم المصادر فيه مصدر واحد على الأقل");
  add("no-conflict", !a.sources.some((s) => s.verification_status === "conflicting"), "block", "No source is marked conflicting", "لا يوجد مصدر متعارض");
  add("primary-sources", a.sources.some((s) => s.source_type !== "independent"), "warn", "At least one official manufacturer source", "مصدر رسمي واحد على الأقل من المصنع");
  add("links", a.brokenLinks === 0, "block", `Internal links point to pages that exist${a.brokenLinks ? ` (${a.brokenLinks} broken)` : ""}`, `الروابط الداخلية تشير لصفحات موجودة${a.brokenLinks ? ` (${a.brokenLinks} معطلة)` : ""}`);
  if (forPublish) add("review", a.reviewed, "block", "Human editorial review completed (approved by a reviewer)", "تمت المراجعة التحريرية (موافقة مراجع)");
  return out;
}

export const blockers = (checks: Check[]) => checks.filter((c) => c.level === "block" && !c.ok);
