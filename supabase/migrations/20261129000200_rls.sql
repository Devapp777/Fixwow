-- Row Level Security for every table. Summary:
--   * geography / rate card / sellers / active listings: public read, ops write
--   * bookings, leads, waitlist: public insert (sanitised by triggers); reads are
--     owner-or-ops. Anonymous tracking goes through track_booking() (RPC file).
--   * customers (phone OTP) see their own bookings/orders: by auth uid, or by the
--     verified phone in their JWT matching the phone on the booking
--   * ops (profiles.role = 'ops' or app_metadata.role = 'ops') read/update all
--   * sellers manage their own seller row + listings

alter table public.id_counters        enable row level security;
alter table public.cities             enable row level security;
alter table public.zones              enable row level security;
alter table public.service_categories enable row level security;
alter table public.services           enable row level security;
alter table public.profiles           enable row level security;
alter table public.technicians        enable row level security;
alter table public.bookings           enable row level security;
alter table public.booking_events     enable row level security;
alter table public.sellers            enable row level security;
alter table public.listings           enable row level security;
alter table public.orders             enable row level security;
alter table public.order_items        enable row level security;
alter table public.waitlist           enable row level security;
alter table public.leads              enable row level security;

-- id_counters: no policies => only SECURITY DEFINER functions touch it.

-- Reference data -----------------------------------------------------
create policy cities_read   on public.cities             for select using (true);
create policy cities_ops    on public.cities             for all to authenticated using (public.is_ops()) with check (public.is_ops());
create policy zones_read    on public.zones              for select using (true);
create policy zones_ops     on public.zones              for all to authenticated using (public.is_ops()) with check (public.is_ops());
create policy cats_read     on public.service_categories for select using (true);
create policy cats_ops      on public.service_categories for all to authenticated using (public.is_ops()) with check (public.is_ops());
create policy services_read on public.services           for select using (true);
create policy services_ops  on public.services           for all to authenticated using (public.is_ops()) with check (public.is_ops());

-- Profiles -------------------------------------------------------------
create policy profiles_self_read  on public.profiles for select to authenticated using (id = auth.uid() or public.is_ops());
create policy profiles_self_write on public.profiles for update to authenticated using (id = auth.uid() or public.is_ops()) with check (id = auth.uid() or public.is_ops());
-- Users may only change their display name; role is set by ops/service role.
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (full_name) on public.profiles to authenticated;

-- Technicians: ops only (technician app can come later) -------------------
create policy technicians_ops on public.technicians for all to authenticated using (public.is_ops()) with check (public.is_ops());

-- Bookings ---------------------------------------------------------------
create policy bookings_insert_public on public.bookings for insert to anon, authenticated
  with check (status = 'requested' and payment_status = 'unpaid' and (customer_id is null or customer_id = auth.uid()));
create policy bookings_read_own on public.bookings for select to authenticated
  using (customer_id = auth.uid() or customer_phone_digits = public.jwt_phone_digits() or public.is_ops());
create policy bookings_ops_update on public.bookings for update to authenticated
  using (public.is_ops()) with check (public.is_ops());
create policy bookings_ops_delete on public.bookings for delete to authenticated using (public.is_ops());
revoke update, delete on public.bookings from anon;

create policy booking_events_read on public.booking_events for select to authenticated
  using (exists (select 1 from public.bookings b where b.id = booking_id));   -- inherits bookings RLS
create policy booking_events_ops on public.booking_events for insert to authenticated with check (public.is_ops());
revoke insert, update, delete on public.booking_events from anon;

-- Marketplace ------------------------------------------------------------
create policy sellers_read on public.sellers for select using (true);
create policy sellers_insert_self on public.sellers for insert to authenticated
  with check ((user_id = auth.uid() and not is_demo and total_sales = 0 and rating is null) or public.is_ops());
create policy sellers_update_self on public.sellers for update to authenticated
  using (user_id = auth.uid() or public.is_ops()) with check (user_id = auth.uid() or public.is_ops());
create policy sellers_ops_delete on public.sellers for delete to authenticated using (public.is_ops());
revoke insert, update, delete on public.sellers from anon;
-- Sellers edit their profile fields only; sales, rating and ownership are ops-managed.
revoke update on public.sellers from authenticated;
grant update (name, photo, location, business_name, business_desc) on public.sellers to authenticated;

create policy listings_read on public.listings for select
  using (status = 'active' or public.is_ops()
         or exists (select 1 from public.sellers s where s.id = seller_id and s.user_id = auth.uid()));
create policy listings_seller_insert on public.listings for insert to authenticated
  with check (not is_demo and exists (select 1 from public.sellers s where s.id = seller_id and s.user_id = auth.uid()) or public.is_ops());
create policy listings_seller_update on public.listings for update to authenticated
  using (exists (select 1 from public.sellers s where s.id = seller_id and s.user_id = auth.uid()) or public.is_ops())
  with check (exists (select 1 from public.sellers s where s.id = seller_id and s.user_id = auth.uid()) or public.is_ops());
create policy listings_seller_delete on public.listings for delete to authenticated
  using (exists (select 1 from public.sellers s where s.id = seller_id and s.user_id = auth.uid()) or public.is_ops());
revoke insert, update, delete on public.listings from anon;

-- Orders: created via create_order() RPC; owner reads, ops manages.
create policy orders_read_own on public.orders for select to authenticated
  using (customer_id = auth.uid() or customer_phone_digits = public.jwt_phone_digits() or public.is_ops());
create policy orders_ops_write on public.orders for update to authenticated using (public.is_ops()) with check (public.is_ops());
revoke insert, update, delete on public.orders from anon;
revoke insert, delete on public.orders from authenticated;

create policy order_items_read on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id));
revoke insert, update, delete on public.order_items from anon, authenticated;

-- Waitlist + leads: anyone can add, only ops can read/manage.
create policy waitlist_insert_public on public.waitlist for insert to anon, authenticated with check (true);
create policy waitlist_ops on public.waitlist for all to authenticated using (public.is_ops()) with check (public.is_ops());
revoke update, delete on public.waitlist from anon;

create policy leads_insert_public on public.leads for insert to anon, authenticated with check (status = 'new');
create policy leads_ops on public.leads for all to authenticated using (public.is_ops()) with check (public.is_ops());
revoke update, delete on public.leads from anon;

-- Helper functions are not part of the public API.
revoke all on function public.next_code(text) from public, anon, authenticated;
revoke all on function public.next_booking_number() from public, anon, authenticated;
