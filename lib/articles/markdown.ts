// Article content: the editor writes Markdown, the server turns it into structured blocks (stored as JSONB)
// and the site renders those blocks as React elements. No raw HTML is ever passed through, so
// nothing an editor types can inject scripts into the page.
//
// Supported:
//   ## Heading, ### Sub-heading, #### Minor heading   (the page H1 comes from the H1 field)
//   paragraphs, **bold**, *italic*, `code`, [link text](https://… or /internal-path)
//   - bullet list / 1. numbered list
//   | table | rows |   with an optional "Table: caption" line right above it
//   ![alt text](image-url "caption")
//   > quote        > [!NOTE] / [!TIP] / [!WARNING] / [!IMPORTANT] callouts
//   [^3]           citation of source number 3 (placed right after the claim it supports)
//   [[file:https://…/datasheet.pdf|Download the datasheet (PDF)]]
//   [[youtube:VIDEO_ID]]
//   ---            divider

export type Block =
  | { type: "heading"; level: 2 | 3 | 4; text: string; id: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "table"; header: string[]; rows: string[][]; caption?: string }
  | { type: "image"; src: string; alt: string; caption?: string }
  | { type: "quote"; text: string }
  | { type: "callout"; kind: "note" | "tip" | "warning" | "important"; text: string }
  | { type: "file"; url: string; label: string }
  | { type: "youtube"; id: string }
  | { type: "code"; text: string }
  | { type: "hr" };

export type Inline =
  | { t: "text"; v: string }
  | { t: "b"; c: Inline[] }
  | { t: "i"; c: Inline[] }
  | { t: "code"; v: string }
  | { t: "a"; href: string; c: Inline[] }
  | { t: "cite"; n: number };

/** URL-safe slug that keeps Arabic letters: "Single vs Double Distillation" -> "single-vs-double-distillation". */
export function slugify(s: string): string {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "") // Arabic diacritics and tatweel
    .replace(/[أإآٱ]/g, "ا")
    .replace(/[^a-z0-9\u0621-\u064A\u0660-\u0669]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 90)
    .replace(/-+$/g, "");
}

export const slugPattern = /^[a-z0-9\u0621-\u064A\u0660-\u0669]+(?:-[a-z0-9\u0621-\u064A\u0660-\u0669]+)*$/;
export const reservedSlugs = ["category", "topic", "feed"];

/** Only http(s), site-relative and in-page links are allowed. */
export function safeHref(url: string): string | null {
  const u = url.trim();
  if (/^https?:\/\/[^\s]+$/i.test(u)) return u;
  if (/^\/(?!\/)[^\s]*$/.test(u)) return u;
  if (/^#[^\s]+$/.test(u)) return u;
  if (/^mailto:[^\s@]+@[^\s@]+$/i.test(u)) return u;
  return null;
}

const tableRow = (line: string) =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());
const isTableSep = (line: string) => /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(line);

export function parseMarkdown(src: string): Block[] {
  const lines = (src || "").replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  const ids = new Map<string, number>();
  let i = 0;
  let pendingCaption: string | undefined;

  const uniqueId = (text: string) => {
    const base = slugify(text.replace(/\[\^\d+\]/g, "")) || "section";
    const n = ids.get(base) ?? 0;
    ids.set(base, n + 1);
    return n ? `${base}-${n + 1}` : base;
  };

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) {
      i++;
      continue;
    }

    // fenced code
    if (trimmed.startsWith("```")) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) body.push(lines[i++]);
      i++;
      blocks.push({ type: "code", text: body.join("\n") });
      continue;
    }

    const h = /^(#{1,4})\s+(.+?)\s*#*$/.exec(trimmed);
    if (h) {
      const level = Math.min(4, Math.max(2, h[1].length)) as 2 | 3 | 4;
      blocks.push({ type: "heading", level, text: h[2], id: uniqueId(h[2]) });
      i++;
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: "hr" });
      i++;
      continue;
    }

    const cap = /^(?:table|جدول)\s*:\s*(.+)$/i.exec(trimmed);
    if (cap && i + 1 < lines.length && lines[i + 1].trim().startsWith("|")) {
      pendingCaption = cap[1];
      i++;
      continue;
    }

    if (trimmed.startsWith("|") && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      const header = tableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        const r = tableRow(lines[i]);
        rows.push(header.map((_, k) => r[k] ?? ""));
        i++;
      }
      blocks.push({ type: "table", header, rows, ...(pendingCaption ? { caption: pendingCaption } : {}) });
      pendingCaption = undefined;
      continue;
    }

    const img = /^!\[([^\]]*)\]\(\s*(\S+?)(?:\s+"([^"]*)")?\s*\)$/.exec(trimmed);
    if (img) {
      const src = safeHref(img[2]);
      if (src) blocks.push({ type: "image", src, alt: img[1].trim(), ...(img[3] ? { caption: img[3] } : {}) });
      i++;
      continue;
    }

    const file = /^\[\[file:(\S+?)\|(.+?)\]\]$/.exec(trimmed);
    if (file) {
      const url = safeHref(file[1]);
      if (url) blocks.push({ type: "file", url, label: file[2].trim() });
      i++;
      continue;
    }

    const yt = /^\[\[youtube:([A-Za-z0-9_-]{6,20})\]\]$/.exec(trimmed);
    if (yt) {
      blocks.push({ type: "youtube", id: yt[1] });
      i++;
      continue;
    }

    if (trimmed.startsWith(">")) {
      const body: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) body.push(lines[i++].trim().replace(/^>\s?/, ""));
      const kind = /^\[!(NOTE|TIP|WARNING|IMPORTANT)\]\s*$/i.exec(body[0] ?? "");
      if (kind) blocks.push({ type: "callout", kind: kind[1].toLowerCase() as "note", text: body.slice(1).join(" ").trim() });
      else blocks.push({ type: "quote", text: body.join(" ").trim() });
      continue;
    }

    const ul = /^[-*+]\s+(.*)$/;
    const ol = /^\d+[.)]\s+(.*)$/;
    if (ul.test(trimmed) || ol.test(trimmed)) {
      const ordered = ol.test(trimmed);
      const re = ordered ? ol : ul;
      const items: string[] = [];
      while (i < lines.length) {
        const t = lines[i].trim();
        const m = re.exec(t);
        if (m) {
          items.push(m[1]);
          i++;
        } else if (t && /^\s{2,}/.test(lines[i]) && items.length) {
          items[items.length - 1] += ` ${t}`;
          i++;
        } else break;
      }
      blocks.push({ type: "list", ordered, items });
      continue;
    }

    // paragraph: until a blank line or another block starts
    const body: string[] = [trimmed];
    i++;
    while (i < lines.length) {
      const t = lines[i].trim();
      if (!t || /^(#{1,4}\s|>|```|\||!\[|\[\[|[-*+]\s|\d+[.)]\s|-{3,}$)/.test(t)) break;
      body.push(t);
      i++;
    }
    blocks.push({ type: "paragraph", text: body.join(" ") });
  }
  return blocks;
}

/** Parses inline Markdown (bold, italic, code, links, citations) into a small tree. */
export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  const re = /\[\^(\d{1,3})\]|\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\(\s*([^)\s]+)\s*\)|(?<![*\w])\*(?!\s)(.+?)(?<!\s)\*(?![*\w])/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push({ t: "text", v: text.slice(last, m.index) });
    if (m[1]) out.push({ t: "cite", n: Number(m[1]) });
    else if (m[2]) out.push({ t: "b", c: parseInline(m[2]) });
    else if (m[3]) out.push({ t: "code", v: m[3] });
    else if (m[4]) {
      const href = safeHref(m[5]);
      out.push(href ? { t: "a", href, c: parseInline(m[4]) } : { t: "text", v: m[4] });
    } else if (m[6]) out.push({ t: "i", c: parseInline(m[6]) });
    last = re.lastIndex;
  }
  if (last < text.length) out.push({ t: "text", v: text.slice(last) });
  return out;
}

/** Plain text of a piece of inline Markdown (for word counts, excerpts and search). */
export function plainText(text: string): string {
  const walk = (n: Inline[]): string => n.map((x) => (x.t === "text" || x.t === "code" ? x.v : x.t === "cite" ? "" : walk(x.c))).join("");
  return walk(parseInline(text)).replace(/\s+/g, " ").trim();
}

function blockTexts(b: Block): string[] {
  switch (b.type) {
    case "heading":
    case "paragraph":
    case "quote":
    case "callout":
      return [b.text];
    case "list":
      return b.items;
    case "table":
      return [...b.header, ...b.rows.flat(), b.caption ?? ""];
    case "image":
      return [b.caption ?? ""];
    default:
      return [];
  }
}

export function wordCount(blocks: Block[]): number {
  return blocks.flatMap(blockTexts).map(plainText).join(" ").split(/\s+/).filter(Boolean).length;
}

export const readingMinutes = (blocks: Block[]) => Math.max(1, Math.round(wordCount(blocks) / 200));

export type Claim = { n: number; text: string; section: string | null; position: number };

/** Every citation [^n] with the sentence (claim) it supports and the section it is in. */
export function extractClaims(blocks: Block[]): Claim[] {
  const claims: Claim[] = [];
  let section: string | null = null;
  let position = 0;
  for (const b of blocks) {
    if (b.type === "heading") section = b.id;
    const texts = b.type === "table" ? b.rows.map((r) => r.join(" | ")) : blockTexts(b).filter((t) => b.type !== "heading" || t);
    for (const t of texts) {
      if (!/\[\^\d+\]/.test(t)) continue;
      // split into sentences, keeping citations attached to the sentence before them
      const sentences = t.split(/(?<=[.!?؟。](?:\s*\[\^\d+\])*)\s+/);
      for (const s of sentences) {
        const nums = [...s.matchAll(/\[\^(\d+)\]/g)].map((m) => Number(m[1]));
        if (!nums.length) continue;
        const claim = plainText(s).slice(0, 600);
        for (const n of new Set(nums)) claims.push({ n, text: claim, section, position: position++ });
      }
    }
  }
  return claims;
}

export function citedNumbers(blocks: Block[]): number[] {
  return [...new Set(extractClaims(blocks).map((c) => c.n))].sort((a, b) => a - b);
}

/** First paragraph as a short summary, when the editor left the excerpt empty. */
export function autoExcerpt(blocks: Block[], max = 220): string {
  const p = blocks.find((b) => b.type === "paragraph");
  const t = p && p.type === "paragraph" ? plainText(p.text) : "";
  return t.length > max ? `${t.slice(0, max - 1).replace(/\s+\S*$/, "")}…` : t;
}

export const headingsOf = (blocks: Block[]) => blocks.filter((b): b is Extract<Block, { type: "heading" }> => b.type === "heading" && b.level === 2);

/**
 * The blocks to render for a translation. Articles saved in the desk store parsed blocks in `content`;
 * articles inserted straight into the database (for example by SQL) may only have `content_markdown`,
 * so those are parsed on the fly.
 */
export function blocksOf(t: { content?: unknown; content_markdown?: string | null }): Block[] {
  if (Array.isArray(t.content) && t.content.length) return t.content as Block[];
  return t.content_markdown ? parseMarkdown(t.content_markdown) : [];
}
