// Unit tests for article content parsing, citations and the publishing checklist.
// Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { autoExcerpt, citedNumbers, extractClaims, parseInline, parseMarkdown, readingMinutes, safeHref, slugify, slugPattern } from "../lib/articles/markdown";
import { blockers, checkArticle, type ReadyInput } from "../lib/articles/readiness";

test("slugify keeps Arabic letters and builds valid slugs", () => {
  assert.equal(slugify("Single vs Double Distillation: Features & Water Quality"), "single-vs-double-distillation-features-water-quality");
  assert.equal(slugify("جهاز تقطير المياه المخبري"), "جهاز-تقطير-المياه-المخبري");
  assert.equal(slugify("  4 LPH vs 8 LPH  "), "4-lph-vs-8-lph");
  assert.ok(slugPattern.test(slugify("جهاز تقطير المياه المخبري")));
  assert.ok(!slugPattern.test("Bad Slug"));
});

test("markdown blocks: headings, lists, table with caption, callout, image, file, youtube", () => {
  const md = [
    "# Top heading becomes H2",
    "Intro paragraph that answers the query.",
    "",
    "## Technical specifications",
    "Table: Output by model",
    "| Model | Output |",
    "|---|---|",
    "| WSC/4 | 4 L/h[^1] |",
    "",
    "- first",
    "- second",
    "",
    "1. one",
    "2. two",
    "",
    "> [!WARNING]",
    "> Check the voltage.",
    "",
    '![Still front view](https://example.com/a.jpg "Front view")',
    "[[file:https://example.com/d.pdf|Datasheet (PDF)]]",
    "[[youtube:dQw4w9WgXcQ]]",
    "---",
  ].join("\n");
  const b = parseMarkdown(md);
  assert.deepEqual(b.map((x) => x.type), ["heading", "paragraph", "heading", "table", "list", "list", "callout", "image", "file", "youtube", "hr"]);
  assert.equal(b[0].type === "heading" && b[0].level, 2);
  const table = b[3];
  assert.ok(table.type === "table" && table.caption === "Output by model" && table.rows[0][1] === "4 L/h[^1]");
  assert.ok(b[6].type === "callout" && b[6].kind === "warning" && b[6].text === "Check the voltage.");
  assert.ok(b[7].type === "image" && b[7].alt === "Still front view" && b[7].caption === "Front view");
});

test("unsafe links and raw HTML never become links or markup", () => {
  assert.equal(safeHref("javascript:alert(1)"), null);
  assert.equal(safeHref("//evil.com"), null);
  assert.equal(safeHref("/products?category=x"), "/products?category=x");
  const inl = parseInline("<script>x</script> [bad](javascript:alert(1)) [ok](https://a.com)");
  assert.deepEqual(inl.filter((n) => n.t === "a").map((n) => n.t === "a" && n.href), ["https://a.com"]);
  assert.ok(inl.some((n) => n.t === "text" && n.v.includes("<script>")), "HTML stays as plain text (React escapes it)");
  const b = parseMarkdown("![x](javascript:alert(1))");
  assert.equal(b.length, 0);
});

test("citations map to claims with their section", () => {
  const b = parseMarkdown("## Output\nThe WSC/4 produces 4 litres per hour.[^1] It needs 3 kW.[^2][^1] No source here.\n\n## Other\nNothing.");
  const claims = extractClaims(b);
  assert.deepEqual(citedNumbers(b), [1, 2]);
  assert.equal(claims.length, 3);
  assert.equal(claims[0].text, "The WSC/4 produces 4 litres per hour.");
  assert.equal(claims[0].section, "output");
  assert.ok(claims.every((c) => !c.text.includes("No source")));
});

test("excerpt and reading time", () => {
  const b = parseMarkdown(`${"word ".repeat(400)}`);
  assert.equal(readingMinutes(b), 2);
  assert.ok(autoExcerpt(b).length <= 220);
});

const good = (lang: string) => ({
  language: lang,
  title: "Laboratory water stills",
  slug: lang === "en" ? "laboratory-water-stills" : "جهاز-تقطير",
  seo_title: "Laboratory Water Stills: Models and Specifications",
  meta_description: "Compare laboratory water stills by output, distillation type and storage: verified manufacturer models and specifications.",
  h1: "Laboratory water stills",
  excerpt: "x",
  content: parseMarkdown(`## Models\n${"text ".repeat(700)} The unit makes 4 L/h.[^1]`),
  cover_image_path: null,
  cover_image_alt: null,
  canonical_url: null,
});

const base = (): ReadyInput => ({
  primary_keyword: "laboratory water still",
  translations: [good("en"), good("ar")],
  sources: [{ ref_number: 1, verification_status: "verified", source_url: "https://maker.com/wsc4.pdf", source_type: "official_pdf" }],
  brokenLinks: 0,
  duplicatePrimary: false,
  reviewed: true,
});

test("a complete, reviewed article has no blockers", () => {
  assert.deepEqual(blockers(checkArticle(base())), []);
});

test("publishing is blocked by missing translation, unverified source, missing citation source, broken links or no review", () => {
  const keys = (i: ReadyInput) => blockers(checkArticle(i)).map((c) => c.key);
  assert.ok(keys({ ...base(), translations: [good("en")] }).includes("ar-exists"));
  assert.ok(keys({ ...base(), sources: [{ ...base().sources[0], verification_status: "unverified" }] }).includes("en-cites-verified"));
  assert.ok(keys({ ...base(), sources: [{ ...base().sources[0], ref_number: 2 }] }).includes("en-cites-exist"));
  assert.ok(keys({ ...base(), brokenLinks: 1 }).includes("links"));
  assert.ok(keys({ ...base(), reviewed: false }).includes("review"));
  assert.ok(keys({ ...base(), duplicatePrimary: true }).includes("cannibal"));
  assert.ok(keys({ ...base(), translations: [{ ...good("en"), cover_image_path: "a.jpg" }, good("ar")] }).includes("en-alt"));
  assert.ok(!keys({ ...base(), reviewed: false }).length || checkArticle({ ...base(), reviewed: false }, { forPublish: false }).every((c) => c.key !== "review"));
});

test("blocksOf falls back to markdown for SQL-inserted articles", async () => {
  const { blocksOf } = await import("../lib/articles/markdown");
  assert.equal(blocksOf({ content: null, content_markdown: "## Hi\n\nText [^1]" })[0].type, "heading");
  assert.equal(blocksOf({ content: [], content_markdown: "" }).length, 0);
  const saved = [{ type: "paragraph", inlines: [] }];
  assert.equal(blocksOf({ content: saved, content_markdown: "## other" }), saved);
});
