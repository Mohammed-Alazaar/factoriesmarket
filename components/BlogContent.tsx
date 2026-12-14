import { createElement, Fragment, type ReactNode } from "react";

function inline(text: string): ReactNode[] {
  const pattern = /(\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`)/g;
  const out: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    if (match.index > last) out.push(text.slice(last, match.index));
    if (match[2] && match[3]) {
      const url = match[3].trim();
      const safe = url.startsWith("/") || /^https?:\/\//i.test(url);
      out.push(safe ? createElement("a", { key: match.index, href: url, ...(url.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {}) }, match[2]) : match[2]);
    } else if (match[4]) out.push(createElement("strong", { key: match.index }, match[4]));
    else if (match[5]) out.push(createElement("em", { key: match.index }, match[5]));
    else if (match[6]) out.push(createElement("code", { key: match.index }, match[6]));
    last = pattern.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export default function BlogContent({ content }: { content: string }) {
  const blocks = content.replace(/\r/g, "").split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);
  return <div className="blog-content">
    {blocks.map((block, i) => {
      const lines = block.split("\n");
      const heading = /^(#{1,3})\s+(.+)$/.exec(lines[0]);
      if (heading) {
        const tag = `h${heading[1].length}`;
        return createElement(tag, { key: i }, inline(heading[2]));
      }
      if (lines.every(line => /^\s*[-*]\s+/.test(line))) {
        return createElement("ul", { key: i }, lines.map((line, j) => createElement("li", { key: j }, inline(line.replace(/^\s*[-*]\s+/, "")))));
      }
      if (lines.every(line => /^\s*\d+\.\s+/.test(line))) {
        return createElement("ol", { key: i }, lines.map((line, j) => createElement("li", { key: j }, inline(line.replace(/^\s*\d+\.\s+/, "")))));
      }
      return createElement("p", { key: i }, lines.map((line, j) => createElement(Fragment, { key: j }, j > 0 ? createElement("br") : null, ...inline(line))));
    })}
  </div>;
}
