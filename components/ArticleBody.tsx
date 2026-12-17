import type { ReactNode } from "react";
import { parseInline, type Block, type Inline } from "@/lib/articles/markdown";

type SourceRef = { ref_number: number; source_title: string; source_url: string };

function renderInline(nodes: Inline[], sources: SourceRef[], key = "i"): ReactNode[] {
  return nodes.map((n, k) => {
    const id = `${key}-${k}`;
    switch (n.t) {
      case "text":
        return n.v;
      case "b":
        return <strong key={id}>{renderInline(n.c, sources, id)}</strong>;
      case "i":
        return <em key={id}>{renderInline(n.c, sources, id)}</em>;
      case "code":
        return <code key={id}>{n.v}</code>;
      case "a": {
        const external = /^https?:\/\//.test(n.href);
        return (
          <a key={id} href={n.href} {...(external ? { rel: "noopener", target: "_blank" } : {})}>
            {renderInline(n.c, sources, id)}
          </a>
        );
      }
      case "cite": {
        // The source link sits right beside the claim it supports.
        const s = sources.find((x) => x.ref_number === n.n);
        return (
          <sup key={id} className="cite">
            {s ? (
              <a href={s.source_url} target="_blank" rel="noopener" title={s.source_title} aria-label={`Source ${n.n}: ${s.source_title}`}>
                [{n.n}]
              </a>
            ) : (
              `[${n.n}]`
            )}
          </sup>
        );
      }
    }
  });
}

const inl = (text: string, sources: SourceRef[], key: string) => renderInline(parseInline(text), sources, key);

const calloutTitle = { note: ["Note", "ملاحظة"], tip: ["Tip", "نصيحة"], warning: ["Warning", "تنبيه"], important: ["Important", "مهم"] } as const;

/** Renders stored article blocks. Everything is escaped by React; no HTML from the editor is used as-is. */
export default function ArticleBody({ blocks, sources, lang }: { blocks: Block[]; sources: SourceRef[]; lang: "en" | "ar" }) {
  return (
    <div className="article-body">
      {blocks.map((b, i) => {
        const k = `b${i}`;
        switch (b.type) {
          case "heading": {
            const H = `h${b.level}` as "h2" | "h3" | "h4";
            return <H key={k} id={b.id}>{inl(b.text, sources, k)}</H>;
          }
          case "paragraph":
            return <p key={k}>{inl(b.text, sources, k)}</p>;
          case "list": {
            const L = b.ordered ? "ol" : "ul";
            return <L key={k}>{b.items.map((it, j) => <li key={j}>{inl(it, sources, `${k}-${j}`)}</li>)}</L>;
          }
          case "table":
            return (
              <div key={k} className="tablewrap">
                <table>
                  {b.caption && <caption>{inl(b.caption, sources, `${k}c`)}</caption>}
                  <thead><tr>{b.header.map((h, j) => <th key={j} scope="col">{inl(h, sources, `${k}h${j}`)}</th>)}</tr></thead>
                  <tbody>{b.rows.map((r, j) => <tr key={j}>{r.map((c, m) => <td key={m}>{inl(c, sources, `${k}r${j}-${m}`)}</td>)}</tr>)}</tbody>
                </table>
              </div>
            );
          case "image":
            return (
              <figure key={k}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={b.src} alt={b.alt} loading="lazy" decoding="async" />
                {b.caption && <figcaption>{inl(b.caption, sources, `${k}c`)}</figcaption>}
              </figure>
            );
          case "quote":
            return <blockquote key={k}>{inl(b.text, sources, k)}</blockquote>;
          case "callout":
            return (
              <aside key={k} className={`callout callout-${b.kind}`}>
                <strong>{calloutTitle[b.kind][lang === "ar" ? 1 : 0]}: </strong>
                {inl(b.text, sources, k)}
              </aside>
            );
          case "file":
            return (
              <p key={k} className="download">
                <a href={b.url} target="_blank" rel="noopener">⬇ {b.label}</a>
              </p>
            );
          case "youtube":
            return (
              <div key={k} className="video">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${b.id}`}
                  title="Video"
                  loading="lazy"
                  allow="accelerometer; encrypted-media; picture-in-picture"
                  allowFullScreen
                />
              </div>
            );
          case "code":
            return <pre key={k}><code>{b.text}</code></pre>;
          case "hr":
            return <hr key={k} />;
        }
      })}
    </div>
  );
}
