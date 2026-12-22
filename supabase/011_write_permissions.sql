-- 011: members' browsers and API keys get read access only; every change goes through the site's server.
-- The site already saves everything with the server key after checking who the member is, so nothing
-- changes for members. The Articles tables keep the permissions set in 007.
-- Safe to run more than once. Run in the Supabase SQL Editor.
--
-- Note: a new table is read-only for members until a migration grants more.

do $$
declare t text;
begin
  for t in
    select c.relname
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p', 'v')
      and c.relname not like 'blog\_%'
      and c.relname <> 'article_staff'
  loop
    execute format('revoke insert, update, delete, truncate, references, trigger on public.%I from anon, authenticated', t);
  end loop;
end $$;

alter default privileges in schema public revoke insert, update, delete, truncate, references, trigger on tables from anon, authenticated;

drop policy if exists self_insert on public.company_members;
drop policy if exists auth_insert on public.companies;
drop policy if exists members_update on public.companies;

-- Check: should return no rows.
select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon', 'authenticated')
  and privilege_type in ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')
  and table_name not like 'blog\_%' and table_name <> 'article_staff';
