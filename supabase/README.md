# Database setup

Run in the Supabase SQL Editor, in order:

1. `001_schema.sql` — all tables, enums, triggers and row-level security (from the build plan).
2. `002_seed_and_public.sql` — countries, the 12 starter categories, and the rule that lets the site list open public buying requests.
3. `003_grants_and_rfq_fix.sql` — table permissions for the API roles, and a fix for a policy loop between rfqs and rfq_recipients.
4. `004_dashboards.sql` — a catch-all partition for view counters, and the line that makes your own account an admin (put your sign-in email in it first).
5. `005_categories.sql` — the full product category list: 24 sectors with 129 sub-categories. Safe to run again.

Storage buckets (`media` public, `private-docs` private) are created by the site the first time someone uploads a photo or document.

Then in Supabase → Authentication → URL Configuration set **Site URL** to the live site and add `<site>/**` to **Redirect URLs**, so email confirmation links come back to the site.

Keys live in Vercel environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`), never in the code.
