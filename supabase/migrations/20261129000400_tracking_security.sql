-- Tracking security + customer reschedule.
--
--  * Every booking gets a random public tracking token (10 chars, RFC 4648
--    base32 alphabet, 50 bits). The share URL /track/:code?t=:token opens the
--    redacted tracking view without phone digits.
--  * The booking-code + last-4-digits fallback is rate limited inside the
--    SECURITY DEFINER RPCs: at most 5 failed attempts per booking and 20 per
--    client (IP from the API gateway headers, else a device hint) in any
--    15-minute window. Further attempts get { locked, retryAfterSeconds }.
--    A wrong token counts as a failed attempt too; a valid token always works.
--  * Failed checks RETURN (null / lockout json) instead of raising, so the
--    attempt row is committed. Business-rule errors still raise.
--  * reschedule_booking(): customers move their slot until 2 hours before the
--    current slot and only before the technician is en route.

-- ------------------------------------------------------------------
-- Tokens
-- ------------------------------------------------------------------
create or replace function public.gen_track_token(len int default 10) returns text
language plpgsql volatile set search_path = public as $$
declare
  alphabet constant text := 'abcdefghijklmnopqrstuvwxyz234567';
  bytes bytea := uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid());
  res text := '';
  i int;
begin
  -- Skip the UUIDv4 version/variant bytes (6 and 8 of each uuid).
  for i in 0..31 loop
    continue when i % 16 in (6, 8);
    res := res || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1);
    exit when length(res) >= len;
  end loop;
  return res;
end $$;

alter table public.bookings add column if not exists track_token text;
alter table public.bookings add column if not exists reschedule_count integer not null default 0;
update public.bookings set track_token = public.gen_track_token() where track_token is null;
alter table public.bookings alter column track_token set not null;
create unique index if not exists bookings_track_token_uidx on public.bookings (track_token);

-- Token is always server-generated (a client-supplied one is ignored).
create or replace function public.tg_bookings_track_token() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  loop
    new.track_token := public.gen_track_token();
    exit when not exists (select 1 from public.bookings where track_token = new.track_token);
  end loop;
  new.reschedule_count := 0;
  return new;
end $$;
drop trigger if exists bookings_track_token on public.bookings;
create trigger bookings_track_token before insert on public.bookings
  for each row execute function public.tg_bookings_track_token();

-- Tokens and reschedule bookkeeping can't be changed through table updates.
create or replace function public.tg_bookings_lock_token() returns trigger
language plpgsql as $$
begin
  new.track_token := old.track_token;
  return new;
end $$;
drop trigger if exists bookings_lock_token on public.bookings;
create trigger bookings_lock_token before update on public.bookings
  for each row execute function public.tg_bookings_lock_token();

-- JSON shape gains trackToken + rescheduleCount. Only ever returned to callers
-- that already proved access (owner, ops, token or last-4).
create or replace function public.booking_to_json(b public.bookings, redact boolean default false)
returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object(
    'id', b.id,
    'trackToken', b.track_token,
    'createdAt', b.created_at,
    'updatedAt', b.updated_at,
    'status', b.status,
    'history', coalesce((
      select jsonb_agg(jsonb_build_object('status', e.status, 'at', e.created_at, 'by', e.actor, 'note', coalesce(e.note, ''))
                       order by e.created_at, e.id)
      from public.booking_events e where e.booking_id = b.id), '[]'::jsonb),
    'customer', jsonb_build_object(
      'name', b.customer_name,
      'phone', case when redact then '+91XXXXXX' || right(b.customer_phone, 4) else b.customer_phone end),
    'address', jsonb_build_object(
      'line', case when redact then null else b.address_line end,
      'landmark', case when redact then null else b.landmark end,
      'pincode', b.pincode, 'citySlug', b.city_slug, 'cityName', b.city_name,
      'zoneId', b.zone_id, 'zoneName', b.zone_name, 'needsCoverageCheck', b.needs_coverage_check),
    'service', jsonb_build_object('id', b.service_id, 'name', b.service_name, 'price', b.price_base,
                                  'priceUnit', b.price_unit, 'categoryId', b.service_category_id),
    'slot', jsonb_build_object('date', b.slot_date, 'window', b.slot_window),
    'rescheduleCount', b.reschedule_count,
    'notes', case when redact then '' else b.notes end,
    'price', jsonb_build_object('base', b.price_base, 'unit', b.price_unit, 'visitFee', b.visit_fee, 'estimate', b.price_estimate),
    'technician', case when b.technician_name is null then null else
      jsonb_build_object('name', b.technician_name, 'phone', coalesce(b.technician_phone, ''), 'assignedAt', b.technician_assigned_at) end,
    'payment', jsonb_build_object('method', b.payment_method, 'status', b.payment_status, 'amountPaid', b.amount_paid, 'paidAt', b.paid_at),
    'consent', case when b.consent_at is null then null else jsonb_build_object('at', b.consent_at, 'version', b.consent_version) end,
    'source', b.source,
    'lang', b.lang,
    'redacted', redact
  )
$$;

-- ------------------------------------------------------------------
-- Attempt log + limiter
-- ------------------------------------------------------------------
create table if not exists public.track_attempts (
  id           bigint generated always as identity primary key,
  booking_code text not null,
  client_hint  text not null,          -- md5 of IP / device hint, never the raw value
  method       text not null,          -- last4 | token
  created_at   timestamptz not null default now()
);
create index if not exists track_attempts_code_idx on public.track_attempts (booking_code, created_at desc);
create index if not exists track_attempts_hint_idx on public.track_attempts (client_hint, created_at desc);
alter table public.track_attempts enable row level security;   -- no policies: definer functions only
revoke all on public.track_attempts from public, anon, authenticated;

-- Limits (also mirrored in src/lib/adapters/local.js).
create or replace function public.track_limits() returns jsonb
language sql immutable as $$ select '{"perBooking":5,"perClient":20,"windowMinutes":15}'::jsonb $$;

-- Client key: the gateway's client IP when PostgREST exposes request headers,
-- else the device hint the app sends. Hashed before storage.
create or replace function public._client_key(p_hint text) returns text
language plpgsql stable set search_path = public as $$
declare h jsonb; ip text;
begin
  begin
    h := nullif(current_setting('request.headers', true), '')::jsonb;
  exception when others then h := null;
  end;
  ip := coalesce(h ->> 'cf-connecting-ip', h ->> 'x-real-ip', trim(split_part(coalesce(h ->> 'x-forwarded-for', ''), ',', 1)));
  return md5('fw-track:' || coalesce(nullif(ip, ''), nullif(left(trim(p_hint), 64), ''), 'anonymous'));
end $$;

-- Resolves access to one booking. Exactly one of:
--   granted = 'owner' | 'token' | 'last4'   (b is the row)
--   locked_for > 0                           (too many failures)
--   granted is null                          (not found / wrong proof; failure logged)
create or replace function public._booking_access(p_code text, p_last4 text, p_token text, p_hint text,
                                                  out b public.bookings, out granted text, out locked_for integer)
language plpgsql volatile security definer set search_path = public as $$
declare
  code text := upper(trim(coalesce(p_code, '')));
  tok text := lower(trim(coalesce(p_token, '')));
  l4 text := trim(coalesce(p_last4, ''));
  ck text := public._client_key(p_hint);
  lim jsonb := public.track_limits();
  since timestamptz := now() - make_interval(mins => (lim ->> 'windowMinutes')::int);
  fails_b int; fails_c int; oldest timestamptz; hit boolean;
begin
  locked_for := 0;
  select * into b from public.bookings where id = code;
  hit := found;
  if hit and (public.is_ops()
                or (auth.uid() is not null and b.customer_id = auth.uid())
                or (public.jwt_phone_digits() is not null and b.customer_phone_digits = public.jwt_phone_digits())) then
    granted := 'owner'; return;
  end if;
  if hit and tok <> '' and b.track_token = tok then
    granted := 'token'; return;
  end if;
  if tok = '' and l4 = '' then b := null; return; end if;          -- nothing to check, nothing to log

  select count(*), min(created_at) into fails_b, oldest from public.track_attempts where booking_code = code and created_at > since;
  select count(*) into fails_c from public.track_attempts where client_hint = ck and created_at > since;
  if fails_b >= (lim ->> 'perBooking')::int or fails_c >= (lim ->> 'perClient')::int then
    if fails_b < (lim ->> 'perBooking')::int then
      select min(created_at) into oldest from public.track_attempts where client_hint = ck and created_at > since;
    end if;
    locked_for := greatest(1, ceil(extract(epoch from (oldest + make_interval(mins => (lim ->> 'windowMinutes')::int) - now())))::int);
    b := null; return;
  end if;

  if hit and l4 ~ '^[0-9]{4}$' and right(b.customer_phone_digits, 4) = l4 then
    granted := 'last4'; return;
  end if;

  insert into public.track_attempts (booking_code, client_hint, method) values (code, ck, case when l4 <> '' then 'last4' else 'token' end);
  if random() < 0.02 then delete from public.track_attempts where created_at < now() - interval '1 day'; end if;
  b := null;
end $$;

create or replace function public._locked_json(secs integer) returns jsonb
language sql immutable as $$
  select jsonb_build_object('locked', true, 'retryAfterSeconds', secs,
    'message', 'Too many attempts. Please try again in ' || greatest(1, ceil(secs / 60.0))::int || ' min, or WhatsApp us.')
$$;

-- ------------------------------------------------------------------
-- Public RPCs (replace the two-argument versions)
-- ------------------------------------------------------------------
drop function if exists public.track_booking(text, text);
drop function if exists public.cancel_booking(text, text, text);
drop function if exists public._can_act_on_booking(public.bookings, text);

-- Returns the (redacted unless owner) booking, null, or the lockout json.
create or replace function public.track_booking(booking_code text, phone_last4 text default null,
                                                token text default null, client_hint text default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare a record;
begin
  select * into a from public._booking_access(booking_code, phone_last4, token, client_hint);
  if a.locked_for > 0 then return public._locked_json(a.locked_for); end if;
  if a.granted is null then return null; end if;
  return public.booking_to_json(a.b, a.granted <> 'owner');
end $$;

create or replace function public.cancel_booking(booking_code text, phone_last4 text default null, reason text default '',
                                                 token text default null, client_hint text default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare a record; b public.bookings; ops boolean := public.is_ops();
begin
  select * into a from public._booking_access(booking_code, phone_last4, token, client_hint);
  if a.locked_for > 0 then return public._locked_json(a.locked_for); end if;
  if a.granted is null then return null; end if;
  select * into b from public.bookings where id = (a.b).id for update;
  if b.status in ('completed', 'cancelled') then
    raise exception 'This booking can no longer be cancelled' using errcode = '22023';
  end if;
  if not ops and b.status not in ('requested', 'confirmed', 'technician_assigned') then
    raise exception 'Your technician is already on the way – please call us to cancel' using errcode = '22023';
  end if;
  perform set_config('fixwow.event_actor', case when ops then 'ops' else 'customer' end, true);
  perform set_config('fixwow.event_note', left(coalesce(reason, ''), 500), true);
  update public.bookings set status = 'cancelled' where id = b.id returning * into b;
  return public.booking_to_json(b, a.granted <> 'owner');
end $$;

-- Window label -> start hour (IST). Mirrors TIME_WINDOWS in src/lib/slots.js.
create or replace function public.slot_window_start(label text) returns integer
language sql immutable as $$
  select case regexp_replace(coalesce(label, ''), '\s+', ' ', 'g')
    when '8 – 10 AM' then 8 when '10 AM – 12 PM' then 10 when '12 – 2 PM' then 12
    when '2 – 4 PM' then 14 when '4 – 6 PM' then 16 when '6 – 8 PM' then 18 when '8 – 10 PM' then 20
  end
$$;

-- Customer reschedule: before the technician is en route, at least 2 hours
-- before the current slot starts, to a window >= 90 min away within 30 days,
-- at most 3 times. The booking goes back to 'requested' (technician cleared)
-- so a coordinator re-confirms the new slot.
create or replace function public.reschedule_booking(booking_code text, new_date date, new_window text,
                                                     phone_last4 text default null, token text default null, client_hint text default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  a record; b public.bookings; ops boolean := public.is_ops();
  cur_start int; new_start int;
  now_ist timestamp := now() at time zone 'Asia/Kolkata';
begin
  select * into a from public._booking_access(booking_code, phone_last4, token, client_hint);
  if a.locked_for > 0 then return public._locked_json(a.locked_for); end if;
  if a.granted is null then return null; end if;
  select * into b from public.bookings where id = (a.b).id for update;

  if b.status not in ('requested', 'confirmed', 'technician_assigned') then
    raise exception 'This booking can no longer be rescheduled online – please call or WhatsApp us' using errcode = '22023';
  end if;
  new_start := public.slot_window_start(new_window);
  if new_date is null or new_start is null then raise exception 'Pick a valid date and time slot' using errcode = '22023'; end if;
  if not ops then
    if b.reschedule_count >= 3 then
      raise exception 'This booking has been rescheduled 3 times – please call or WhatsApp us' using errcode = '22023';
    end if;
    cur_start := coalesce(public.slot_window_start(b.slot_window), 7);
    if b.slot_date + make_interval(hours => cur_start) - interval '2 hours' < now_ist then
      raise exception 'Online rescheduling closes 2 hours before your slot – please call or WhatsApp us' using errcode = '22023';
    end if;
    if new_date > public.ist_today() + 30 or new_date + make_interval(hours => new_start) < now_ist + interval '90 minutes' then
      raise exception 'Pick a slot at least 90 minutes from now and within 30 days' using errcode = '22023';
    end if;
  end if;
  if new_date = b.slot_date and public.slot_window_start(b.slot_window) = new_start then
    return public.booking_to_json(b, a.granted <> 'owner');
  end if;

  perform set_config('fixwow.event_actor', case when ops then 'ops' else 'customer' end, true);
  perform set_config('fixwow.event_note', 'Rescheduled to ' || to_char(new_date, 'YYYY-MM-DD') || ', ' || new_window, true);
  update public.bookings set
    slot_date = new_date, slot_window = new_window, reschedule_count = reschedule_count + 1,
    status = 'requested', technician_id = null, technician_name = null, technician_phone = null, technician_assigned_at = null
  where id = b.id returning * into b;
  if b.status = (a.b).status then
    -- status unchanged ('requested'): the status trigger wrote nothing, so log the move.
    insert into public.booking_events (booking_id, status, note, actor, actor_id)
    values (b.id, b.status, current_setting('fixwow.event_note', true), case when ops then 'ops' else 'customer' end, auth.uid());
  end if;
  return public.booking_to_json(b, a.granted <> 'owner');
end $$;

-- ------------------------------------------------------------------
-- Grants
-- ------------------------------------------------------------------
revoke all on function public._booking_access(text, text, text, text) from public, anon, authenticated;
revoke all on function public._client_key(text) from public, anon, authenticated;
revoke all on function public.gen_track_token(int) from public, anon, authenticated;
grant execute on function public.track_booking(text, text, text, text) to anon, authenticated;
grant execute on function public.cancel_booking(text, text, text, text, text) to anon, authenticated;
grant execute on function public.reschedule_booking(text, date, text, text, text, text) to anon, authenticated;
