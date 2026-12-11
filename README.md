# Factories Market

First version (v1 preview) of factoriesmarket.com, a B2B marketplace that connects factories with business buyers.

- Next.js (App Router), English at `/` and Arabic (RTL) at `/ar`
- Pages: home, products (search + category filter), product detail, manufacturers, supplier profile, buying requests, post a request, join, sign in, about
- Listings are sample data in `lib/data.ts`; forms do not save yet. Supabase comes next.

## Run locally

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env.local` when Supabase is wired in. Never commit real keys.
