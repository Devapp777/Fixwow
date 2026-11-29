// Applies supabase/migrations + seeds to an in-memory Postgres (PGlite) with a
// minimal stand-in for Supabase auth, then exercises RLS and the RPCs.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
const ROOT = new URL('../supabase', import.meta.url).pathname; // run: npm run db:test
const db = new PGlite();
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };

// Minimal stand-in for Supabase's auth schema + API roles.
await db.exec(`
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key, phone text);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt()->>'sub','')::uuid $$;
grant usage on schema auth to anon, authenticated;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`);
for (const f of readdirSync(ROOT + '/migrations').sort()) { await db.exec(readFileSync(`${ROOT}/migrations/${f}`, 'utf8')); console.log('applied', f); }
await db.exec(readFileSync(ROOT + '/seed.sql', 'utf8')); console.log('applied seed.sql');
await db.exec(readFileSync(ROOT + '/seed_demo_marketplace.sql', 'utf8')); console.log('applied seed_demo_marketplace.sql');
await db.exec(readFileSync(ROOT + '/seed.sql', 'utf8')); console.log('re-applied seed.sql (idempotent)');

const as = async (role, claims, sql, params) => {
  await db.exec(`reset role; select set_config('request.jwt.claims', '${JSON.stringify(claims || {})}', false); set role ${role};`);
  try { return await db.query(sql, params); } finally { await db.exec('reset role'); }
};
const one = (r) => r.rows[0] && Object.values(r.rows[0])[0];
const today = one(await db.query(`select to_char(public.ist_today(),'YYYY-MM-DD') d`));
const yymmdd = today.slice(2).replace(/-/g, '');

const payload = (phone, extra = {}) => JSON.stringify({
  customer: { name: 'Test User', phone }, address: { line: '12 2nd Cross', pincode: '560077', citySlug: 'bengaluru' },
  service: { id: 'ac-jet-service', price: 1 }, slot: { date: today, window: '10 AM – 12 PM' },
  consent: { text: 'I agree', version: 'v1' }, ...extra,
});
const ANON = { role: 'anon' };
const opsC0 = () => ({ role: 'authenticated', sub: '99999999-9999-9999-9999-999999999999', phone: '919000000099', app_metadata: { role: 'ops' } });
let b1 = one(await as('anon', ANON, `select public.create_booking($1::jsonb)`, [payload('+919845012345')]));
let b2 = one(await as('anon', ANON, `select public.create_booking($1::jsonb)`, [payload('+919900123456')]));
ok(b1.id === `FW-${yymmdd}-001` && b2.id === `FW-${yymmdd}-002`, `booking ids ${b1.id}, ${b2.id}`);
ok(b1.price.base === 499 && b1.service.name.includes('AC'), 'price from server rate card, not client (499)');
ok(b1.address.zoneId === 'thanisandra' && !b1.address.needsCoverageCheck, 'zone resolved from pincode');
ok(b1.history.length === 1 && b1.history[0].status === 'requested', 'requested event written');
try { await as('anon', ANON, `select public.create_booking($1::jsonb)`, [payload('+919845012345', { consent: null })]); ok(false, 'consent required'); }
catch (e) { ok(/Consent/.test(e.message), 'consent required: ' + e.message); }
try { await as('anon', ANON, `select public.create_booking($1::jsonb)`, [payload('+919845012345', { address: { line: 'x', pincode: '570001', citySlug: 'mysuru' } })]); ok(false, 'non-live city blocked'); }
catch (e) { ok(/not taking bookings/.test(e.message), 'non-live city blocked'); }
// direct insert by anon (RLS insert policy + sanitising trigger)
await as('anon', ANON, `insert into public.bookings (customer_name, customer_phone, address_line, pincode, city_slug, service_id, slot_date, slot_window, consent_text, status, price_base) values ('X','+919812345678','a','560064','bengaluru','ac-jet-service', public.ist_today(), 'w', 'ok', 'completed', 1)`);
ok(one(await db.query(`select status||':'||price_base from public.bookings where id like '%-003'`)) === 'requested:499', 'direct anon insert sanitised (status/price forced)');
ok((await as('anon', ANON, `select * from public.bookings`)).rows.length === 0, 'anon cannot read bookings table');
try { await as('anon', ANON, `select public.list_bookings()`); ok(false, 'anon list_bookings denied'); } catch { ok(true, 'anon list_bookings denied'); }

const t = one(await as('anon', ANON, `select public.track_booking($1, '2345')`, [b1.id.toLowerCase()]));
ok(t && t.redacted && t.address.line === null && t.customer.phone.endsWith('2345') && t.customer.phone.includes('XXXX'), 'track_booking redacts + masks');
ok(one(await as('anon', ANON, `select public.track_booking($1, '0000')`, [b1.id])) === null, 'track_booking wrong last4 -> null');
ok(one(await as('anon', ANON, `select public.cancel_booking($1, '0000', 'x')`, [b2.id])) === null, 'cancel with wrong last4 rejected (null, attempt logged)');

// public tracking token: random, unique, server-generated, opens without digits
ok(/^[a-z2-7]{10}$/.test(b1.trackToken) && b1.trackToken !== b2.trackToken, `track token generated (${b1.trackToken})`);
const tk = one(await as('anon', ANON, `select public.track_booking($1, null, $2)`, [b1.id, b1.trackToken]));
ok(tk && tk.id === b1.id && tk.redacted && tk.address.line === null, 'token opens redacted tracking view without phone digits');
ok(one(await as('anon', ANON, `select public.track_booking($1, null, $2)`, [b1.id, b2.trackToken])) === null, 'token of another booking rejected');
ok(one(await as('anon', ANON, `select public.track_booking($1)`, [b1.id])) === null, 'no proof -> null');
try { await as('anon', ANON, `update public.bookings set track_token='aaaaaaaaaa'`); } catch { /* anon has no update */ }
await db.exec(`update public.bookings set track_token='aaaaaaaaaa' where id='${b1.id}'`);
ok(one(await db.query(`select track_token from public.bookings where id=$1`, [b1.id])) === b1.trackToken, 'track token cannot be changed by update');
ok((await as('anon', ANON, `select * from public.track_attempts`).catch(() => ({ rows: null }))).rows === null, 'anon cannot read track_attempts');

// lockout: 5 failures per booking per 15 min, enforced inside the RPC
await db.exec(`delete from public.track_attempts`);
const tr = (code, last4, token, hint) => as('anon', ANON, `select public.track_booking($1, $2, $3, $4)`, [code, last4, token, hint]).then(one);
for (let i = 0; i < 5; i++) await tr(b1.id, String(1000 + i), null, 'dev-A' + i);
const lk = await tr(b1.id, '2345', null, 'dev-B');
ok(lk && lk.locked === true && lk.retryAfterSeconds > 0 && lk.retryAfterSeconds <= 900 && !lk.id, `lockout after 5 failures (retry in ${lk?.retryAfterSeconds}s), even with correct digits`);
ok((await tr(b1.id, null, b1.trackToken, 'dev-B'))?.id === b1.id, 'valid token still works during lockout');
ok((await as('anon', ANON, `select public.cancel_booking($1, '2345', 'x')`, [b1.id]).then(one))?.locked === true, 'cancel via last4 also locked');
ok((await tr(b2.id, '3456', null, 'dev-B'))?.id === b2.id, 'other bookings unaffected');
await db.exec(`update public.track_attempts set created_at = now() - interval '16 minutes'`);
ok((await tr(b1.id, '2345', null, 'dev-B'))?.id === b1.id, 'lock expires after the 15-minute window');
// per-client limit: 20 failures across bookings from one client
await db.exec(`delete from public.track_attempts`);
for (let i = 0; i < 20; i++) await tr(`FW-000000-${String(i).padStart(3, '0')}`, '1111', null, 'scanner');
ok((await tr(b2.id, '3456', null, 'scanner'))?.locked === true, 'client locked after 20 failures across bookings');
ok((await tr(b2.id, '3456', null, 'someone-else'))?.id === b2.id, 'other clients unaffected');
await db.exec(`delete from public.track_attempts`);

// reschedule (before en_route, >=2h before slot)
const tomorrow = one(await db.query(`select to_char(public.ist_today() + 1,'YYYY-MM-DD')`));
const in2 = one(await db.query(`select to_char(public.ist_today() + 2,'YYYY-MM-DD')`));
let rb = one(await as('anon', ANON, `select public.create_booking($1::jsonb)`, [payload('+919811122334', { slot: { date: tomorrow, window: '4 – 6 PM' } })]));
ok(one(await as('anon', ANON, `select public.reschedule_booking($1, $2::date, '8 – 10 AM', '0000')`, [rb.id, in2])) === null, 'reschedule with wrong last4 -> null');
const r1 = one(await as('anon', ANON, `select public.reschedule_booking($1, $2::date, '8 – 10 AM', null, $3)`, [rb.id, in2, rb.trackToken]));
ok(r1.slot.date === in2 && r1.slot.window === '8 – 10 AM' && r1.status === 'requested' && r1.rescheduleCount === 1 && r1.history.at(-1).note.startsWith('Rescheduled'), 'reschedule via token moves slot + logs event');
try { await as('anon', ANON, `select public.reschedule_booking($1, $2::date, 'Midnight', null, $3)`, [rb.id, in2, rb.trackToken]); ok(false, 'bad window'); } catch (e) { ok(/valid/.test(e.message), 'reschedule rejects unknown window'); }
try { await as('anon', ANON, `select public.reschedule_booking($1, public.ist_today() + 40, '8 – 10 AM', null, $2)`, [rb.id, rb.trackToken]); ok(false, 'far date'); } catch (e) { ok(/30 days/.test(e.message), 'reschedule rejects slot > 30 days out'); }
await as('authenticated', opsC0(), `select public.ops_assign_technician($1,'Ravi','+919811111111')`, [rb.id]);
const r2 = one(await as('anon', ANON, `select public.reschedule_booking($1, $2::date, '4 – 6 PM', '2334')`, [rb.id, in2]));
ok(r2.status === 'requested' && r2.technician === null && r2.history.at(-1).status === 'requested', 'reschedule after assignment returns to requested, clears technician');
await as('authenticated', opsC0(), `select public.ops_update_booking_status($1,'en_route','')`, [rb.id]);
try { await as('anon', ANON, `select public.reschedule_booking($1, $2::date, '8 – 10 AM', null, $3)`, [rb.id, in2, rb.trackToken]); ok(false, 'en_route'); } catch (e) { ok(/no longer/.test(e.message), 'no reschedule once technician is en route'); }
const late = one(await db.query(`insert into public.bookings (customer_name, customer_phone, address_line, pincode, city_slug, service_id, slot_date, slot_window, consent_text)
  values ('L','+919822233445','a','560064','bengaluru','ac-jet-service', public.ist_today(), '8 – 10 AM', 'ok') returning id`));
await db.exec(`update public.bookings set slot_date = public.ist_today() - 1 where id='${late}'`);
const lateTok = one(await db.query(`select track_token from public.bookings where id=$1`, [late]));
try { await as('anon', ANON, `select public.reschedule_booking($1, $2::date, '8 – 10 AM', null, $3)`, [late, in2, lateTok]); ok(false, 'late'); } catch (e) { ok(/2 hours/.test(e.message), 'no online reschedule within 2h of (or after) the slot'); }

// customer signs in with phone OTP
const CUST = '11111111-1111-1111-1111-111111111111', OPS = '22222222-2222-2222-2222-222222222222', SELL = '33333333-3333-3333-3333-333333333333', SELL2 = '44444444-4444-4444-4444-444444444444';
await db.exec(`insert into auth.users values ('${CUST}','919845012345'),('${OPS}','919000000001'),('${SELL}','919845122345'),('${SELL2}','919777777777')`);
ok(one(await db.query(`select count(*)::int from public.profiles`)) === 4, 'profiles auto-created');
const custC = { role: 'authenticated', sub: CUST, phone: '919845012345' };
const mine = one(await as('authenticated', custC, `select public.list_bookings()`));
ok(mine.length === 1 && mine[0].id === b1.id && !mine[0].redacted, 'customer sees own (phone-matched) booking only');
ok((await as('authenticated', custC, `update public.bookings set status='completed'`)).affectedRows === 0, 'customer cannot update bookings');
try { await as('authenticated', custC, `update public.profiles set role='ops' where id='${CUST}'`); ok(false, 'role escalation'); } catch { ok(true, 'customer cannot set own role'); }
await as('authenticated', custC, `update public.profiles set full_name='Anita' where id='${CUST}'`);
ok(one(await db.query(`select full_name from public.profiles where id='${CUST}'`)) === 'Anita', 'customer can update own name');
try { await as('authenticated', custC, `select public.ops_update_booking_status($1,'confirmed','')`, [b1.id]); ok(false, 'ops rpc'); } catch { ok(true, 'non-ops cannot call ops RPC'); }

// ops via profiles.role
await db.exec(`update public.profiles set role='ops' where id='${OPS}'`);
const opsC = { role: 'authenticated', sub: OPS, phone: '919000000001' };
const allB = one(await db.query(`select count(*)::int from public.bookings`));
ok(one(await as('authenticated', opsC, `select public.list_bookings()`)).length === allB, 'ops sees all bookings');
await as('authenticated', opsC, `select public.ops_update_booking_status($1,'confirmed','called customer')`, [b1.id]);
const asg = one(await as('authenticated', opsC, `select public.ops_assign_technician($1,'Ravi','+919811111111')`, [b1.id]));
ok(asg.status === 'technician_assigned' && asg.technician.name === 'Ravi', 'assign technician advances status');
ok(asg.history.map((h) => h.status).join('>') === 'requested>confirmed>technician_assigned' && asg.history[1].note === 'called customer' && asg.history[1].by === 'ops', 'status history with notes/actor');
ok(one(await db.query(`select count(*)::int from public.technicians`)) === 1, 'technician upserted');
const appOps = { role: 'authenticated', sub: CUST, phone: '919845012345', app_metadata: { role: 'ops' } };
ok(one(await as('authenticated', appOps, `select public.list_bookings()`)).length === allB, 'ops via JWT app_metadata.role');

// customer cancel own via auth; anon cancel via last4
const c1 = one(await as('authenticated', custC, `select public.cancel_booking($1, null, 'changed plans')`, [b1.id]));
ok(c1.status === 'cancelled' && c1.history.at(-1).by === 'customer', 'customer cancels own booking');
const c2 = one(await as('anon', ANON, `select public.cancel_booking($1, '3456', '')`, [b2.id]));
ok(c2.status === 'cancelled' && c2.redacted, 'anon cancel via last4 (redacted result)');

// waitlist / leads
const w1 = one(await as('anon', ANON, `select public.join_waitlist($1::jsonb)`, [JSON.stringify({ phone: '+919845012345', pincode: '570001', citySlug: 'mysuru', cityName: 'Mysuru', state: 'Karnataka' })]));
const w2 = one(await as('anon', ANON, `select public.join_waitlist($1::jsonb)`, [JSON.stringify({ phone: '+919845012345', pincode: '570001' })]));
ok(w1.id === w2.id && w1.id.startsWith('WL-'), 'waitlist dedupes');
const l1 = one(await as('anon', ANON, `select public.create_lead('data_deletion', $1::jsonb)`, [JSON.stringify({ name: 'A', phone: '+919845012345', message: 'delete me' })]));
ok(l1.id.startsWith('LD-') && l1.type === 'data_deletion' && l1.message === 'delete me', 'data deletion lead');
ok((await as('anon', ANON, `select * from public.leads`)).rows.length === 0 && (await as('authenticated', opsC, `select * from public.leads`)).rows.length === 1, 'leads: anon cannot read, ops can');

// orders
const ord = one(await as('anon', ANON, `select public.create_order($1::jsonb)`, [JSON.stringify({ items: [{ id: 'prod-1', name: 'Swift', price: 1, quantity: 1 }, { id: 'spare-x', name: 'Spark plug', price: 150, quantity: 2 }], customer: { name: 'B', phone: '+919845012345' }, address: { pincode: '560064' }, totals: { total: 0 } })]));
ok(ord.id === `FWO-${yymmdd}-001` && ord.items[0].price === 425000 && !ord.pricesVerified, 'order: listing re-priced server-side, mixed cart unverified');
ok(one(await as('authenticated', custC, `select public.list_orders()`)).length === 1, 'customer sees own order');

// sellers / listings
const s1C = { role: 'authenticated', sub: SELL, phone: '919845122345' }, s2C = { role: 'authenticated', sub: SELL2, phone: '919777777777' };
ok((await as('authenticated', s1C, `select * from public.my_seller()`)).rows[0].id === null, 'demo seller rows are not claimable');
await as('authenticated', s1C, `insert into public.sellers (user_id, phone, name) values ('${SELL}', '+919845122345', 'Ramesh')`);
const sid = one(await as('authenticated', s1C, `select id from public.my_seller()`));
ok(sid && sid.startsWith('seller-'), 'seller created + my_seller');
await as('authenticated', s1C, `insert into public.listings (seller_id, vertical, title, price) values ($1, 'wow-bikes', 'Activa', 50000)`, [sid]);
ok((await as('authenticated', s2C, `update public.listings set price=1 where seller_id=$1`, [sid])).affectedRows === 0, 'other user cannot edit listing');
try { await as('authenticated', s1C, `update public.sellers set total_sales=999 where id=$1`, [sid]); ok(false, 'total_sales'); } catch { ok(true, 'seller cannot edit sales/rating'); }
try { await as('authenticated', s2C, `insert into public.listings (seller_id, vertical, title, price) values ($1, 'wow-bikes', 'Spam', 1)`, [sid]); ok(false, 'foreign listing'); } catch { ok(true, 'cannot list under another seller'); }
ok((await as('anon', ANON, `select count(*)::int c from public.listings`)).rows[0].c > 20, 'public reads active listings');
await as('authenticated', s1C, `update public.listings set status='removed' where seller_id=$1`, [sid]);
ok((await as('anon', ANON, `select count(*)::int c from public.listings where seller_id=$1`, [sid])).rows[0].c === 0, 'removed listings hidden from public');

// payment fields: only service role / definer can mark paid; trigger history unaffected
ok((await as('authenticated', custC, `update public.bookings set payment_status='paid'`)).affectedRows === 0, 'customer cannot mark paid');
console.log(process.exitCode ? 'SOME TESTS FAILED' : 'ALL SQL TESTS PASSED');
