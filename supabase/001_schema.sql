-- =====================================================================
-- B2B marketplace: initial database schema (Supabase / Postgres 15+)
-- Version 0.1 · 2026-12-10 · for review before build
-- Run in order on a fresh Supabase project (SQL editor or as migration).
-- Modules:
--   1 Identity & companies   2 Catalog & taxonomy   3 Saved items
--   4 Messaging              5 RFQs & quotes        6 Seller CRM
--   7 Trust & moderation     8 Analytics            9 Consent, notifications, admin
-- =====================================================================

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;
create extension if not exists unaccent;
create extension if not exists vector;      -- pgvector, for semantic search later
-- pg_cron is enabled from the Supabase dashboard (Database > Extensions)

-- ---------------------------------------------------------------------
-- ENUMS
-- ---------------------------------------------------------------------
create type user_role          as enum ('buyer', 'seller', 'both', 'admin');
create type company_kind       as enum ('seller', 'buyer', 'both');
create type business_type      as enum ('manufacturer', 'trading_company', 'manufacturer_and_trader', 'agent', 'service_provider');
create type buyer_type         as enum ('importer', 'distributor', 'wholesaler', 'retailer', 'ecommerce', 'contractor', 'manufacturer', 'government_ngo', 'horeca', 'sourcing_agent', 'other');
create type member_role        as enum ('owner', 'admin', 'sales', 'viewer');
create type company_status     as enum ('draft', 'pending_review', 'active', 'suspended', 'rejected');
create type verification_level as enum ('none', 'email', 'phone', 'documents', 'video_call', 'onsite_audit');
create type employees_range    as enum ('1-10', '11-50', '51-200', '201-500', '500+');
create type money_range        as enum ('<50k', '50k-250k', '250k-1m', '1m-5m', '5m-20m', '20m+');
create type market_kind        as enum ('current_export', 'target_export', 'preferred_origin', 'excluded_origin');
create type product_status     as enum ('draft', 'pending_review', 'published', 'unpublished', 'rejected');
create type price_basis        as enum ('EXW', 'FCA', 'FOB', 'CFR', 'CIF', 'DAP', 'DDP');
create type hs_confidence      as enum ('auto', 'seller', 'admin');
create type media_type         as enum ('image', 'video', 'pdf');
create type order_frequency    as enum ('one_off', 'monthly', 'quarterly', 'yearly');
create type buying_timeline    as enum ('researching', 'within_3_months', 'urgent');
create type conversation_status as enum ('open', 'archived', 'blocked');
create type rfq_status         as enum ('draft', 'pending_review', 'open', 'awarded', 'expired', 'cancelled');
create type quote_status       as enum ('submitted', 'accepted', 'rejected', 'withdrawn', 'expired');
create type lead_stage         as enum ('new', 'contacted', 'quote', 'negotiation', 'won', 'lost');
create type lead_source        as enum ('message', 'rfq', 'manual');
create type lost_reason        as enum ('price', 'moq', 'lead_time', 'quality', 'no_reply', 'certification', 'shipping', 'other');
create type report_status      as enum ('open', 'reviewing', 'resolved', 'dismissed');
create type review_status      as enum ('pending', 'published', 'hidden');
create type verification_status as enum ('submitted', 'approved', 'rejected');
create type score_type         as enum ('reliability', 'buyer_intent', 'completeness', 'listing_quality');
create type consent_type       as enum ('terms', 'privacy', 'analytics', 'marketing', 'data_sharing');
create type saved_item_type    as enum ('product', 'company', 'rfq');

-- ---------------------------------------------------------------------
-- SHARED HELPERS
-- ---------------------------------------------------------------------
create or replace function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- Arabic/Latin normalization for search and de-duplication
create or replace function normalize_text(t text) returns text language sql immutable as $$
  select lower(trim(regexp_replace(
           translate(unaccent(coalesce(t,'')), 'أإآٱىةـ', 'اااايه'),
           '\s+', ' ', 'g')))
$$;

-- =====================================================================
-- MODULE 2 (reference data first): COUNTRIES, CATEGORIES, HS CODES
-- =====================================================================
create table countries (
  code        char(2) primary key,            -- ISO 3166-1 alpha-2
  name_en     text not null,
  name_ar     text not null,
  region      text,                           -- e.g. GCC, Levant, North Africa, EU
  currency    char(3)
);

create table hs_codes (
  code            varchar(6) primary key,     -- 6-digit HS
  chapter         varchar(2) not null,
  heading         varchar(4) not null,
  description_en  text not null,
  description_ar  text
);

create table categories (
  id                 uuid primary key default gen_random_uuid(),
  parent_id          uuid references categories(id) on delete restrict,
  level              smallint not null default 1,
  slug               text unique not null,
  name_en            text not null,
  name_ar            text not null,
  attribute_template jsonb not null default '[]',   -- [{key, label_en, label_ar, type, unit, options}]
  is_active          boolean not null default true,
  sort_order         int not null default 0,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create table category_hs_map (
  category_id uuid references categories(id) on delete cascade,
  hs_code     varchar(6) references hs_codes(code) on delete cascade,
  primary key (category_id, hs_code)
);

create table synonyms (
  id              uuid primary key default gen_random_uuid(),
  term            text not null,
  normalized_term text generated always as (normalize_text(term)) stored,
  language        varchar(5) not null,        -- ar, en, tr
  category_id     uuid references categories(id) on delete cascade,
  hs_code         varchar(6) references hs_codes(code),
  created_at      timestamptz not null default now()
);

-- =====================================================================
-- MODULE 1: IDENTITY & COMPANIES
-- =====================================================================
create table companies (
  id                  uuid primary key default gen_random_uuid(),
  kind                company_kind not null,
  status              company_status not null default 'draft',
  legal_name          text not null,
  trade_name_en       text,
  trade_name_ar       text,
  normalized_name     text generated always as (normalize_text(coalesce(trade_name_en, legal_name))) stored,
  slug                text unique,
  registration_no     text,
  vat_no              text,
  business_type       business_type,
  year_founded        smallint check (year_founded between 1800 and 2100),
  employees           employees_range,
  revenue_range       money_range,
  export_share_pct    smallint check (export_share_pct between 0 and 100),
  ownership           text,
  country_code        char(2) references countries(code),
  city                text,
  address             text,
  lat                 double precision,
  lng                 double precision,
  website             text,
  email_domain        text,
  phone               text,
  languages           text[] not null default '{}',
  logo_url            text,
  cover_url           text,
  video_url           text,
  description_en      text,
  description_ar      text,
  verification_level  verification_level not null default 'none',
  reliability_score   smallint,
  completeness_score  smallint not null default 0,
  parent_company_id   uuid references companies(id),
  approved_at         timestamptz,
  created_by          uuid,                   -- auth.users id
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index companies_country_idx on companies(country_code);
create index companies_status_kind_idx on companies(status, kind);
create index companies_name_trgm on companies using gin (normalized_name gin_trgm_ops);
create unique index companies_reg_unique on companies(country_code, registration_no) where registration_no is not null;

create table profiles (
  id                uuid primary key references auth.users(id) on delete cascade,
  full_name         text,
  phone             text,
  phone_verified    boolean not null default false,
  role              user_role not null default 'buyer',
  locale            varchar(5) not null default 'ar',
  country_code      char(2) references countries(code),
  job_title         text,
  heard_from        text,
  default_company_id uuid references companies(id) on delete set null,
  is_admin          boolean not null default false,
  last_seen_at      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table company_members (
  company_id  uuid references companies(id) on delete cascade,
  user_id     uuid references profiles(id) on delete cascade,
  role        member_role not null default 'owner',
  created_at  timestamptz not null default now(),
  primary key (company_id, user_id)
);
create index company_members_user_idx on company_members(user_id);

create table company_invitations (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references companies(id) on delete cascade,
  email       text not null,
  role        member_role not null default 'sales',
  token       text not null unique default encode(gen_random_bytes(24), 'hex'),
  invited_by  uuid references profiles(id),
  accepted_at timestamptz,
  expires_at  timestamptz not null default now() + interval '14 days',
  created_at  timestamptz not null default now()
);

create table seller_capabilities (
  company_id        uuid primary key references companies(id) on delete cascade,
  factory_area_m2   int,
  production_lines  smallint,
  monthly_capacity_note text,
  oem               boolean default false,
  odm               boolean default false,
  private_label     boolean default false,
  customization     text[] default '{}',      -- logo, packaging, formula, size, colour
  rnd_team          boolean default false,
  qc_lab            boolean default false,
  sample_lead_days  smallint,
  bulk_lead_days    smallint,
  incoterms         price_basis[] default '{}',
  payment_terms     text[] default '{}',      -- TT, LC, DP, open_account, escrow
  nearest_port      text,
  trade_shows       text[] default '{}',
  updated_at        timestamptz not null default now()
);

create table company_markets (
  company_id    uuid references companies(id) on delete cascade,
  country_code  char(2) references countries(code),
  kind          market_kind not null,
  primary key (company_id, country_code, kind)
);

create table company_certifications (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references companies(id) on delete cascade,
  cert_type   text not null,                  -- ISO9001, HALAL, CE, SASO, ...
  issuer      text,
  number      text,
  issued_at   date,
  expires_at  date,
  file_path   text,                           -- private storage path
  verified    boolean not null default false,
  verified_by uuid references profiles(id),
  created_at  timestamptz not null default now()
);
create index company_cert_type_idx on company_certifications(cert_type);

create table buyer_profiles (
  company_id          uuid primary key references companies(id) on delete cascade,
  buyer_type          buyer_type not null,
  industry_category_id uuid references categories(id),
  annual_volume       money_range,
  typical_order       money_range,
  order_frequency     order_frequency,
  timeline            buying_timeline,
  payment_terms       text[] default '{}',
  incoterms           price_basis[] default '{}',
  destination_ports   text[] default '{}',
  certifications_required text[] default '{}',
  updated_at          timestamptz not null default now()
);

create table buyer_interests (
  company_id  uuid references companies(id) on delete cascade,
  category_id uuid references categories(id) on delete cascade,
  hs_code     varchar(6) references hs_codes(code),
  primary key (company_id, category_id)
);

-- =====================================================================
-- MODULE 2 (cont.): PRODUCTS
-- =====================================================================
create table products (
  id                uuid primary key default gen_random_uuid(),
  company_id        uuid not null references companies(id) on delete cascade,
  category_id       uuid not null references categories(id),
  hs_code           varchar(6) references hs_codes(code),
  hs_confidence     hs_confidence,
  status            product_status not null default 'draft',
  slug              text unique,
  title_en          text,
  title_ar          text,
  description_en    text,
  description_ar    text,
  attributes        jsonb not null default '{}',
  moq               numeric,
  moq_unit          text,
  price_min         numeric,
  price_max         numeric,
  currency          char(3) default 'USD',
  price_usd_min     numeric,                  -- normalized at save time
  price_usd_max     numeric,
  price_basis       price_basis,
  price_on_request  boolean not null default false,
  lead_time_days    smallint,
  monthly_capacity  numeric,
  capacity_unit     text,
  sample_available  boolean default false,
  sample_price      numeric,
  customization     text[] default '{}',
  certifications    text[] default '{}',
  quality_score     smallint not null default 0,
  search_text       tsvector generated always as (
                      to_tsvector('simple', normalize_text(coalesce(title_en,'') || ' ' || coalesce(title_ar,'') || ' ' || coalesce(description_en,'') || ' ' || coalesce(description_ar,'')))
                    ) stored,
  embedding         vector(1536),
  published_at      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check (price_min is null or price_max is null or price_min <= price_max)
);
create index products_company_idx on products(company_id);
create index products_cat_status_idx on products(category_id, status);
create index products_hs_idx on products(hs_code);
create index products_search_idx on products using gin(search_text);
create index products_attr_idx on products using gin(attributes);

create table product_media (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references products(id) on delete cascade,
  url         text not null,
  type        media_type not null default 'image',
  position    smallint not null default 0,
  alt_en      text,
  alt_ar      text,
  created_at  timestamptz not null default now()
);

create table product_price_history (       -- append-only
  id          bigint generated always as identity primary key,
  product_id  uuid not null references products(id) on delete cascade,
  price_min   numeric,
  price_max   numeric,
  currency    char(3),
  moq         numeric,
  price_basis price_basis,
  recorded_at timestamptz not null default now()
);
create index pph_product_idx on product_price_history(product_id, recorded_at);

-- =====================================================================
-- MODULE 3: SAVED ITEMS & SEARCHES
-- =====================================================================
create table saved_items (
  user_id    uuid references profiles(id) on delete cascade,
  item_type  saved_item_type not null,
  item_id    uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, item_type, item_id)
);

create table saved_searches (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references profiles(id) on delete cascade,
  query           text,
  filters         jsonb not null default '{}',
  alert_frequency text not null default 'weekly',   -- off, daily, weekly
  last_alerted_at timestamptz,
  created_at      timestamptz not null default now()
);

-- =====================================================================
-- MODULE 4: MESSAGING
-- =====================================================================
create table conversations (
  id                 uuid primary key default gen_random_uuid(),
  buyer_company_id   uuid not null references companies(id) on delete cascade,
  seller_company_id  uuid not null references companies(id) on delete cascade,
  product_id         uuid references products(id) on delete set null,
  rfq_id             uuid,                    -- fk added after rfqs
  started_by         uuid references profiles(id),
  status             conversation_status not null default 'open',
  first_reply_at     timestamptz,
  last_message_at    timestamptz,
  buyer_unread       int not null default 0,
  seller_unread      int not null default 0,
  created_at         timestamptz not null default now()
);
create index conv_buyer_idx on conversations(buyer_company_id, last_message_at desc);
create index conv_seller_idx on conversations(seller_company_id, last_message_at desc);

create table messages (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references conversations(id) on delete cascade,
  sender_id        uuid references profiles(id) on delete set null,
  sender_company_id uuid references companies(id) on delete set null,
  body             text,
  attachments      jsonb not null default '[]',   -- [{path, name, size, mime}]
  language         varchar(5),
  read_at          timestamptz,
  created_at       timestamptz not null default now()
);
create index messages_conv_idx on messages(conversation_id, created_at);

-- =====================================================================
-- MODULE 5: RFQs & QUOTES
-- =====================================================================
create table rfqs (
  id                   uuid primary key default gen_random_uuid(),
  buyer_company_id     uuid not null references companies(id) on delete cascade,
  created_by           uuid references profiles(id),
  status               rfq_status not null default 'pending_review',
  title                text not null,
  category_id          uuid references categories(id),
  hs_code              varchar(6) references hs_codes(code),
  specs                jsonb not null default '{}',
  description          text,
  quantity             numeric not null,
  unit                 text not null,
  target_price         numeric,
  currency             char(3) default 'USD',
  destination_country  char(2) references countries(code),
  destination_port     text,
  incoterm             price_basis,
  recurrence           order_frequency default 'one_off',
  certifications_required text[] default '{}',
  preferred_origins    char(2)[] default '{}',
  deadline             date,
  visibility           text not null default 'matched',   -- matched | public
  attachments          jsonb not null default '[]',
  closed_at            timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index rfqs_cat_status_idx on rfqs(category_id, status);
create index rfqs_buyer_idx on rfqs(buyer_company_id);
alter table conversations add constraint conversations_rfq_fk foreign key (rfq_id) references rfqs(id) on delete set null;

create table rfq_recipients (
  rfq_id             uuid references rfqs(id) on delete cascade,
  seller_company_id  uuid references companies(id) on delete cascade,
  match_score        numeric,
  notified_at        timestamptz,
  viewed_at          timestamptz,
  declined_at        timestamptz,
  primary key (rfq_id, seller_company_id)
);
create index rfq_recipients_seller_idx on rfq_recipients(seller_company_id);

create table quotes (
  id                 uuid primary key default gen_random_uuid(),
  rfq_id             uuid not null references rfqs(id) on delete cascade,
  seller_company_id  uuid not null references companies(id) on delete cascade,
  created_by         uuid references profiles(id),
  status             quote_status not null default 'submitted',
  unit_price         numeric not null,
  currency           char(3) not null default 'USD',
  moq                numeric,
  lead_time_days     smallint,
  incoterm           price_basis,
  payment_terms      text,
  valid_until        date,
  notes              text,
  rejection_reason   text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (rfq_id, seller_company_id)
);

-- =====================================================================
-- MODULE 6: SELLER CRM
-- =====================================================================
create table leads (
  id                 uuid primary key default gen_random_uuid(),
  seller_company_id  uuid not null references companies(id) on delete cascade,
  buyer_company_id   uuid references companies(id) on delete set null,
  conversation_id    uuid references conversations(id) on delete set null,
  rfq_id             uuid references rfqs(id) on delete set null,
  product_id         uuid references products(id) on delete set null,
  source             lead_source not null,
  stage              lead_stage not null default 'new',
  title              text,
  value              numeric,
  currency           char(3) default 'USD',
  lost_reason        lost_reason,
  owner_user_id      uuid references profiles(id) on delete set null,
  tags               text[] default '{}',
  next_follow_up_at  timestamptz,
  stage_changed_at   timestamptz not null default now(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index leads_seller_stage_idx on leads(seller_company_id, stage);

create table lead_stage_history (          -- append-only
  id          bigint generated always as identity primary key,
  lead_id     uuid not null references leads(id) on delete cascade,
  from_stage  lead_stage,
  to_stage    lead_stage not null,
  changed_by  uuid references profiles(id),
  changed_at  timestamptz not null default now()
);

create table lead_notes (
  id          uuid primary key default gen_random_uuid(),
  lead_id     uuid not null references leads(id) on delete cascade,
  author_id   uuid references profiles(id) on delete set null,
  body        text not null,
  created_at  timestamptz not null default now()
);

create table lead_tasks (
  id          uuid primary key default gen_random_uuid(),
  lead_id     uuid not null references leads(id) on delete cascade,
  assignee_id uuid references profiles(id) on delete set null,
  title       text not null,
  due_at      timestamptz,
  done_at     timestamptz,
  created_at  timestamptz not null default now()
);

create table deals (
  id                uuid primary key default gen_random_uuid(),
  lead_id           uuid unique references leads(id) on delete set null,
  seller_company_id uuid not null references companies(id) on delete cascade,
  buyer_company_id  uuid references companies(id) on delete set null,
  product_id        uuid references products(id) on delete set null,
  value             numeric,
  currency          char(3) default 'USD',
  quantity          numeric,
  unit              text,
  seller_confirmed  boolean not null default true,
  buyer_confirmed   boolean not null default false,
  closed_at         timestamptz not null default now()
);

-- =====================================================================
-- MODULE 7: TRUST & MODERATION
-- =====================================================================
create table reviews (
  id                 uuid primary key default gen_random_uuid(),
  deal_id            uuid unique references deals(id) on delete set null,
  seller_company_id  uuid not null references companies(id) on delete cascade,
  buyer_company_id   uuid not null references companies(id) on delete cascade,
  author_id          uuid references profiles(id) on delete set null,
  quality            smallint check (quality between 1 and 5),
  communication      smallint check (communication between 1 and 5),
  delivery           smallint check (delivery between 1 and 5),
  accuracy           smallint check (accuracy between 1 and 5),
  body               text,
  seller_reply       text,
  status             review_status not null default 'pending',
  created_at         timestamptz not null default now()
);

create table reports (
  id           uuid primary key default gen_random_uuid(),
  reporter_id  uuid references profiles(id) on delete set null,
  target_type  text not null,                 -- company, product, message, rfq, review
  target_id    uuid not null,
  reason       text not null,
  details      text,
  status       report_status not null default 'open',
  resolved_by  uuid references profiles(id),
  resolution   text,
  created_at   timestamptz not null default now()
);

create table verification_requests (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null references companies(id) on delete cascade,
  level         verification_level not null,
  documents     jsonb not null default '[]',  -- private storage paths
  status        verification_status not null default 'submitted',
  reviewer_id   uuid references profiles(id),
  reviewer_note text,
  created_at    timestamptz not null default now(),
  decided_at    timestamptz
);

-- =====================================================================
-- MODULE 8: ANALYTICS
-- =====================================================================
create table events (
  event_id     uuid not null default gen_random_uuid(),
  event_name   text not null,
  occurred_at  timestamptz not null default now(),
  user_id      uuid,
  anonymous_id text,
  session_id   text,
  company_id   uuid,
  properties   jsonb not null default '{}',
  context      jsonb not null default '{}',   -- locale, country, device, utm, page
  primary key (event_id, occurred_at)
) partition by range (occurred_at);
create table events_2026_12 partition of events for values from ('2026-12-01') to ('2027-01-01');
create table events_2027_01 partition of events for values from ('2027-01-01') to ('2027-02-01');
create table events_2027_02 partition of events for values from ('2027-02-01') to ('2027-03-01');
create table events_2027_03 partition of events for values from ('2027-03-01') to ('2027-04-01');
-- add a monthly pg_cron job to create next month's partition
create index events_name_time_idx on events(event_name, occurred_at);
create index events_company_idx on events(company_id, occurred_at);

create table search_logs (
  id                  bigint generated always as identity primary key,
  query_raw           text,
  query_normalized    text,
  language            varchar(5),
  user_id             uuid,
  anonymous_id        text,
  company_id          uuid,
  country_code        char(2),
  filters             jsonb not null default '{}',
  result_count        int not null,
  is_zero_result      boolean generated always as (result_count = 0) stored,
  matched_category_id uuid,
  matched_hs_code     varchar(6),
  clicked_ids         uuid[] not null default '{}',
  created_at          timestamptz not null default now()
);
create index search_logs_time_idx on search_logs(created_at);
create index search_logs_zero_idx on search_logs(is_zero_result, created_at);

create table daily_seller_stats (
  company_id            uuid references companies(id) on delete cascade,
  date                  date not null,
  profile_views         int default 0,
  product_views         int default 0,
  search_impressions    int default 0,
  contact_clicks        int default 0,
  conversations_new     int default 0,
  replies               int default 0,
  median_reply_minutes  int,
  rfqs_received         int default 0,
  quotes_sent           int default 0,
  leads_won             int default 0,
  primary key (company_id, date)
);

create table daily_demand_stats (
  date             date not null,
  category_id      uuid,
  hs_code          varchar(6),
  buyer_country    char(2),
  searches         int default 0,
  zero_results     int default 0,
  product_views    int default 0,
  rfqs             int default 0,
  rfq_quantity     numeric default 0,
  rfq_value_usd    numeric default 0,
  active_listings  int default 0
);
create unique index dds_unique on daily_demand_stats(date, coalesce(category_id, '00000000-0000-0000-0000-000000000000'), coalesce(hs_code, ''), coalesce(buyer_country, ''));

create table scores (
  company_id   uuid references companies(id) on delete cascade,
  score_type   score_type not null,
  value        smallint not null,
  components   jsonb not null default '{}',
  computed_at  timestamptz not null default now(),
  primary key (company_id, score_type)
);

create table enrichment_records (
  id           bigint generated always as identity primary key,
  company_id   uuid not null references companies(id) on delete cascade,
  source       text not null,                 -- registry, website, places_api, comtrade, ai
  field        text not null,
  value        jsonb,
  confidence   numeric,
  status       text not null default 'suggested',   -- suggested | accepted | rejected
  fetched_at   timestamptz not null default now()
);

-- =====================================================================
-- MODULE 9: CONSENT, NOTIFICATIONS, ADMIN
-- =====================================================================
create table consent_log (                 -- append-only
  id              bigint generated always as identity primary key,
  user_id         uuid references profiles(id) on delete set null,
  anonymous_id    text,
  consent_type    consent_type not null,
  granted         boolean not null,
  policy_version  text not null,
  ip_hash         text,
  created_at      timestamptz not null default now()
);

create table notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references profiles(id) on delete cascade,
  type        text not null,                  -- new_message, new_rfq, quote_received, ...
  payload     jsonb not null default '{}',
  channel     text not null default 'in_app', -- in_app | email
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index notifications_user_idx on notifications(user_id, read_at);

create table admin_audit_log (             -- append-only
  id          bigint generated always as identity primary key,
  admin_id    uuid references profiles(id),
  action      text not null,                  -- approve_company, reject_product, view_messages, ...
  target_type text,
  target_id   uuid,
  details     jsonb not null default '{}',
  created_at  timestamptz not null default now()
);

-- =====================================================================
-- TRIGGERS
-- =====================================================================
do $$ declare t text; begin
  foreach t in array array['categories','companies','profiles','products','rfqs','quotes','leads'] loop
    execute format('create trigger %I_updated_at before update on %I for each row execute function set_updated_at()', t, t);
  end loop;
end $$;

-- New auth user -> profile row
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, role, locale)
  values (new.id, new.raw_user_meta_data->>'full_name',
          coalesce((new.raw_user_meta_data->>'role')::user_role, 'buyer'),
          coalesce(new.raw_user_meta_data->>'locale', 'ar'));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- Price history on insert / price change
create or replace function log_price_change() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' or (new.price_min, new.price_max, new.currency, new.moq, new.price_basis)
       is distinct from (old.price_min, old.price_max, old.currency, old.moq, old.price_basis) then
    insert into product_price_history(product_id, price_min, price_max, currency, moq, price_basis)
    values (new.id, new.price_min, new.price_max, new.currency, new.moq, new.price_basis);
  end if;
  return new;
end $$;
create trigger products_price_history after insert or update on products for each row execute function log_price_change();

-- Lead stage history
create or replace function log_lead_stage() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    insert into lead_stage_history(lead_id, from_stage, to_stage, changed_by) values (new.id, null, new.stage, auth.uid());
  elsif new.stage is distinct from old.stage then
    new.stage_changed_at = now();
    insert into lead_stage_history(lead_id, from_stage, to_stage, changed_by) values (new.id, old.stage, new.stage, auth.uid());
  end if;
  return new;
end $$;
create trigger leads_stage_ins after insert on leads for each row execute function log_lead_stage();
create trigger leads_stage_upd before update on leads for each row execute function log_lead_stage();

-- Conversation bookkeeping: last_message_at, first_reply_at, unread counters
create or replace function on_message_insert() returns trigger language plpgsql security definer set search_path = public as $$
declare c conversations;
begin
  select * into c from conversations where id = new.conversation_id;
  update conversations set
    last_message_at = new.created_at,
    first_reply_at  = case when c.first_reply_at is null and new.sender_company_id = c.seller_company_id
                           then new.created_at else c.first_reply_at end,
    buyer_unread    = case when new.sender_company_id = c.seller_company_id then c.buyer_unread + 1 else c.buyer_unread end,
    seller_unread   = case when new.sender_company_id = c.buyer_company_id  then c.seller_unread + 1 else c.seller_unread end
  where id = c.id;
  return new;
end $$;
create trigger messages_after_insert after insert on messages for each row execute function on_message_insert();

-- New conversation -> lead in seller CRM
create or replace function conversation_to_lead() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into leads(seller_company_id, buyer_company_id, conversation_id, product_id, rfq_id, source)
  values (new.seller_company_id, new.buyer_company_id, new.id, new.product_id, new.rfq_id,
          case when new.rfq_id is null then 'message'::lead_source else 'rfq'::lead_source end);
  return new;
end $$;
create trigger conversations_create_lead after insert on conversations for each row execute function conversation_to_lead();

-- =====================================================================
-- ROW LEVEL SECURITY
-- =====================================================================
create or replace function is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from profiles where id = auth.uid()), false)
$$;

create or replace function my_company_ids() returns setof uuid language sql stable security definer set search_path = public as $$
  select company_id from company_members where user_id = auth.uid()
$$;

-- "Buyer gate": user belongs to an active buyer company with a completed buyer profile
create or replace function buyer_profile_complete() returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from company_members m
    join companies c on c.id = m.company_id
    join buyer_profiles b on b.company_id = c.id
    where m.user_id = auth.uid() and c.kind in ('buyer','both') and c.completeness_score >= 70
  )
$$;

do $$ declare t text; begin
  foreach t in array array[
    'countries','hs_codes','categories','category_hs_map','synonyms','companies','profiles','company_members',
    'company_invitations','seller_capabilities','company_markets','company_certifications','buyer_profiles',
    'buyer_interests','products','product_media','product_price_history','saved_items','saved_searches',
    'conversations','messages','rfqs','rfq_recipients','quotes','leads','lead_stage_history','lead_notes',
    'lead_tasks','deals','reviews','reports','verification_requests','events','search_logs',
    'daily_seller_stats','daily_demand_stats','scores','enrichment_records','consent_log','notifications',
    'admin_audit_log'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy admin_all on %I for all using (is_admin()) with check (is_admin())', t);
  end loop;
end $$;

-- Reference data: readable by everyone
create policy read_all on countries        for select using (true);
create policy read_all on hs_codes         for select using (true);
create policy read_all on categories       for select using (is_active);
create policy read_all on category_hs_map  for select using (true);
create policy read_all on synonyms         for select using (true);

-- Profiles: own row
create policy own_select on profiles for select using (id = auth.uid());
create policy own_update on profiles for update using (id = auth.uid()) with check (id = auth.uid() and is_admin = false);

-- Companies: public sees active sellers; members see and edit their own
create policy public_active_sellers on companies for select using (status = 'active' and kind in ('seller','both'));
create policy members_select on companies for select using (id in (select my_company_ids()));
create policy members_update on companies for update using (id in (select my_company_ids()));
create policy auth_insert on companies for insert with check (auth.uid() is not null and created_by = auth.uid());
-- buyers' company names are visible to sellers they talk to
create policy counterpart_select on companies for select using (
  id in (select buyer_company_id from conversations where seller_company_id in (select my_company_ids()))
);
-- NOTE: phone/website of sellers is hidden from non-gated users in the API layer (view public_companies)

create policy members_rw on company_members for select using (company_id in (select my_company_ids()));
create policy self_insert on company_members for insert with check (user_id = auth.uid());
create policy members_rw on company_invitations for all using (company_id in (select my_company_ids())) with check (company_id in (select my_company_ids()));

-- Seller detail tables: public read for active sellers, members write
create policy public_read on seller_capabilities for select using (company_id in (select id from companies where status = 'active'));
create policy members_write on seller_capabilities for all using (company_id in (select my_company_ids())) with check (company_id in (select my_company_ids()));
create policy public_read on company_markets for select using (company_id in (select id from companies where status = 'active'));
create policy members_write on company_markets for all using (company_id in (select my_company_ids())) with check (company_id in (select my_company_ids()));
create policy public_read on company_certifications for select using (company_id in (select id from companies where status = 'active'));
create policy members_write on company_certifications for all using (company_id in (select my_company_ids())) with check (company_id in (select my_company_ids()));

-- Buyer profile: private to members (sellers see a summary via conversations view)
create policy members_rw on buyer_profiles  for all using (company_id in (select my_company_ids())) with check (company_id in (select my_company_ids()));
create policy members_rw on buyer_interests for all using (company_id in (select my_company_ids())) with check (company_id in (select my_company_ids()));

-- Products
create policy public_published on products for select using (status = 'published');
create policy members_rw on products for all using (company_id in (select my_company_ids())) with check (company_id in (select my_company_ids()));
create policy public_media on product_media for select using (product_id in (select id from products where status = 'published'));
create policy members_media on product_media for all using (product_id in (select id from products where company_id in (select my_company_ids())))
  with check (product_id in (select id from products where company_id in (select my_company_ids())));
create policy members_read on product_price_history for select using (product_id in (select id from products where company_id in (select my_company_ids())));

-- Saved
create policy own_rw on saved_items    for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_rw on saved_searches for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Messaging: only the two companies; buyer must pass the gate to start
create policy parties_select on conversations for select using (
  buyer_company_id in (select my_company_ids()) or seller_company_id in (select my_company_ids()));
create policy buyer_start on conversations for insert with check (
  buyer_company_id in (select my_company_ids()) and buyer_profile_complete());
create policy parties_update on conversations for update using (
  buyer_company_id in (select my_company_ids()) or seller_company_id in (select my_company_ids()));
create policy parties_select on messages for select using (conversation_id in (select id from conversations));
create policy parties_insert on messages for insert with check (
  sender_id = auth.uid() and sender_company_id in (select my_company_ids())
  and conversation_id in (select id from conversations where status = 'open'));
create policy parties_update on messages for update using (conversation_id in (select id from conversations));

-- RFQs: buyer owns; matched sellers read
create policy buyer_rw on rfqs for all using (buyer_company_id in (select my_company_ids()))
  with check (buyer_company_id in (select my_company_ids()) and buyer_profile_complete());
create policy recipients_read on rfqs for select using (
  status = 'open' and id in (select rfq_id from rfq_recipients where seller_company_id in (select my_company_ids())));
create policy seller_read on rfq_recipients for select using (seller_company_id in (select my_company_ids()));
create policy seller_update on rfq_recipients for update using (seller_company_id in (select my_company_ids()));
create policy buyer_read on rfq_recipients for select using (rfq_id in (select id from rfqs where buyer_company_id in (select my_company_ids())));
create policy seller_rw on quotes for all using (seller_company_id in (select my_company_ids())) with check (seller_company_id in (select my_company_ids()));
create policy buyer_read on quotes for select using (rfq_id in (select id from rfqs where buyer_company_id in (select my_company_ids())));
create policy buyer_decide on quotes for update using (rfq_id in (select id from rfqs where buyer_company_id in (select my_company_ids())));

-- CRM: seller members only
create policy members_rw on leads for all using (seller_company_id in (select my_company_ids())) with check (seller_company_id in (select my_company_ids()));
create policy members_read on lead_stage_history for select using (lead_id in (select id from leads));
create policy members_rw on lead_notes for all using (lead_id in (select id from leads)) with check (lead_id in (select id from leads));
create policy members_rw on lead_tasks for all using (lead_id in (select id from leads)) with check (lead_id in (select id from leads));
create policy parties_rw on deals for all using (
  seller_company_id in (select my_company_ids()) or buyer_company_id in (select my_company_ids()))
  with check (seller_company_id in (select my_company_ids()) or buyer_company_id in (select my_company_ids()));

-- Trust
create policy public_read on reviews for select using (status = 'published');
create policy buyer_write on reviews for insert with check (buyer_company_id in (select my_company_ids()) and author_id = auth.uid());
create policy seller_reply on reviews for update using (seller_company_id in (select my_company_ids()));
create policy own_insert on reports for insert with check (reporter_id = auth.uid());
create policy own_read on reports for select using (reporter_id = auth.uid());
create policy members_rw on verification_requests for all using (company_id in (select my_company_ids())) with check (company_id in (select my_company_ids()));

-- Analytics: written by server (service role bypasses RLS); sellers read their own stats
create policy members_read on daily_seller_stats for select using (company_id in (select my_company_ids()));
create policy members_read on scores for select using (company_id in (select my_company_ids()));
create policy public_reliability on scores for select using (score_type = 'reliability');
create policy members_rw on enrichment_records for all using (company_id in (select my_company_ids())) with check (company_id in (select my_company_ids()));
-- events, search_logs, daily_demand_stats: no user policies (admin + service role only)

-- Consent & notifications
create policy own_read on consent_log for select using (user_id = auth.uid());
create policy own_insert on consent_log for insert with check (user_id = auth.uid());
create policy own_rw on notifications for all using (user_id = auth.uid()) with check (user_id = auth.uid());
-- admin_audit_log: admin only (covered by admin_all)

-- =====================================================================
-- PUBLIC VIEW: seller card without contact details (for non-gated users)
-- =====================================================================
create or replace view public_companies with (security_invoker = true) as
select id, slug, kind, trade_name_en, trade_name_ar, legal_name, business_type, year_founded, employees,
       country_code, city, logo_url, cover_url, description_en, description_ar, languages,
       verification_level, reliability_score, completeness_score
from companies where status = 'active' and kind in ('seller','both');

-- =====================================================================
-- STORAGE BUCKETS (create in dashboard or via SQL)
--   public:  logos, product-media
--   private: certificates, verification-docs, message-attachments, rfq-attachments
-- =====================================================================

-- =====================================================================
-- NIGHTLY JOBS (pg_cron) — implement as SQL functions in sprint 5
--   02:00  rollup_daily_seller_stats(current_date - 1)
--   02:15  rollup_daily_demand_stats(current_date - 1)
--   02:30  compute_scores()            -- completeness, reliability, buyer_intent
--   03:00  expire_rfqs_and_quotes()
--   1st of month: create next events partition
-- =====================================================================
