# Tawreedy

Tawreedy.com (توريدي), a global B2B marketplace. Manufacturers and suppliers from every country list their products and reach business buyers, starting with buyers in the Middle East and the Gulf.

- Next.js (App Router), English at `/` and Arabic (RTL) at `/ar`; Supabase (database, auth, storage); PostHog (EU) analytics with cookie consent; hosted on Vercel.
- Public site: home, products (search, category, supplier country, business type, verified only, price sort), product page (photos, prices, specs, inquiry form, save, report), manufacturer directory, supplier profile (capabilities, certificates, markets, reviews, verified badge), buying requests and their detail pages with a quote form, post a buying request.
- Dashboard (`/dashboard`): overview and notifications, messages, leads pipeline (CRM: stages, value, notes, tasks, follow-ups), buying requests matched to the supplier's categories, quotes, products (photos, prices, supply details), statistics, buyer requests with quote comparison, saved items, deals and reviews, company profile, verification request, account settings.
- Admin (`/admin`, for profiles with `is_admin`): overview, companies (status, verification, type), products, buying requests, users, verification requests, reports, reviews, demand insights (top and zero-result searches, supply vs demand by category) and categories.
- Email notifications over SMTP or Mailjet (optional, see `supabase/README.md`), forgot-password flow, Terms and Privacy pages.
- No sample data: lists show an empty state until real suppliers, products and requests exist.

## Run locally

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env.local` and fill in the Supabase keys. Never commit real keys. Database setup is in `supabase/README.md`.
