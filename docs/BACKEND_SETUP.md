# FixWow backend setup (Supabase + Razorpay + WhatsApp)

The site runs in **demo mode** (data in each visitor's browser) until you give the build two values: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Follow the steps below in order. Steps 1–6 give you a real database, phone login and a live ops dashboard. Steps 7–8 (payments, WhatsApp) are optional and can wait.

Time needed: about 1 hour, not counting India DLT registration for SMS (that can take days, see step 3).

---

## 0. What you need to create

| Account | Cost | Used for |
|---|---|---|
| [Supabase](https://supabase.com) | Free plan is enough to start | Database, phone login, realtime, edge functions |
| SMS provider (Twilio, MessageBird, Vonage or Textlocal; MSG91 via an SMS hook) + **India DLT registration** | Paid per SMS | Sending login OTPs to +91 numbers |
| [Razorpay](https://razorpay.com) (optional) | Free test mode; KYC to go live | UPI/card payments |
| Meta Business + WhatsApp Cloud API (optional) | Per-conversation pricing | Booking confirmed / technician assigned messages |

You also need Node 20+ on your computer for the CLI commands (`npx supabase ...`).

---

## 1. Create the Supabase project

1. Sign in at supabase.com → **New project**.
2. Name: `fixwow`. Region: **South Asia (Mumbai) – ap-south-1** (keeps customer data in India and latency low). Set a strong database password and save it in your password manager.
3. When it is ready, open **Project Settings → API** and copy:
   - **Project URL** → this is `VITE_SUPABASE_URL`
   - **anon public** key → this is `VITE_SUPABASE_ANON_KEY` (safe to expose; the database rules protect the data)
   - **service_role** key → **never** put this in GitHub or the website. It is only used inside edge functions, where Supabase provides it automatically.
   - **Reference ID** (the `xxxx` in `https://xxxx.supabase.co`) → your project ref.

> Free projects pause after about a week with no activity. Upgrade to Pro before launch.

## 2. Create the database (tables, security rules, rate card)

**Option A – SQL editor (no tools needed).** In the dashboard open **SQL Editor → New query**, paste each file's full contents and press **Run**, in this order:

1. `supabase/migrations/20261129000100_schema.sql`
2. `supabase/migrations/20261129000200_rls.sql`
3. `supabase/migrations/20261129000300_rpc.sql`
4. `supabase/seed.sql` – cities, zones and the rate card, generated from `src/data/`
5. *(optional)* `supabase/seed_demo_marketplace.sql` – the sample sellers and listings, so the marketplace isn't empty. Skip it if you'll add real listings only.

**Option B – Supabase CLI.**

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push                     # applies supabase/migrations
psql "<connection string from Project Settings → Database>" -f supabase/seed.sql
```

When you change prices or zones in `src/data/servicesData.js` or `src/data/cities.js`, run `npm run db:seed` and re-run `supabase/seed.sql`. It is safe to run again. The deploy workflow warns you if the seed is out of date.

**Realtime check:** open **Database → Publications → supabase_realtime** and confirm that `bookings`, `booking_events`, `orders`, `leads` and `waitlist` are listed (the migration adds them). Under **Realtime → Settings**, leave public channels allowed: the tracking page listens on a public channel named `track:<booking id>`. The trigger only sends a booking ID and status there, never personal data.

## 3. Turn on phone login (OTP)

1. **Authentication → Sign In / Providers → Phone** → enable it.
2. Choose an SMS provider and enter its credentials. Built-in options are Twilio, Twilio Verify, MessageBird, Vonage and Textlocal. To use **MSG91** or another Indian gateway, use **Authentication → Hooks → Send SMS hook** to point Supabase at your own function that calls MSG91.
3. **India DLT (required by TRAI for every commercial SMS to +91 numbers):** register your business as a *Principal Entity* on a DLT portal (Jio, Airtel, Vi or BSNL), register a 6-character sender ID (header) such as `FIXWOW`, and get an OTP *content template* approved, for example `Your FixWow login code is {#var#}. Valid for 10 minutes. Do not share it.` Then give the entity ID, header and template ID to your SMS provider. Until DLT is approved, Indian carriers silently drop the SMS.
4. **Before SMS works, use test numbers:** in the same Phone settings, add *Test phone numbers and OTPs*, for example `919999999999=123456`. Those numbers sign in with that code and no SMS is sent. This is ideal for your first ops login.
5. Leave the OTP expiry at 600 seconds or less and keep the default rate limits.

The app only accepts Indian mobile numbers (+91, starting with 6–9).

## 4. Make yourself the first ops user

1. Deploy the site with keys (step 5), or run it locally with a `.env.local` file (copy `.env.example`).
2. Open `/ops` and sign in with your mobile number. You'll see "No ops access". That is expected: the sign-in created your user.
3. In the **SQL Editor**, run this (the phone number is stored without the `+`):

   ```sql
   update public.profiles set role = 'ops' where phone = '91XXXXXXXXXX';
   ```

4. Reload `/ops`. You now see all bookings, live.

To add teammates, have them sign in once, then run the same query with their number. To remove someone, set `role = 'customer'`. The database checks this role on every request, so hiding the page is not what protects the data.

## 5. Connect the website (GitHub)

In the GitHub repo: **Settings → Secrets and variables → Actions**. Add these as **secrets** (or as **variables**; both work):

| Name | Value |
|---|---|
| `VITE_SUPABASE_URL` | Project URL from step 1 |
| `VITE_SUPABASE_ANON_KEY` | anon public key from step 1 |
| `VITE_RAZORPAY_KEY_ID` | *(optional, step 7)* `rzp_test_...` or `rzp_live_...` |

Then go to **Actions → Deploy FixWow… → Run workflow** (or push to `main`). After the deploy:

- the "Demo mode" ribbon on `/ops` disappears and the bar shows **Live · Supabase**
- bookings from any device appear on `/ops` within seconds
- `/track/<id>` works on any device: the booking device opens it directly, and other devices ask for the last 4 digits of the booking phone
- `/account` shows a signed-in customer's bookings

Also set **Authentication → URL Configuration → Site URL** to `https://devapp777.github.io/Fixwow/`.

To roll back to demo mode, delete the two Supabase values and re-run the workflow.

## 6. Deploy the edge functions

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase functions deploy create-razorpay-order
npx supabase functions deploy razorpay-webhook --no-verify-jwt
npx supabase functions deploy notify-whatsapp --no-verify-jwt
npx supabase secrets set ALLOWED_ORIGINS=https://devapp777.github.io,http://localhost:5173
```

The two `--no-verify-jwt` functions are called by Razorpay and by the database, not by a signed-in browser. They check their own signature or secret instead.

## 7. Payments with Razorpay (optional)

1. Create a Razorpay account. In **Test mode** go to **Account & Settings → API Keys → Generate Test Key** and note the Key ID and Key Secret.
2. Store the secrets in Supabase (never in GitHub or the site):

   ```bash
   npx supabase secrets set RAZORPAY_KEY_ID=rzp_test_xxx RAZORPAY_KEY_SECRET=xxx RAZORPAY_WEBHOOK_SECRET=<long random string>
   ```

3. In Razorpay: **Account & Settings → Webhooks → Add new webhook**
   - URL: `https://<project-ref>.supabase.co/functions/v1/razorpay-webhook`
   - Secret: the same `RAZORPAY_WEBHOOK_SECRET`
   - Events: `payment.captured`, `order.paid`, `payment.failed`
4. Add `VITE_RAZORPAY_KEY_ID` (the **Key ID** only) to GitHub (step 5) and redeploy. The booking review step now offers **Pay now (UPI, cards)**; jobs quoted after inspection stay pay-after-service.
5. Test with UPI ID `success@razorpay`, or the test cards in Razorpay's docs. The booking shows **paid** on `/ops` once the webhook arrives.
6. To go live: complete Razorpay KYC, generate **Live** keys, replace both the secrets and `VITE_RAZORPAY_KEY_ID`, and create the webhook again in Live mode.

The amount always comes from the `services` table on the server. The browser never sends a price.

## 8. WhatsApp notifications (optional)

1. In Meta Business Manager, set up the **WhatsApp Cloud API**. Note the **Phone number ID** and create a **permanent system-user token**.
2. Get two *Utility* templates approved, each with 4 body variables:
   - `booking_confirmed`: name, booking ID, service, slot
   - `technician_assigned`: name, booking ID, technician name, technician phone
3. Store the secrets:

   ```bash
   npx supabase secrets set WHATSAPP_TOKEN=xxx WHATSAPP_PHONE_NUMBER_ID=xxx NOTIFY_WEBHOOK_SECRET=<long random string>
   # optional overrides: WHATSAPP_TEMPLATE_CONFIRMED, WHATSAPP_TEMPLATE_ASSIGNED, WHATSAPP_TEMPLATE_LANG (default en)
   ```

4. Supabase → **Database → Webhooks → Create**: table `bookings`, events **Update**, type **Supabase Edge Functions** → `notify-whatsapp`, add the HTTP header `x-webhook-secret: <NOTIFY_WEBHOOK_SECRET>`.

Without the WhatsApp secrets the function does nothing and returns OK, so it is safe to set up the webhook early.

---

## Reference

**Tables:** `cities`, `zones`, `service_categories`, `services` (+ `rate_card` view), `profiles`, `technicians`, `bookings`, `booking_events` (status history), `sellers`, `listings`, `orders`, `order_items`, `waitlist`, `leads`, `id_counters`.

**IDs:** `FW-YYMMDD-NNN` for bookings, `FWO-` for orders, `WL-` for waitlist, `LD-` for leads. They are numbered per day in IST and assigned atomically by the database.

**Who can do what (Row Level Security):**

- Anyone can create a booking, lead or waitlist entry. The server sets the price, the status and the ID.
- Anonymous visitors read a booking only through `track_booking(id, last 4 digits)`. The address and notes are hidden and the phone is masked.
- Signed-in customers see bookings and orders made with their verified phone number.
- Sellers edit only their own profile fields and listings.
- Ops (`profiles.role = 'ops'`, or `app_metadata.role = 'ops'`) read and update everything.

**DPDP:** every booking stores the consent text version and the time consent was given. Data requests from the Privacy page appear in `/ops → Leads` as *Data deletion request*. Respond within the period your policy states.

**Test the SQL locally:** `npm run db:test` applies the migrations to an in-memory Postgres (PGlite) and runs the security checks.

**Known limits / next steps**

- `track_booking` has no attempt limit. Booking IDs are sequential, so a determined attacker could guess the last 4 digits. Before scaling, add rate limiting (for example an edge function with per-IP limits, or Cloudflare in front of Supabase).
- Seller photos are stored inline (under 400 KB each). Move them to Supabase Storage once there are many sellers.
- The marketplace cart is still pay-on-delivery. Online payment for orders works server-side only when every item matches a listing price.
