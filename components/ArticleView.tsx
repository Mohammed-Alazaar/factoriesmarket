import Link from "next/link";
import ArticleBody from "@/components/ArticleBody";
import Box from "@/components/Box";
import { smallImage } from "@/lib/images";
import { clusterName, mediaUrl, pickL, productName, sourceTypeLabels, typeLabels, type ArticleCard, type FullArticle } from "@/lib/articles/data";
import { autoExcerpt, headingsOf } from "@/lib/articles/markdown";
import { fmtDate } from "@/lib/dashdata";
import { href, tr, type Lang } from "@/lib/i18n";

export type Crumb = { href?: string; label: string };

export function ArticleCards({ items, lang, compact = false }: { items: ArticleCard[]; lang: Lang; compact?: boolean }) {
  if (!items.length) return <p className="empty">{tr(lang, "No articles here yet.", "لا توجد مقالات هنا بعد.")}</p>;
  return (
    <ul className={compact ? "article-list compact" : "article-list"}>
      {items.map((a) => (
        <li key={a.id}>
          {!compact && a.cover && (
            <Link href={href(lang, `/articles/${a.slug}`)} className="article-thumb" tabIndex={-1} aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={smallImage(a.cover)} alt="" loading="lazy" decoding="async" />
            </Link>
          )}
          <div>
            <h3><Link href={href(lang, `/articles/${a.slug}`)}>{a.title}</Link></h3>
            {!compact && a.excerpt && <p>{a.excerpt}</p>}
            <div className="muted small">
              {pickL(typeLabels, a.type, lang)} · <Link href={href(lang, `/articles/topic/${a.cluster.slug}`)}>{productName(a.cluster, lang) || clusterName(a.cluster, lang)}</Link>
              {a.date && <> · <time dateTime={a.date}>{fmtDate(a.date, lang)}</time></>}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Crumbs({ items, lang }: { items: Crumb[]; lang: Lang }) {
  return (
    <nav className="crumbs" aria-label={tr(lang, "Breadcrumb", "مسار التنقل")}>
      {items.map((c, i) => (
        <span key={i}>
          {i > 0 && " › "}
          {c.href ? <Link href={c.href}>{c.label}</Link> : c.label}
        </span>
      ))}
    </nav>
  );
}

/** Full article page body, shared by the public page and the editor's preview. */
export default function ArticleView({
  a,
  lang,
  crumbs,
  related,
  categorySlug,
  categoryName,
}: {
  a: FullArticle;
  lang: Lang;
  crumbs: Crumb[];
  related: ArticleCard[];
  categorySlug: string | null;
  categoryName: string | null;
}) {
  const t = a.t;
  const blocks = t.content ?? [];
  const toc = headingsOf(blocks);
  const cover = mediaUrl(t.cover_image_path);
  const updated = t.last_reviewed_at && t.last_reviewed_at > a.publishedAt ? t.last_reviewed_at : null;
  const product = productName(a.cluster, lang);
  return (
    <>
      <Crumbs items={crumbs} lang={lang} />
      <div className="row article-row">
        <article className="box article" lang={lang}>
          <header className="article-head">
            <div className="muted small">
              <Link href={href(lang, `/articles/topic/${a.cluster.slug}`)}>{product || clusterName(a.cluster, lang)}</Link> · {pickL(typeLabels, a.type, lang)}
            </div>
            <h1>{t.h1 || t.title}</h1>
            {t.excerpt && t.excerpt !== autoExcerpt(blocks) && <p className="lead">{t.excerpt}</p>}
            <div className="muted small byline">
              {t.author_display_name && <>{tr(lang, "By", "بقلم")} {t.author_display_name} · </>}
              {tr(lang, "Published", "نُشر")} <time dateTime={a.publishedAt}>{fmtDate(a.publishedAt, lang)}</time>
              {updated && <> · {tr(lang, "Reviewed", "رُوجع")} <time dateTime={updated}>{fmtDate(updated, lang)}</time></>}
              {t.reading_time_minutes ? <> · {t.reading_time_minutes} {tr(lang, "min read", "دقائق قراءة")}</> : null}
            </div>
          </header>
          {cover && (
            <figure className="article-cover">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={cover} alt={t.cover_image_alt ?? ""} fetchPriority="high" />
            </figure>
          )}
          {toc.length >= 3 && (
            <nav className="toc" aria-label={tr(lang, "Contents", "المحتويات")}>
              <strong>{tr(lang, "Contents", "المحتويات")}</strong>
              <ol>{toc.map((h) => <li key={h.id}><a href={`#${h.id}`}>{h.text.replace(/\[\^\d+\]/g, "").replace(/[*`]/g, "")}</a></li>)}</ol>
            </nav>
          )}
          <ArticleBody blocks={blocks} sources={a.sources} lang={lang} />

          {a.faqs.length > 0 && (
            <section className="faqs" aria-labelledby="faq">
              <h2 id="faq">{tr(lang, "Frequently asked questions", "الأسئلة الشائعة")}</h2>
              {a.faqs.map((f) => (
                <details key={f.id} open>
                  <summary><h3>{f.question}</h3></summary>
                  <p>{f.answer}</p>
                </details>
              ))}
            </section>
          )}

          {a.sources.length > 0 && (
            <section className="sources" aria-labelledby="sources">
              <h2 id="sources">{tr(lang, "Sources", "المصادر")}</h2>
              <ol>
                {a.sources.map((s) => (
                  <li key={s.id} id={`source-${s.ref_number}`} value={s.ref_number}>
                    <a href={s.source_url} target="_blank" rel="noopener">{s.source_title}</a>
                    <span className="muted small">
                      {" "}— {[s.manufacturer_name, s.model_name || s.product_name].filter(Boolean).join(", ")}
                      {(s.manufacturer_name || s.model_name || s.product_name) && " · "}
                      {pickL(sourceTypeLabels, s.source_type, lang)}
                      {s.verified_at && <> · {tr(lang, "checked", "تم التحقق")} {fmtDate(s.verified_at, lang)}</>}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </article>

        <aside className="side article-side">
          <Box title={tr(lang, "Source this product", "اطلب هذا المنتج")}>
            <div className="box-body form">
              <p style={{ margin: 0 }}>
                {tr(lang, "Get offers from manufacturers and suppliers on Tawreedy.", "احصل على عروض من المصانع والموردين على توريدي.")}
              </p>
              <Link className="btn btn-orange" href={`${href(lang, "/post-request")}${product ? `?product=${encodeURIComponent(product)}` : ""}`}>
                {tr(lang, "Post a buying request", "أضف طلب شراء")}
              </Link>
              {categorySlug && (
                <Link className="btn btn-outline" href={href(lang, `/products?category=${categorySlug}`)}>
                  {tr(lang, "Browse", "تصفح")} {categoryName}
                </Link>
              )}
            </div>
          </Box>
          {a.links.length > 0 && (
            <Box title={tr(lang, "Related on Tawreedy", "ذات صلة على توريدي")}>
              <ul className="catlist">{a.links.map((l) => <li key={l.id}><Link href={href(lang, l.target_url)}>{l.anchor_text}</Link></li>)}</ul>
            </Box>
          )}
          {related.length > 0 && (
            <Box title={tr(lang, "Related articles", "مقالات ذات صلة")}>
              <div className="box-body"><ArticleCards items={related} lang={lang} compact /></div>
            </Box>
          )}
        </aside>
      </div>
    </>
  );
}
