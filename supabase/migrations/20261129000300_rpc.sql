-- RPCs used by the web app (src/lib/adapters/supabase.js). JSON shapes mirror
-- the objects the localStorage demo adapter returns, so the UI is identical.

-- ------------------------------------------------------------------
-- JSON shapes
-- ------------------------------------------------------------------
create or replace function public.booking_to_json(b public.bookings, redact boolean default false)
returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object(
    'id', b.id,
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

create or replace function public.order_to_json(o public.orders)
returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object(
    'id', o.id, 'createdAt', o.created_at, 'status', o.status, 'history', o.history,
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', coalesce(i.listing_id, i.item_ref), 'name', i.name, 'price', i.unit_price,
                                                          'quantity', i.quantity, 'type', i.type, 'category', i.category) order by i.id)
                       from public.order_items i where i.order_id = o.id), '[]'::jsonb),
    'customer', jsonb_build_object('name', o.customer_name, 'phone', o.customer_phone),
    'address', o.address, 'totals', o.totals, 'payment', o.payment_method,
    'paymentStatus', o.payment_status, 'pricesVerified', o.prices_verified)
$$;

-- ------------------------------------------------------------------
-- Bookings
-- ------------------------------------------------------------------
-- p: { customer:{name,phone}, address:{line,landmark,pincode,citySlug,zoneId}, service:{id},
--      slot:{date,window}, notes, source, lang, consent:{text,version}, paymentMethod }
create or replace function public.create_booking(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare b public.bookings;
begin
  insert into public.bookings (customer_name, customer_phone, address_line, landmark, pincode, city_slug, zone_id,
                               service_id, slot_date, slot_window, notes, source, lang, consent_text, consent_version, payment_method)
  values (trim(p #>> '{customer,name}'), p #>> '{customer,phone}', trim(p #>> '{address,line}'), nullif(trim(coalesce(p #>> '{address,landmark}', '')), ''),
          p #>> '{address,pincode}', p #>> '{address,citySlug}', nullif(p #>> '{address,zoneId}', ''),
          p #>> '{service,id}', (p #>> '{slot,date}')::date, p #>> '{slot,window}', coalesce(p ->> 'notes', ''),
          coalesce(nullif(p ->> 'source', ''), 'web'), coalesce(nullif(p ->> 'lang', ''), 'en'),
          p #>> '{consent,text}', p #>> '{consent,version}',
          case when p ->> 'paymentMethod' = 'online' then 'online'::public.payment_method else 'pay_after_service'::public.payment_method end)
  returning * into b;
  return public.booking_to_json(b, false);
end $$;

-- RLS-respecting reads (SECURITY INVOKER): ops see everything, customers their own.
create or replace function public.list_bookings() returns jsonb
language sql stable security invoker set search_path = public as $$
  select coalesce(jsonb_agg(public.booking_to_json(b) order by b.created_at desc), '[]'::jsonb) from public.bookings b
$$;

create or replace function public.get_booking(booking_code text) returns jsonb
language sql stable security invoker set search_path = public as $$
  select public.booking_to_json(b) from public.bookings b where b.id = upper(trim(booking_code))
$$;

-- Anonymous tracking: booking code + last 4 digits of the phone used to book.
-- Address line, landmark and notes are withheld; phone is masked.
create or replace function public.track_booking(booking_code text, phone_last4 text) returns jsonb
language sql stable security definer set search_path = public as $$
  select public.booking_to_json(b, true) from public.bookings b
  where b.id = upper(trim(booking_code))
    and phone_last4 ~ '^[0-9]{4}$'
    and right(b.customer_phone_digits, 4) = phone_last4
$$;

create or replace function public._can_act_on_booking(b public.bookings, phone_last4 text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_ops()
      or (auth.uid() is not null and b.customer_id = auth.uid())
      or (public.jwt_phone_digits() is not null and b.customer_phone_digits = public.jwt_phone_digits())
      or (phone_last4 ~ '^[0-9]{4}$' and right(b.customer_phone_digits, 4) = phone_last4)
$$;

create or replace function public.cancel_booking(booking_code text, phone_last4 text default null, reason text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare b public.bookings; ops boolean := public.is_ops();
begin
  select * into b from public.bookings where id = upper(trim(booking_code)) for update;
  if not found or not public._can_act_on_booking(b, phone_last4) then
    raise exception 'Booking not found' using errcode = 'P0002';
  end if;
  if b.status in ('completed', 'cancelled') then
    raise exception 'This booking can no longer be cancelled' using errcode = '22023';
  end if;
  if not ops and b.status not in ('requested', 'confirmed', 'technician_assigned') then
    raise exception 'Your technician is already on the way – please call us to cancel' using errcode = '22023';
  end if;
  perform set_config('fixwow.event_actor', case when ops then 'ops' else 'customer' end, true);
  perform set_config('fixwow.event_note', left(coalesce(reason, ''), 500), true);
  update public.bookings set status = 'cancelled' where id = b.id returning * into b;
  return public.booking_to_json(b, not (ops
    or (auth.uid() is not null and b.customer_id = auth.uid())
    or coalesce(b.customer_phone_digits = public.jwt_phone_digits(), false)));
end $$;

create or replace function public.ops_update_booking_status(booking_code text, new_status public.booking_status, note text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare b public.bookings;
begin
  if not public.is_ops() then raise exception 'Not allowed' using errcode = '42501'; end if;
  perform set_config('fixwow.event_actor', 'ops', true);
  perform set_config('fixwow.event_note', left(coalesce(note, ''), 500), true);
  update public.bookings set status = new_status where id = upper(trim(booking_code)) returning * into b;
  if not found then raise exception 'Booking not found' using errcode = 'P0002'; end if;
  return public.booking_to_json(b);
end $$;

create or replace function public.ops_assign_technician(booking_code text, tech_name text, tech_phone text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  b public.bookings;
  t_id uuid;
  flow text[] := array['requested', 'confirmed', 'technician_assigned', 'en_route', 'in_progress', 'completed'];
begin
  if not public.is_ops() then raise exception 'Not allowed' using errcode = '42501'; end if;
  if coalesce(trim(tech_name), '') = '' then raise exception 'Technician name is required' using errcode = '22023'; end if;
  select * into b from public.bookings where id = upper(trim(booking_code)) for update;
  if not found then raise exception 'Booking not found' using errcode = 'P0002'; end if;

  if coalesce(public.phone_digits(tech_phone), '') <> '' then
    select id into t_id from public.technicians where public.phone_digits(phone) = public.phone_digits(tech_phone);
    if t_id is null then
      insert into public.technicians (name, phone, city_slug) values (trim(tech_name), tech_phone, b.city_slug) returning id into t_id;
    end if;
  end if;

  perform set_config('fixwow.event_actor', 'ops', true);
  perform set_config('fixwow.event_note', trim(tech_name), true);
  update public.bookings set
    technician_id = t_id, technician_name = trim(tech_name), technician_phone = coalesce(tech_phone, ''),
    technician_assigned_at = now(),
    status = case when array_position(flow, status::text) < array_position(flow, 'technician_assigned')
                  then 'technician_assigned'::public.booking_status else status end
  where id = b.id returning * into b;
  return public.booking_to_json(b);
end $$;

-- ------------------------------------------------------------------
-- Orders (marketplace). Items that match a listing are re-priced from the
-- listings table; prices_verified is true only if every item matched.
-- p: { items:[{id,name,price,quantity,type,category}], customer:{name,phone}, address:{}, payment, consent:{text} }
-- ------------------------------------------------------------------
create or replace function public.create_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  o public.orders;
  it jsonb;
  l public.listings;
  verified boolean := true;
  total integer := 0;
  qty integer;
  price integer;
begin
  if jsonb_array_length(coalesce(p -> 'items', '[]'::jsonb)) = 0 then raise exception 'Your cart is empty' using errcode = '22023'; end if;
  insert into public.orders (customer_id, customer_name, customer_phone, address, totals, payment_method, consent_text, consent_at)
  values (auth.uid(), p #>> '{customer,name}', p #>> '{customer,phone}', coalesce(p -> 'address', '{}'), coalesce(p -> 'totals', '{}'),
          case when p ->> 'payment' = 'online' then 'online'::public.payment_method else 'pay_on_delivery'::public.payment_method end,
          p #>> '{consent,text}', case when p #>> '{consent,text}' is not null then now() end)
  returning * into o;

  for it in select * from jsonb_array_elements(p -> 'items') loop
    qty := greatest(1, least(50, coalesce((it ->> 'quantity')::int, 1)));
    select * into l from public.listings where id = it ->> 'id' and status = 'active';
    if found then
      price := l.price;
    else
      verified := false;
      price := greatest(0, coalesce((it ->> 'price')::numeric, 0))::int;
    end if;
    total := total + price * qty;
    insert into public.order_items (order_id, listing_id, item_ref, name, unit_price, quantity, type, category)
    values (o.id, l.id, it ->> 'id', coalesce(l.title, it ->> 'name', 'Item'), price, qty, it ->> 'type', it ->> 'category');
  end loop;

  update public.orders set total_amount = total, prices_verified = verified where id = o.id returning * into o;
  return public.order_to_json(o);
end $$;

create or replace function public.list_orders() returns jsonb
language sql stable security invoker set search_path = public as $$
  select coalesce(jsonb_agg(public.order_to_json(o) order by o.created_at desc), '[]'::jsonb) from public.orders o
$$;

-- ------------------------------------------------------------------
-- Waitlist / leads (public)
-- ------------------------------------------------------------------
create or replace function public.join_waitlist(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare w public.waitlist;
begin
  select * into w from public.waitlist where phone = p ->> 'phone' and pincode is not distinct from nullif(p ->> 'pincode', '');
  if not found then
    insert into public.waitlist (phone, pincode, city_slug, city_name, state, service_id)
    values (p ->> 'phone', nullif(p ->> 'pincode', ''), coalesce(nullif(p ->> 'citySlug', ''), 'other'),
            coalesce(nullif(p ->> 'cityName', ''), 'Other'), coalesce(nullif(p ->> 'state', ''), 'Other'), nullif(p ->> 'serviceId', ''))
    on conflict (phone, pincode) do update set updated_at = now()
    returning * into w;
  end if;
  return jsonb_build_object('id', w.id, 'createdAt', w.created_at, 'phone', w.phone, 'pincode', w.pincode,
                            'citySlug', w.city_slug, 'cityName', w.city_name, 'state', w.state, 'serviceId', w.service_id);
end $$;

-- data: flat object from the form; name/phone are lifted into columns.
create or replace function public.create_lead(lead_type public.lead_type, data jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare l public.leads;
begin
  if length(data::text) > 8000 then raise exception 'Too much data' using errcode = '22023'; end if;
  insert into public.leads (type, name, phone, data, consent_at)
  values (lead_type, data ->> 'name', data ->> 'phone', data - 'name' - 'phone',
          case when data ? 'consentAt' or lead_type = 'data_deletion' then now() end)
  returning * into l;
  return (l.data || jsonb_build_object('id', l.id, 'type', l.type, 'createdAt', l.created_at, 'status', l.status,
                                       'name', l.name, 'phone', l.phone));
end $$;

-- ------------------------------------------------------------------
-- Sellers: return the signed-in user's seller row, claiming an unowned row
-- whose phone matches their verified phone (e.g. a seller ops created).
-- ------------------------------------------------------------------
create or replace function public.my_seller() returns public.sellers
language plpgsql security definer set search_path = public as $$
declare s public.sellers;
begin
  if auth.uid() is null then return null; end if;
  select * into s from public.sellers where user_id = auth.uid();
  if found then return s; end if;
  if public.jwt_phone_digits() is not null then
    update public.sellers set user_id = auth.uid()
    where id = (select id from public.sellers where user_id is null and not is_demo and phone_digits = public.jwt_phone_digits() limit 1)
    returning * into s;
    if found then return s; end if;
  end if;
  return null;
end $$;

-- ------------------------------------------------------------------
-- Grants
-- ------------------------------------------------------------------
revoke all on function public.booking_to_json(public.bookings, boolean) from public, anon;
grant execute on function public.booking_to_json(public.bookings, boolean) to authenticated;
revoke all on function public.order_to_json(public.orders) from public, anon;
grant execute on function public.order_to_json(public.orders) to authenticated;
revoke all on function public._can_act_on_booking(public.bookings, text) from public, anon, authenticated;
grant execute on function public.create_booking(jsonb) to anon, authenticated;
grant execute on function public.track_booking(text, text) to anon, authenticated;
grant execute on function public.cancel_booking(text, text, text) to anon, authenticated;
grant execute on function public.join_waitlist(jsonb) to anon, authenticated;
grant execute on function public.create_lead(public.lead_type, jsonb) to anon, authenticated;
grant execute on function public.create_order(jsonb) to anon, authenticated;
grant execute on function public.list_bookings() to authenticated;
grant execute on function public.get_booking(text) to authenticated;
grant execute on function public.list_orders() to authenticated;
grant execute on function public.ops_update_booking_status(text, public.booking_status, text) to authenticated;
grant execute on function public.ops_assign_technician(text, text, text) to authenticated;
grant execute on function public.my_seller() to authenticated;
revoke execute on function public.list_bookings() from anon;
revoke execute on function public.get_booking(text) from anon;
revoke execute on function public.list_orders() from anon;
revoke execute on function public.ops_update_booking_status(text, public.booking_status, text) from anon;
revoke execute on function public.ops_assign_technician(text, text, text) from anon;
revoke execute on function public.my_seller() from anon;

-- ------------------------------------------------------------------
-- Realtime: ops dashboard + signed-in customers get row changes (RLS applies).
-- Anonymous /track pages listen on the public broadcast topic track:<id>.
-- ------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.bookings, public.booking_events, public.orders, public.leads, public.waitlist;
  end if;
end $$;
