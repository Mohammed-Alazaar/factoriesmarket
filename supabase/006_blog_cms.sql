-- Tawreedy bilingual blog CMS + SEO
-- Apply this migration in Supabase SQL Editor before deploying the application changes.

create table if not exists public.blog_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_en text not null,
  name_ar text not null,
  description_en text,
  description_ar text,
  created_at timestamptz not null default now()
);

create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title_en text not null,
  title_ar text not null,
  excerpt_en text,
  excerpt_ar text,
  content_en text not null default '',
  content_ar text not null default '',
  cover_image_url text,
  og_image_url text,
  author_name text not null default 'Tawreedy Editorial Team',
  category_id uuid references public.blog_categories(id) on delete set null,
  status text not null default 'draft' check (status in ('draft','scheduled','published','archived')),
  published_at timestamptz,
  scheduled_at timestamptz,
  seo_title_en text,
  seo_title_ar text,
  seo_description_en text,
  seo_description_ar text,
  focus_keyword_en text,
  focus_keyword_ar text,
  secondary_keywords_en text[] not null default '{}',
  secondary_keywords_ar text[] not null default '{}',
  canonical_url text,
  noindex boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.blog_tags (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_en text not null,
  name_ar text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.blog_post_tags (
  post_id uuid not null references public.blog_posts(id) on delete cascade,
  tag_id uuid not null references public.blog_tags(id) on delete cascade,
  primary key (post_id, tag_id)
);

create index if not exists blog_posts_public_idx
  on public.blog_posts(status, published_at desc)
  where status = 'published' and noindex = false;
create index if not exists blog_posts_category_idx on public.blog_posts(category_id);
create index if not exists blog_posts_updated_idx on public.blog_posts(updated_at desc);

create or replace function public.blog_set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists blog_posts_updated_at on public.blog_posts;
create trigger blog_posts_updated_at before update on public.blog_posts
for each row execute function public.blog_set_updated_at();

alter table public.blog_categories enable row level security;
alter table public.blog_posts enable row level security;
alter table public.blog_tags enable row level security;
alter table public.blog_post_tags enable row level security;

drop policy if exists blog_categories_public_read on public.blog_categories;
create policy blog_categories_public_read on public.blog_categories
  for select using (exists (
    select 1 from public.blog_posts p
    where p.category_id = blog_categories.id
      and p.status = 'published' and p.noindex = false
      and p.published_at is not null and p.published_at <= now()
  ));
drop policy if exists blog_categories_admin_all on public.blog_categories;
create policy blog_categories_admin_all on public.blog_categories
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists blog_posts_public_read on public.blog_posts;
create policy blog_posts_public_read on public.blog_posts
  for select using (
    status = 'published' and noindex = false
    and published_at is not null and published_at <= now()
  );
drop policy if exists blog_posts_admin_all on public.blog_posts;
create policy blog_posts_admin_all on public.blog_posts
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists blog_tags_public_read on public.blog_tags;
create policy blog_tags_public_read on public.blog_tags
  for select using (exists (
    select 1 from public.blog_post_tags pt
    join public.blog_posts p on p.id = pt.post_id
    where pt.tag_id = blog_tags.id and p.status = 'published'
      and p.noindex = false and p.published_at is not null and p.published_at <= now()
  ));
drop policy if exists blog_tags_admin_all on public.blog_tags;
create policy blog_tags_admin_all on public.blog_tags
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists blog_post_tags_public_read on public.blog_post_tags;
create policy blog_post_tags_public_read on public.blog_post_tags
  for select using (exists (
    select 1 from public.blog_posts p where p.id = blog_post_tags.post_id
      and p.status = 'published' and p.noindex = false
      and p.published_at is not null and p.published_at <= now()
  ));
drop policy if exists blog_post_tags_admin_all on public.blog_post_tags;
create policy blog_post_tags_admin_all on public.blog_post_tags
  for all using (public.is_admin()) with check (public.is_admin());

grant select on public.blog_posts, public.blog_categories, public.blog_tags, public.blog_post_tags to anon, authenticated;
grant insert, update, delete on public.blog_posts, public.blog_categories, public.blog_tags, public.blog_post_tags to authenticated;

insert into public.blog_categories (slug, name_en, name_ar, description_en, description_ar) values
  ('global-sourcing', 'Global Sourcing', 'التوريد العالمي', 'Sourcing strategies and supplier discovery worldwide.', 'استراتيجيات التوريد واكتشاف الموردين حول العالم.'),
  ('international-trade', 'International Trade', 'التجارة الدولية', 'Practical guidance on cross-border trade and trade operations.', 'إرشادات عملية حول التجارة عبر الحدود وعمليات الاستيراد والتصدير.'),
  ('manufacturing', 'Manufacturing', 'التصنيع', 'Manufacturing processes, quality, and factory operations.', 'عمليات التصنيع والجودة وإدارة المصانع.'),
  ('wholesale', 'Wholesale', 'تجارة الجملة', 'Wholesale markets, pricing, and distribution.', 'أسواق الجملة والتسعير والتوزيع.'),
  ('b2b-procurement', 'B2B Procurement', 'المشتريات بين الشركات', 'Procurement workflows and business purchasing.', 'عمليات المشتريات والشراء بين الشركات.'),
  ('export', 'Export', 'التصدير', 'Export readiness, documentation, and market expansion.', 'الاستعداد للتصدير والوثائق والتوسع في الأسواق.')
on conflict (slug) do nothing;
