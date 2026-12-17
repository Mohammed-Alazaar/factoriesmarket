-- Tawreedy: bilingual SEO Articles system (shown on the site as "Articles" / "مقالات").
-- Content clusters per category and product, one parent article per topic with English and Arabic
-- translations, research sources, claim-to-source links, FAQs, internal links, keyword map and revisions.
-- Safe to run again. Run after 001-006 in the Supabase SQL Editor.

-- ---------------------------------------------------------------- roles
-- Who may work on articles besides admins (profiles.is_admin):
--   writer   — create and edit drafts, submit for review
--   reviewer — everything a writer can, plus approve, schedule, publish and archive
create table if not exists article_staff (
  user_id    uuid primary key references profiles(id) on delete cascade,
  role       text not null check (role in ('writer','reviewer')),
  created_at timestamptz not null default now()
);

create or replace function can_write_articles() returns boolean language sql stable security definer set search_path = public as $$
  select is_admin() or exists (select 1 from article_staff where user_id = auth.uid())
$$;
create or replace function can_review_articles() returns boolean language sql stable security definer set search_path = public as $$
  select is_admin() or exists (select 1 from article_staff where user_id = auth.uid() and role = 'reviewer')
$$;

-- ---------------------------------------------------------------- tables
create table if not exists blog_clusters (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  name_ar          text,
  slug             text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description      text,
  description_ar   text,
  category_id      uuid references categories(id) on delete restrict,
  product_name     text,
  product_name_ar  text,
  product_synonyms text[] not null default '{}',
  target_audience  text,
  research_status  text not null default 'not_started' check (research_status in ('not_started','in_progress','complete','needs_update')),
  status           text not null default 'draft' check (status in ('draft','active','archived')),
  sort_order       integer not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table if not exists blog_articles (
  id              uuid primary key default gen_random_uuid(),
  cluster_id      uuid not null references blog_clusters(id) on delete restrict,
  article_type    text not null default 'guide' check (article_type in ('guide','comparison','buying_guide','technical','application')),
  search_intent   text not null default 'informational' check (search_intent in ('informational','commercial','transactional','navigational')),
  primary_keyword text,
  status          text not null default 'draft' check (status in ('draft','in_review','approved','scheduled','published','archived')),
  priority        smallint not null default 3 check (priority between 1 and 5),
  sort_order      integer not null default 0,
  author_id       uuid references profiles(id) on delete set null,
  reviewer_id     uuid references profiles(id) on delete set null,
  reviewed_at     timestamptz,
  scheduled_at    timestamptz,
  published_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (status <> 'scheduled' or scheduled_at is not null)
);

create table if not exists blog_article_translations (
  id                   uuid primary key default gen_random_uuid(),
  article_id           uuid not null references blog_articles(id) on delete cascade,
  language             text not null check (language in ('en','ar')),
  title                text not null,
  slug                 text not null check (slug ~ '^[a-z0-9\u0621-\u064A\u0660-\u0669]+(-[a-z0-9\u0621-\u064A\u0660-\u0669]+)*$' and slug not in ('category','topic','feed')),
  excerpt              text,
  meta_description     text,
  seo_title            text,
  h1                   text,
  content              jsonb,          -- parsed, validated blocks (built on the server from content_markdown)
  content_html         text,           -- not used for rendering; kept for exports
  content_markdown     text,           -- what the editor writes
  secondary_keywords   text[] not null default '{}',
  canonical_url        text,
  og_title             text,
  og_description       text,
  cover_image_path     text,           -- path inside the blog-media bucket
  cover_image_alt      text,
  author_display_name  text,
  last_reviewed_at     timestamptz,
  reading_time_minutes integer,
  is_indexable         boolean not null default true,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (article_id, language),
  unique (language, slug)
);

create table if not exists blog_article_sources (
  id                  uuid primary key default gen_random_uuid(),
  article_id          uuid not null references blog_articles(id) on delete cascade,
  ref_number          integer not null,  -- cited in the text as [^n]
  source_title        text not null,
  source_url          text not null check (source_url ~ '^https?://'),
  source_type         text not null default 'official_product_page' check (source_type in ('official_product_page','official_pdf','catalogue','official_company_page','authorized_distributor','independent')),
  manufacturer_name   text,
  product_name        text,
  model_name          text,
  document_type       text not null default 'web_page' check (document_type in ('web_page','pdf','datasheet','manual','catalogue')),
  verification_status text not null default 'unverified' check (verification_status in ('verified','conflicting','unverified')),
  verified_at         timestamptz,
  notes               text,               -- private research notes, never shown publicly
  created_at          timestamptz not null default now(),
  unique (article_id, ref_number)
);

create table if not exists blog_article_claim_sources (
  id                 uuid primary key default gen_random_uuid(),
  article_id         uuid not null references blog_articles(id) on delete cascade,
  source_id          uuid not null references blog_article_sources(id) on delete cascade,
  language           text not null default 'en' check (language in ('en','ar')),
  claim_text         text not null,
  section_identifier text,
  position           integer not null default 0,
  created_at         timestamptz not null default now()
);

create table if not exists blog_article_faqs (
  id         uuid primary key default gen_random_uuid(),
  article_id uuid not null references blog_articles(id) on delete cascade,
  language   text not null check (language in ('en','ar')),
  question   text not null,
  answer     text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists blog_article_internal_links (
  id          uuid primary key default gen_random_uuid(),
  article_id  uuid not null references blog_articles(id) on delete cascade,
  language    text not null check (language in ('en','ar')),
  target_type text not null check (target_type in ('category','product','supplier','article','buying_request','page')),
  target_id   uuid,
  target_url  text not null check (target_url ~ '^/'),
  anchor_text text not null,
  placement   text,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists blog_article_keywords (
  id                 uuid primary key default gen_random_uuid(),
  cluster_id         uuid not null references blog_clusters(id) on delete cascade,
  keyword            text not null,
  language           text not null check (language in ('en','ar')),
  keyword_type       text not null default 'secondary' check (keyword_type in ('primary','secondary','synonym','brand','model','technical','long_tail')),
  search_intent      text check (search_intent in ('informational','commercial','transactional','navigational')),
  target_article_id  uuid references blog_articles(id) on delete set null,
  search_volume      integer check (search_volume >= 0),
  keyword_difficulty numeric check (keyword_difficulty between 0 and 100),
  source             text,
  notes              text,
  created_at         timestamptz not null default now(),
  -- measured numbers must name where they came from
  check ((search_volume is null and keyword_difficulty is null) or coalesce(source, '') <> '')
);

create table if not exists blog_article_revisions (
  id               uuid primary key default gen_random_uuid(),
  article_id       uuid not null references blog_articles(id) on delete cascade,
  translation_id   uuid references blog_article_translations(id) on delete cascade,
  revision_number  integer not null,
  content_snapshot jsonb not null,
  changed_by       uuid references profiles(id) on delete set null,
  change_summary   text,
  created_at       timestamptz not null default now(),
  unique (translation_id, revision_number)
);

-- ---------------------------------------------------------------- indexes
create index if not exists blog_clusters_category_idx on blog_clusters(category_id);
create index if not exists blog_articles_cluster_idx on blog_articles(cluster_id, sort_order);
create index if not exists blog_articles_status_idx on blog_articles(status);
create index if not exists blog_articles_published_idx on blog_articles(published_at desc);
create index if not exists blog_articles_scheduled_idx on blog_articles(scheduled_at) where status = 'scheduled';
create index if not exists blog_translations_article_idx on blog_article_translations(article_id);
create index if not exists blog_translations_language_idx on blog_article_translations(language);
create index if not exists blog_sources_article_idx on blog_article_sources(article_id);
create index if not exists blog_claims_article_idx on blog_article_claim_sources(article_id);
create index if not exists blog_claims_source_idx on blog_article_claim_sources(source_id);
create index if not exists blog_faqs_article_idx on blog_article_faqs(article_id, language, sort_order);
create index if not exists blog_links_article_idx on blog_article_internal_links(article_id, language, sort_order);
create index if not exists blog_keywords_cluster_idx on blog_article_keywords(cluster_id);
create index if not exists blog_keywords_target_idx on blog_article_keywords(target_article_id);
create index if not exists blog_revisions_article_idx on blog_article_revisions(article_id, created_at desc);
-- one main article per primary keyword (avoids keyword cannibalization)
create unique index if not exists blog_keywords_primary_unique on blog_article_keywords(language, lower(keyword)) where keyword_type = 'primary';
create unique index if not exists blog_articles_primary_keyword_unique on blog_articles(lower(primary_keyword)) where primary_keyword is not null and status <> 'archived';

-- ---------------------------------------------------------------- triggers
drop trigger if exists trg_blog_clusters_updated on blog_clusters;
create trigger trg_blog_clusters_updated before update on blog_clusters for each row execute function set_updated_at();
drop trigger if exists trg_blog_articles_updated on blog_articles;
create trigger trg_blog_articles_updated before update on blog_articles for each row execute function set_updated_at();
drop trigger if exists trg_blog_translations_updated on blog_article_translations;
create trigger trg_blog_translations_updated before update on blog_article_translations for each row execute function set_updated_at();

-- Articles that were ever published, or are approved/scheduled/published now, cannot be deleted: archive them instead.
create or replace function blog_articles_guard_delete() returns trigger language plpgsql as $$
begin
  if old.published_at is not null or old.status in ('approved','scheduled','published') then
    raise exception 'Article % has been approved or published; archive it instead of deleting it', old.id;
  end if;
  return old;
end $$;
drop trigger if exists trg_blog_articles_guard_delete on blog_articles;
create trigger trg_blog_articles_guard_delete before delete on blog_articles for each row execute function blog_articles_guard_delete();

-- An article is live when it is published, or scheduled and its time has come.
create or replace function blog_article_is_live(a_id uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from blog_articles a
    where a.id = a_id
      and (a.status = 'published' or (a.status = 'scheduled' and a.scheduled_at <= now()))
  )
$$;

-- Moves scheduled articles whose time has come to published. Called by the daily job on the server.
create or replace function blog_publish_due() returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  update blog_articles set status = 'published', published_at = coalesce(published_at, scheduled_at)
  where status = 'scheduled' and scheduled_at <= now();
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function blog_publish_due() from public, anon, authenticated;
grant execute on function blog_publish_due() to service_role;

-- ---------------------------------------------------------------- row-level security
alter table article_staff enable row level security;
alter table blog_clusters enable row level security;
alter table blog_articles enable row level security;
alter table blog_article_translations enable row level security;
alter table blog_article_sources enable row level security;
alter table blog_article_claim_sources enable row level security;
alter table blog_article_faqs enable row level security;
alter table blog_article_internal_links enable row level security;
alter table blog_article_keywords enable row level security;
alter table blog_article_revisions enable row level security;

drop policy if exists admin_all on article_staff;
create policy admin_all on article_staff for all using (is_admin()) with check (is_admin());
drop policy if exists own_read on article_staff;
create policy own_read on article_staff for select using (user_id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['blog_clusters','blog_articles','blog_article_translations','blog_article_sources',
                           'blog_article_claim_sources','blog_article_faqs','blog_article_internal_links',
                           'blog_article_keywords','blog_article_revisions'] loop
    execute format('drop policy if exists staff_all on %I', t);
    execute format('create policy staff_all on %I for all using (can_write_articles()) with check (can_write_articles())', t);
  end loop;
end $$;

-- Public: only live articles and what is shown on them. Drafts, reviews, keywords, revisions and notes stay private.
drop policy if exists public_read on blog_clusters;
create policy public_read on blog_clusters for select using (status = 'active');
drop policy if exists public_read on blog_articles;
create policy public_read on blog_articles for select using (status = 'published' or (status = 'scheduled' and scheduled_at <= now()));
drop policy if exists public_read on blog_article_translations;
create policy public_read on blog_article_translations for select using (blog_article_is_live(article_id));
drop policy if exists public_read on blog_article_sources;
create policy public_read on blog_article_sources for select using (blog_article_is_live(article_id));
drop policy if exists public_read on blog_article_claim_sources;
create policy public_read on blog_article_claim_sources for select using (blog_article_is_live(article_id));
drop policy if exists public_read on blog_article_faqs;
create policy public_read on blog_article_faqs for select using (blog_article_is_live(article_id));
drop policy if exists public_read on blog_article_internal_links;
create policy public_read on blog_article_internal_links for select using (blog_article_is_live(article_id));

-- Table permissions. 003 gave new tables to anon by default, so take back what the public must not read.
revoke all on article_staff, blog_clusters, blog_articles, blog_article_translations, blog_article_sources,
  blog_article_claim_sources, blog_article_faqs, blog_article_internal_links, blog_article_keywords,
  blog_article_revisions from anon;
grant select on blog_clusters, blog_article_translations, blog_article_claim_sources, blog_article_faqs, blog_article_internal_links to anon;
grant select (id, cluster_id, article_type, search_intent, status, sort_order, scheduled_at, published_at, created_at, updated_at) on blog_articles to anon;
grant select (id, article_id, ref_number, source_title, source_url, source_type, manufacturer_name, product_name, model_name, document_type, verification_status, verified_at) on blog_article_sources to anon;
grant select, insert, update, delete on article_staff, blog_clusters, blog_articles, blog_article_translations, blog_article_sources,
  blog_article_claim_sources, blog_article_faqs, blog_article_internal_links, blog_article_keywords, blog_article_revisions to authenticated;
grant all on article_staff, blog_clusters, blog_articles, blog_article_translations, blog_article_sources,
  blog_article_claim_sources, blog_article_faqs, blog_article_internal_links, blog_article_keywords, blog_article_revisions to service_role;
grant execute on function can_write_articles(), can_review_articles(), blog_article_is_live(uuid) to anon, authenticated, service_role;

-- ---------------------------------------------------------------- storage
-- Public bucket for article covers, images, diagrams and downloadable PDFs. Uploads go through the site's server.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('blog-media', 'blog-media', true, 8388608, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
