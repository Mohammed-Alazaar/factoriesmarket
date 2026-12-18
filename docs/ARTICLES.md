# Articles (SEO content system)

Bilingual (English/Arabic) research-based articles, grouped by product category and product. Shown on the site as **Articles / المقالات**. Database tables keep the `blog_` prefix from the spec.

## Setup (once)

1. Run `supabase/007_articles.sql` in the Supabase SQL Editor (after 001–006). It creates the tables, row-level security, the `blog-media` storage bucket and the publishing function.
2. Optional: add `CRON_SECRET` (any long random text) in Vercel → Settings → Environment Variables. The daily job in `vercel.json` then only accepts Vercel's scheduler.
3. Admins can open **Admin → Articles (SEO)** (`/editorial`). To let others write, add them under **Writers & reviewers** by their account email.

## Structure

| Table | What it holds |
|---|---|
| `blog_clusters` | One product/topic inside a category (e.g. *Laboratory Water Still* in *Laboratory Equipment*), synonyms, audience, research status |
| `blog_articles` | The parent article shared by both languages: type, search intent, primary keyword, status, priority, order, reviewer, schedule |
| `blog_article_translations` | One row per language: title, slug, H1, SEO title, meta description, content (Markdown source + parsed JSON blocks), OG fields, cover image, indexability |
| `blog_article_sources` | Research sources, numbered `[^n]`, with type, manufacturer, model, verification status and private notes |
| `blog_article_claim_sources` | Each cited sentence → its source(s); rebuilt automatically on every save |
| `blog_article_faqs` | FAQs per language (shown on the page + FAQPage structured data) |
| `blog_article_internal_links` | Verified links to real Tawreedy pages ("Related on Tawreedy") |
| `blog_article_keywords` | Keyword map per cluster; numbers only with a named data source; one main article per primary keyword |
| `blog_article_revisions` | Previous versions of each translation, restorable |
| `article_staff` | Writer / reviewer roles (admins = `profiles.is_admin`) |

Deleting is controlled: a cluster with articles can't be deleted, and an article that was ever approved or published can only be archived (database trigger).

## Workflow

Draft → In review → Approved → Scheduled → Published (→ Archived).

- Writers create and edit drafts and submit them. Reviewers/admins approve, schedule, publish, unpublish.
- **Approve, Schedule and Publish are refused on the server** while any red checklist item fails: both translations complete (title, H1, slug, SEO title, meta description, content), at least one source, every `[^n]` matches a source, every cited source *Verified*, no *Conflicting* source, alt text on images, internal links still exist, unique primary keyword.
- Saving never publishes. If a writer edits an approved/scheduled article, it goes back to review.
- A scheduled article becomes public at its exact time (the database treats it as live once `scheduled_at` passes). The daily Vercel job (`/api/cron/publish-articles`, 05:00 UTC) then records it as Published.

## Public pages and SEO

| URL | Page |
|---|---|
| `/articles`, `/ar/articles` | Hub: latest articles + every sector with its topics; search |
| `/articles/category/<category-slug>` | All articles of a sector or sub-category (noindex while empty) |
| `/articles/topic/<cluster-slug>` | Topic page: all articles about one product, in cluster order |
| `/articles/<slug>`, `/ar/articles/<arabic-slug>` | Article |

Each article has its own SEO title/description, canonical, hreflang pointing at the other language's slug (+ x-default), Open Graph article tags, BlogPosting + BreadcrumbList (+ FAQPage when it has FAQs) JSON-LD, a table of contents, citation links beside each claim and a Sources list. Only live, indexable articles (and hubs that have them) are in `sitemap.xml`. Product listing and product pages show "Buying guides" for their category.

Public pages read through the anonymous Supabase client, so row-level security guarantees drafts, reviews, notes, keywords and revisions never reach a public page, even for a signed-in editor.

## Writing format

The editor uses Markdown, turned into structured blocks on the server; no HTML is ever rendered, so nothing typed can inject scripts. Click **Formatting help** in the editor for the syntax: headings, lists, tables with captions, images with captions, callouts, citations `[^n]`, downloadable PDFs `[[file:url|label]]`, YouTube `[[youtube:ID]]`.

## Tests

- `npm test` — content parser, citation→claim extraction, safe links and the publishing checklist.
- `supabase/tests/007_articles_rls.sql` — run on a test database: proves the public role can't see drafts, scheduled-in-future articles, notes, keywords or revisions, and that published articles can't be deleted.

## Adding an article with SQL (AI-written)

`docs/AI_ARTICLE_SQL_PROMPT.md` is a prompt for any AI model. It returns one `do $$ … $$` script that
creates the cluster (or reuses it), the article as a draft, both translations (Markdown only), sources
(unverified), FAQs, internal links and keywords. Paste it into the Supabase SQL Editor and run it.

Rows inserted this way have `content_markdown` but no parsed `content`; the site parses the Markdown on
the fly (`blocksOf`), and the claim table is rebuilt on every workflow step. A human still verifies the
sources and approves before it can be published.


## Deleting articles

Writers and reviewers can delete only drafts that were never published; everything else is archived. Admins can delete any article permanently (published or archived too) from the bottom of the article editor, after an "are you sure?" prompt. This needs `supabase/008_admin_delete_articles.sql`. In the SQL Editor an admin can also run `select admin_delete_article('<article id>');`.
