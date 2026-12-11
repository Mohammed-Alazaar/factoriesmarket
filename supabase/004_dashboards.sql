-- Factories Market: step 4 — dashboards, messaging and admin.
-- Run once in the Supabase SQL Editor.

-- 1. Analytics events: a catch-all partition so view counters keep working after March 2027.
create table if not exists events_default partition of events default;
grant select, insert on events_default to service_role;

-- 2. Make yourself an admin. Replace the email with the one you sign in with, then run.
update profiles set is_admin = true
where id = (select id from auth.users where email = 'YOUR-EMAIL@example.com');
