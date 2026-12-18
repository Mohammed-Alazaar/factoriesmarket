-- 009: indexes for the public lists (products, suppliers, buying requests).
-- Without them every visit to the home page or /products sorts the whole catalogue,
-- so pages get slower and the database busier as more products are listed.
-- Safe to run more than once. Run in the Supabase SQL Editor.

create index if not exists products_listing_idx
  on public.products (quality_score desc, published_at desc)
  where status = 'published';

create index if not exists products_company_published_idx
  on public.products (company_id, quality_score desc, published_at desc)
  where status = 'published';

create index if not exists companies_listing_idx
  on public.companies (completeness_score desc, created_at desc)
  where status = 'active';

create index if not exists rfqs_public_open_idx
  on public.rfqs (created_at desc)
  where status = 'open' and visibility = 'public';

analyze public.products;
analyze public.companies;
analyze public.rfqs;
