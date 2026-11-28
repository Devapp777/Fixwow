-- FixWow core schema: geography, rate card, profiles, bookings (+ status history),
-- technicians, marketplace (sellers, listings, orders), waitlist and leads.
-- Target: Supabase Postgres 15+. Run in order with the other files in this folder.

set check_function_bodies = off;

-- ------------------------------------------------------------------
-- Enums
-- ------------------------------------------------------------------
create type public.booking_status as enum
  ('requested', 'confirmed', 'technician_assigned', 'en_route', 'in_progress', 'completed', 'cancelled');
create type public.order_status as enum
  ('placed', 'confirmed', 'out_for_delivery', 'delivered', 'cancelled');
create type public.payment_status as enum ('unpaid', 'pending', 'paid', 'failed', 'refunded');
create type public.payment_method as enum ('pay_after_service', 'pay_on_delivery', 'online');
create type public.lead_type as enum
  ('test_drive', 'sell', 'valuation', 'partner', 'finance', 'callback', 'data_deletion');
create type public.lead_status as enum ('new', 'contacted', 'converted', 'closed');
create type public.listing_status as enum ('active', 'sold', 'removed');
create type public.user_role as enum ('customer', 'seller', 'technician', 'ops');

-- ------------------------------------------------------------------
-- Generic helpers
-- ------------------------------------------------------------------
create or replace function public.ist_today() returns date
language sql stable as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

-- created_at is fixed on insert, updated_at bumped on every write.
create or replace function public.tg_timestamps() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
  else
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end $$;

-- Per-prefix, per-IST-day counters for human-readable IDs (FW-YYMMDD-NNN).
create table public.id_counters (
  prefix text not null,
  day    date not null,
  seq    integer not null default 0,
  primary key (prefix, day)
);

-- Atomic: INSERT .. ON CONFLICT DO UPDATE takes a row lock, so concurrent
-- callers on the same day always get distinct, gap-free sequence numbers.
create or replace function public.next_code(p_prefix text) returns text
language plpgsql security definer set search_path = public as $$
declare
  d date := (now() at time zone 'Asia/Kolkata')::date;
  n integer;
begin
  insert into public.id_counters as c (prefix, day, seq) values (p_prefix, d, 1)
  on conflict (prefix, day) do update set seq = c.seq + 1
  returning c.seq into n;
  return p_prefix || '-' || to_char(d, 'YYMMDD') || '-' || lpad(n::text, greatest(3, length(n::text)), '0');
end $$;

-- The booking number the spec refers to: FW-YYMMDD-NNN in IST.
create or replace function public.next_booking_number() returns text
language sql security definer set search_path = public as $$ select public.next_code('FW') $$;

-- Assigns NEW.id from a prefix passed as the trigger argument.
create or replace function public.tg_assign_code() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.id := public.next_code(tg_argv[0]);
  return new;
end $$;

create or replace function public.phone_digits(p text) returns text
language sql immutable as $$ select right(regexp_replace(coalesce(p, ''), '\D', '', 'g'), 10) $$;

-- ------------------------------------------------------------------
-- Geography + rate card (seeded from src/data via scripts/gen-seed.mjs)
-- ------------------------------------------------------------------
create table public.cities (
  slug             text primary key,
  name             text not null,
  name_kn          text,
  state            text not null,
  state_id         text not null,
  status           text not null default 'launching soon' check (status in ('live', 'launching soon')),
  pincode_prefixes text[] not null default '{}',
  hub              text,
  sort             integer not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table public.zones (
  id         text primary key,
  city_slug  text not null references public.cities (slug) on delete cascade,
  name       text not null,
  pincodes   text[] not null default '{}',
  eta_min    integer,
  active     boolean not null default true,
  sort       integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index zones_city_idx on public.zones (city_slug);
create index zones_pincodes_idx on public.zones using gin (pincodes);

create table public.service_categories (
  id         text primary key,
  name       text not null,
  short_name text,
  sort       integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.services (
  id               text primary key,
  category_id      text not null references public.service_categories (id),
  subcategory_id   text,
  subcategory_name text,
  name             text not null,
  price            integer not null check (price >= 0),          -- INR, labour only
  original_price   integer check (original_price >= 0),
  price_unit       text,                                          -- non-null => quoted after inspection
  duration         text,
  popular          boolean not null default false,
  active           boolean not null default true,
  sort             integer not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index services_category_idx on public.services (category_id);

-- Read-friendly rate card.
create view public.rate_card with (security_invoker = true) as
  select s.id, s.name, s.price, s.original_price, s.price_unit, s.duration,
         s.category_id, c.name as category_name, s.subcategory_id, s.subcategory_name
  from public.services s join public.service_categories c on c.id = s.category_id
  where s.active;

-- ------------------------------------------------------------------
-- Profiles (1:1 with auth.users). role drives ops access.
-- ------------------------------------------------------------------
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  phone      text,
  full_name  text,
  role       public.user_role not null default 'customer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_phone_idx on public.profiles (public.phone_digits(phone));

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, phone) values (new.id, new.phone)
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Auth helpers used by RLS.
create or replace function public.jwt_phone_digits() returns text
language sql stable as $$
  select nullif(public.phone_digits(auth.jwt() ->> 'phone'), '')
$$;

create or replace function public.is_ops() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'ops'
      or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'ops')
$$;

-- ------------------------------------------------------------------
-- Technicians
-- ------------------------------------------------------------------
create table public.technicians (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid unique references auth.users (id) on delete set null,
  name       text not null,
  phone      text,
  city_slug  text references public.cities (slug),
  zone_ids   text[] not null default '{}',
  skills     text[] not null default '{}',
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index technicians_phone_uidx on public.technicians (public.phone_digits(phone)) where phone is not null and phone <> '';

-- ------------------------------------------------------------------
-- Bookings + status history
-- ------------------------------------------------------------------
create table public.bookings (
  id                     text primary key,               -- FW-YYMMDD-NNN, set by trigger
  customer_id            uuid references auth.users (id) on delete set null,
  customer_name          text not null check (length(trim(customer_name)) between 1 and 120),
  customer_phone         text not null check (customer_phone ~ '^\+91[6-9][0-9]{9}$'),
  customer_phone_digits  text generated always as (right(customer_phone, 10)) stored,
  address_line           text not null check (length(address_line) <= 500),
  landmark               text,
  pincode                text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  city_slug              text not null references public.cities (slug),
  city_name              text,
  zone_id                text references public.zones (id),
  zone_name              text,
  needs_coverage_check   boolean not null default false,
  service_id             text not null references public.services (id),
  service_name           text,
  service_category_id    text,
  slot_date              date not null,
  slot_window            text not null,
  notes                  text not null default '' check (length(notes) <= 2000),
  price_base             integer,
  price_unit             text,
  price_estimate         integer,
  visit_fee              integer not null default 0,
  status                 public.booking_status not null default 'requested',
  technician_id          uuid references public.technicians (id) on delete set null,
  technician_name        text,
  technician_phone       text,
  technician_assigned_at timestamptz,
  payment_method         public.payment_method not null default 'pay_after_service',
  payment_status         public.payment_status not null default 'unpaid',
  amount_paid            integer,
  razorpay_order_id      text unique,
  razorpay_payment_id    text,
  paid_at                timestamptz,
  consent_text           text,
  consent_version        text,
  consent_at             timestamptz,
  source                 text not null default 'web',
  lang                   text not null default 'en',
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);
create index bookings_status_idx on public.bookings (status);
create index bookings_slot_idx on public.bookings (slot_date);
create index bookings_city_zone_idx on public.bookings (city_slug, zone_id);
create index bookings_customer_idx on public.bookings (customer_id);
create index bookings_phone_idx on public.bookings (customer_phone_digits);
create index bookings_created_idx on public.bookings (created_at desc);

create table public.booking_events (
  id         bigint generated always as identity primary key,
  booking_id text not null references public.bookings (id) on delete cascade,
  status     public.booking_status not null,
  note       text,
  actor      text not null default 'system',   -- customer | ops | system | payment
  actor_id   uuid,
  created_at timestamptz not null default now()
);
create index booking_events_booking_idx on public.booking_events (booking_id, created_at);

-- Server-side sanitising for every new booking: price comes from the rate
-- card, status/payment/technician fields can't be forged, city must be live.
create or replace function public.tg_bookings_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  s public.services%rowtype;
  c public.cities%rowtype;
  z public.zones%rowtype;
  ops boolean := public.is_ops();
begin
  new.id := public.next_code('FW');
  new.status := 'requested';
  new.technician_id := null; new.technician_name := null; new.technician_phone := null; new.technician_assigned_at := null;
  new.payment_status := 'unpaid'; new.amount_paid := null; new.razorpay_order_id := null; new.razorpay_payment_id := null; new.paid_at := null;
  if new.payment_method is null or new.payment_method = 'pay_on_delivery' then new.payment_method := 'pay_after_service'; end if;
  if not ops then new.customer_id := auth.uid(); end if;

  select * into s from public.services where id = new.service_id and active;
  if not found then raise exception 'Unknown service %', new.service_id using errcode = '22023'; end if;
  new.service_name := s.name;
  new.service_category_id := s.category_id;
  new.price_base := s.price;
  new.price_unit := s.price_unit;
  new.price_estimate := case when s.price_unit is null then s.price end;
  new.visit_fee := 0;

  select * into c from public.cities where slug = new.city_slug;
  if not found or c.status <> 'live' then
    raise exception 'We are not taking bookings in this city yet' using errcode = '22023';
  end if;
  new.city_name := c.name;

  new.zone_name := null;
  if new.zone_id is not null then
    select * into z from public.zones where id = new.zone_id and city_slug = new.city_slug and active;
    if found then new.zone_name := z.name; else new.zone_id := null; end if;
  end if;
  if new.zone_id is null then
    select * into z from public.zones where city_slug = new.city_slug and active and new.pincode = any (pincodes) limit 1;
    if found then new.zone_id := z.id; new.zone_name := z.name; end if;
  end if;
  new.needs_coverage_check := new.zone_id is null;

  if not ops then
    if new.slot_date < public.ist_today() or new.slot_date > public.ist_today() + 30 then
      raise exception 'Pick a slot within the next 30 days' using errcode = '22023';
    end if;
    if coalesce(trim(new.consent_text), '') = '' then
      raise exception 'Consent is required to book' using errcode = '22023';
    end if;
  end if;
  if new.consent_text is not null then new.consent_at := now(); end if;
  return new;
end $$;

-- Status changes (and the first insert) write a booking_events row. RPCs can
-- pass a note/actor via set_config('fixwow.event_note' / 'fixwow.event_actor').
create or replace function public.tg_bookings_after_write() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_actor text := nullif(current_setting('fixwow.event_actor', true), '');
  v_note  text := nullif(current_setting('fixwow.event_note', true), '');
begin
  if tg_op = 'INSERT' then
    insert into public.booking_events (booking_id, status, note, actor, actor_id)
    values (new.id, new.status, null, coalesce(v_actor, case when public.is_ops() then 'ops' else 'customer' end), auth.uid());
  elsif new.status is distinct from old.status then
    insert into public.booking_events (booking_id, status, note, actor, actor_id)
    values (new.id, new.status, v_note, coalesce(v_actor, case when public.is_ops() then 'ops' else 'system' end), auth.uid());
  end if;

  -- Public, PII-free nudge for the tracking page (Supabase Realtime broadcast).
  -- The client refetches through track_booking(); nothing sensitive is sent.
  if tg_op = 'INSERT' or new.status is distinct from old.status
     or new.technician_name is distinct from old.technician_name
     or new.payment_status is distinct from old.payment_status then
    begin
      perform realtime.send(
        jsonb_build_object('id', new.id, 'status', new.status, 'updated_at', new.updated_at),
        'booking_changed', 'track:' || new.id, false);
    exception when others then
      null; -- realtime schema missing (plain Postgres) or broadcast disabled
    end;
  end if;
  return null;
end $$;

create trigger bookings_before_insert before insert on public.bookings
  for each row execute function public.tg_bookings_before_insert();
create trigger bookings_after_write after insert or update on public.bookings
  for each row execute function public.tg_bookings_after_write();

-- ------------------------------------------------------------------
-- Marketplace: sellers, listings, orders
-- ------------------------------------------------------------------
create table public.sellers (
  id            text primary key default ('seller-' || substr(md5(gen_random_uuid()::text), 1, 10)),
  user_id       uuid unique references auth.users (id) on delete set null,
  name          text not null default '',
  photo         text not null default '',
  phone         text,
  phone_digits  text generated always as (right(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), 10)) stored,
  location      text not null default '',
  business_name text not null default '',
  business_desc text not null default '',
  member_since  text,
  total_sales   integer not null default 0,
  rating        numeric(2, 1),
  is_demo       boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index sellers_phone_idx on public.sellers (phone_digits);

create table public.listings (
  id             text primary key default ('prod-' || substr(md5(gen_random_uuid()::text), 1, 10)),
  seller_id      text not null references public.sellers (id) on delete cascade,
  vertical       text not null,
  category_id    text,
  category_name  text,
  title          text not null check (length(title) between 1 and 200),
  brand          text,
  price          integer not null check (price >= 0),
  original_price integer,
  image          text,
  status         public.listing_status not null default 'active',
  is_demo        boolean not null default false,
  details        jsonb not null default '{}',  -- vertical-specific fields (km, fuelType, specs, ...)
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index listings_vertical_idx on public.listings (vertical, status);
create index listings_seller_idx on public.listings (seller_id);

create table public.orders (
  id                    text primary key,            -- FWO-YYMMDD-NNN, set by trigger
  customer_id           uuid references auth.users (id) on delete set null,
  customer_name         text,
  customer_phone        text not null check (customer_phone ~ '^\+91[6-9][0-9]{9}$'),
  customer_phone_digits text generated always as (right(customer_phone, 10)) stored,
  address               jsonb not null default '{}',
  totals                jsonb not null default '{}',
  total_amount          integer,
  prices_verified       boolean not null default false,  -- every item priced from listings server-side
  status                public.order_status not null default 'placed',
  history               jsonb not null default '[]',
  payment_method        public.payment_method not null default 'pay_on_delivery',
  payment_status        public.payment_status not null default 'unpaid',
  amount_paid           integer,
  razorpay_order_id     text unique,
  razorpay_payment_id   text,
  paid_at               timestamptz,
  consent_text          text,
  consent_at            timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index orders_status_idx on public.orders (status);
create index orders_customer_idx on public.orders (customer_id);
create index orders_phone_idx on public.orders (customer_phone_digits);
create index orders_created_idx on public.orders (created_at desc);

create table public.order_items (
  id         bigint generated always as identity primary key,
  order_id   text not null references public.orders (id) on delete cascade,
  listing_id text references public.listings (id) on delete set null,
  item_ref   text,                      -- client-side product id (spares etc.)
  name       text not null,
  unit_price integer not null check (unit_price >= 0),
  quantity   integer not null default 1 check (quantity between 1 and 50),
  type       text,
  category   text,
  created_at timestamptz not null default now()
);
create index order_items_order_idx on public.order_items (order_id);

create or replace function public.tg_orders_status_history() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.history := jsonb_build_array(jsonb_build_object('status', new.status, 'at', now(), 'by', 'customer'));
  elsif new.status is distinct from old.status then
    new.history := coalesce(old.history, '[]'::jsonb)
      || jsonb_build_array(jsonb_build_object('status', new.status, 'at', now(), 'by', case when public.is_ops() then 'ops' else 'system' end));
  end if;
  return new;
end $$;

-- ------------------------------------------------------------------
-- Waitlist + leads
-- ------------------------------------------------------------------
create table public.waitlist (
  id         text primary key,                 -- WL-YYMMDD-NNN
  phone      text not null check (phone ~ '^\+91[6-9][0-9]{9}$'),
  pincode    text check (pincode ~ '^[1-9][0-9]{5}$'),
  city_slug  text not null default 'other',
  city_name  text not null default 'Other',
  state      text not null default 'Other',
  service_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (phone, pincode)
);
create index waitlist_city_idx on public.waitlist (city_slug);

create table public.leads (
  id         text primary key,                 -- LD-YYMMDD-NNN
  type       public.lead_type not null,
  status     public.lead_status not null default 'new',
  name       text,
  phone      text,
  data       jsonb not null default '{}',
  consent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index leads_type_idx on public.leads (type, status);
create index leads_created_idx on public.leads (created_at desc);

-- ------------------------------------------------------------------
-- Triggers: ids, timestamps, order history
-- ------------------------------------------------------------------
create trigger orders_code before insert on public.orders for each row execute function public.tg_assign_code('FWO');
create trigger waitlist_code before insert on public.waitlist for each row execute function public.tg_assign_code('WL');
create trigger leads_code before insert on public.leads for each row execute function public.tg_assign_code('LD');
create trigger orders_history before insert or update on public.orders for each row execute function public.tg_orders_status_history();

do $$
declare t text;
begin
  foreach t in array array['cities', 'zones', 'service_categories', 'services', 'profiles', 'technicians',
                           'bookings', 'sellers', 'listings', 'orders', 'waitlist', 'leads']
  loop
    execute format('create trigger %I before insert or update on public.%I for each row execute function public.tg_timestamps()',
                   t || '_timestamps', t);
  end loop;
end $$;
