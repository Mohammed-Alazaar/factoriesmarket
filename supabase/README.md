# Database setup

Run in the Supabase SQL Editor, in order:

1. `001_schema.sql` — all tables, enums, triggers and row-level security (from the build plan).
2. `002_seed_and_public.sql` — countries, the 12 starter categories, and the rule that lets the site list open public buying requests.
3. `003_grants_and_rfq_fix.sql` — table permissions for the API roles, and a fix for a policy loop between rfqs and rfq_recipients.
4. `004_dashboards.sql` — a catch-all partition for view counters, and the line that makes your own account an admin (put your sign-in email in it first).
5. `005_categories.sql` — the full product category list: 24 sectors with 129 sub-categories. Safe to run again.
6. `006_seller_categories.sql` — suppliers' main categories, so buying requests reach new suppliers before they list products. Safe to run again.
7. `007_articles.sql` — the bilingual SEO Articles system (clusters, translations, sources, FAQs, keywords, revisions), its security rules and the `blog-media` bucket. Safe to run again. See `docs/ARTICLES.md`.
8. `008_admin_delete_articles.sql` — lets admins delete any article permanently (published or archived too) from the editorial desk. Safe to run again.
9. `009_listing_indexes.sql` — indexes for the public lists. Safe to run again.
10. `010_hide_company_contacts.sql` — keeps companies' contact details on the server. Safe to run again.
11. `011_write_permissions.sql` — members read through the API; every change goes through the site's server. Safe to run again.

Storage buckets (`media` public, `private-docs` private) are created by the site the first time someone uploads a photo or document.

New public images (product photos, logos, covers, article images) go to Cloudinary when `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` are set in Vercel, and to the Supabase buckets otherwise or when Cloudinary refuses an upload. Images already in Supabase keep working. Verification documents and article PDFs always stay in Supabase. `/api/health` shows which one is in use (`images`).

Then in Supabase → Authentication → URL Configuration set **Site URL** to the live site and add `<site>/**` to **Redirect URLs**, so email confirmation and password reset links come back to the site. For the live site: Site URL `https://www.tawreedy.com`, Redirect URLs `https://www.tawreedy.com/**` and `https://tawreedy.com/**`.

Keys live in Vercel environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`), never in the code.

## Email

Notification emails (new inquiry, new message, new quote, matching buying request, accepted quote, orders, verification result) and admin alerts are sent from our own mailbox over SMTP, or with [Mailjet](https://www.mailjet.com). Add in Vercel:

- `SMTP_HOST`, `SMTP_PORT` (465 or 587), `SMTP_USER` and `SMTP_PASSWORD` — the mailbox details from the mail hosting. Used when they are set.
- Or `MAILJET_API_KEY` and `MAILJET_SECRET_KEY` — from Mailjet, after verifying the tawreedy.com domain there (DNS records at Hostinger).
- `EMAIL_FROM` — for example `Tawreedy <noreply@tawreedy.com>`. With SMTP it must be the mailbox's own address.
- `ADMIN_EMAILS` — optional, comma separated; otherwise every admin account gets the admin alerts.

Without these the site still works and only shows notifications in the dashboard. Password reset and sign-up confirmation emails are sent by Supabase Auth itself; set the same mailbox (or Mailjet) as custom SMTP in Supabase → Authentication → Emails.

When Supabase sends through Mailjet, turn off click tracking in the Mailjet account settings, or its redirect replaces the confirmation and reset links. The site turns tracking off itself for the notification emails.
