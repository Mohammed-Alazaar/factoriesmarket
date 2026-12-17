-- Tawreedy: main product categories a supplier chooses on its company profile.
-- Buying requests in these categories reach the supplier even before it lists any product.
-- Safe to run again.
create table if not exists seller_categories (
  company_id  uuid references companies(id) on delete cascade,
  category_id uuid references categories(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (company_id, category_id)
);
create index if not exists seller_categories_category_idx on seller_categories(category_id);

alter table seller_categories enable row level security;
drop policy if exists admin_all on seller_categories;
create policy admin_all on seller_categories for all using (is_admin()) with check (is_admin());
drop policy if exists members_rw on seller_categories;
create policy members_rw on seller_categories for all using (company_id in (select my_company_ids())) with check (company_id in (select my_company_ids()));
drop policy if exists read_all on seller_categories;
create policy read_all on seller_categories for select using (true);

grant select on seller_categories to anon;
grant select, insert, update, delete on seller_categories to authenticated;
grant all on seller_categories to service_role;
