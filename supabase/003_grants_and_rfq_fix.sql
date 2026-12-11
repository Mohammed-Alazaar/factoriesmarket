-- Factories Market: fix 1 of 2 — table permissions for the website's API roles.
-- New Supabase projects don't grant tables to the API roles automatically.
-- Row-level security (already on for every table) still decides which rows each person can see or change.
grant usage on schema public to anon, authenticated, service_role;
grant select on all tables in schema public to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to anon, authenticated, service_role;
grant execute on all functions in schema public to anon, authenticated, service_role;
alter default privileges in schema public grant select on tables to anon;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to anon, authenticated, service_role;

-- Fix 2 of 2 — the rfqs and rfq_recipients policies referred to each other (infinite recursion).
-- Look up the user's own request ids through a security-definer function instead.
create or replace function my_rfq_ids() returns setof uuid language sql stable security definer set search_path = public as $$
  select id from rfqs where buyer_company_id in (select my_company_ids())
$$;
drop policy if exists buyer_read on rfq_recipients;
create policy buyer_read on rfq_recipients for select using (rfq_id in (select my_rfq_ids()));
