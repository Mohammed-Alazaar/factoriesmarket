-- 010: hide companies' contact details from the public data connection.
-- Phone, address, website, registration / VAT numbers, email domain, map position and the creator's
-- user id can no longer be read with the public (anon) key or a signed-in user's key.
-- The site reads them with the secret key on the server, and only shows them to members who are
-- signed in, confirmed their email and completed the required profile items.
-- Safe to run more than once. Run in the Supabase SQL Editor.
--
-- Note: column-level grants. A column added to companies later is NOT readable with the public key
-- until it is added to the grant below.

revoke select on public.companies from anon, authenticated;

grant select (
  id, kind, status, legal_name, trade_name_en, trade_name_ar, normalized_name, slug,
  business_type, year_founded, employees, revenue_range, export_share_pct, ownership,
  country_code, city, languages, logo_url, cover_url, video_url,
  description_en, description_ar, verification_level, reliability_score, completeness_score,
  parent_company_id, approved_at, created_at, updated_at
) on public.companies to anon, authenticated;
