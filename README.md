# FixWow

Doorstep repairs and home services for Karnataka — bikes & cars, appliances & electronics, electrical, plumbing, painting & carpentry, masonry, gardening and deep cleaning — plus a certified refurbished marketplace (**WowCars**, **WowBikes**, **WowTronics**), genuine spares, the **Mega Garage** pickup-and-drop workshop, and a partner/seller programme.

HQ: 117, Vijayaraja Estates, Beside Shobha City, Chokkana Halli, Bengaluru 560064. Live in Bengaluru; other Karnataka cities are configured as “launching soon” with a waitlist.

Live site: https://devapp777.github.io/Fixwow/

## Stack

- React 19 + Vite 8, React Router 7 (`createBrowserRouter`, basename = Vite `base`)
- `motion` (Framer Motion) for page transitions, reveals, split-text, springs
- lucide-react icons; Bricolage Grotesque / Inter / Noto Sans Kannada (Google Fonts)
- Plain CSS: design tokens in `src/styles/tokens.css`, one stylesheet per component/page
- oxlint for linting; sharp (dev) for image conversion
- Optional backend: Supabase (Postgres + RLS, phone-OTP auth, Realtime, Edge Functions), Razorpay, WhatsApp Cloud API. See [docs/BACKEND_SETUP.md](docs/BACKEND_SETUP.md)

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server at http://localhost:5173/Fixwow/ |
| `npm run build` | Production build to `dist/` (also writes `dist/404.html` SPA fallback) |
| `npm run preview` | Serve the build at http://localhost:4173/Fixwow/ |
| `npm run lint` | `oxlint src` (0 warnings at time of writing) |
| `npm run db:seed` | Regenerate `supabase/seed.sql` (+ demo marketplace seed) from `src/data/` |
| `npm run db:seed:check` | Fail if the committed seed is out of date |
| `npm run db:test` | Apply migrations + seeds to in-memory Postgres (PGlite) and run RLS/RPC checks |

## Routes

| Path | Page |
|---|---|
| `/` | Home (city-aware) |
| `/in/:city` | City landing (e.g. `/in/mysuru`), remembers the city |
| `/services`, `/services/:category` | Full rate card / one category |
| `/garage` | Mega Garage |
| `/marketplace` | All refurbished items + spares |
| `/marketplace/cars`, `/marketplace/bikes`, `/marketplace/electronics` | WowCars (EMI calculator, valuation, 150-pt report, test drive), WowBikes, WowTronics. `/cars`, `/bikes`, `/electronics` redirect here. |
| `/partner` | Partner programme + application |
| `/seller/dashboard` | Seller hub (phone OTP; demo code 123456 without a backend) |
| `/seller/:id` | Public seller profile |
| `/track`, `/track/:bookingId` | Booking status timeline, cancel, optional pay-now; live updates when connected |
| `/account` | Customer “My bookings” (phone OTP) |
| `/about`, `/contact`, `/privacy`, `/terms` | Company & legal (Privacy written for the DPDP Act 2023) |
| `/ops` | Ops dashboard (demo: PIN gate + “Demo mode” ribbon; connected: OTP + `ops` role, realtime) |
| `*` | 404 |

## Project layout

```
src/
  App.jsx                 router + lazy routes
  main.jsx                providers (i18n, app state, MotionConfig)
  styles/                 tokens.css (colour, type, spacing, radius, shadow, motion), base.css
  i18n/                   en.js, kn.js, provider (add hi/ta/te by adding a dict + LANGUAGES entry)
  context/AppContext.jsx  theme, city, cart (localStorage), booking modal
  data/
    servicesData.js       THE rate card (single source of truth for prices)
    cities.js             state → cities → zones, pincode serviceability
    companyInfo.js        phone, WhatsApp, address, hours, policy numbers
    marketplaceData.js    DEMO sellers & listings (seed data, clearly marked)
    toolsAndSparesData.js spares catalogue
  lib/
    api.js                data layer facade (bookings, orders, listings, sellers, waitlist, leads)
    adapters/local.js     demo backend: localStorage
    adapters/supabase.js  real backend: Supabase RPCs/tables, realtime, payments, auth
    config.js             build-time switch (isConnected, paymentsEnabled)
    supabase.js           supabase-js client (only loaded when connected)
    auth.js               phone-OTP auth facade + useSession()
    razorpay.js           Checkout loader (on demand)
    constants.js          statuses, lead types, consent text
    storage.js            namespaced localStorage + change events
    slots.js, validation.js, format.js, csv.js, whatsapp.js, useData.js
  components/             layout/, booking/, market/, motion/, ui/
  pages/                  one file (+ css) per route
supabase/
  migrations/             schema, RLS, RPCs (run in order)
  seed.sql                cities, zones, rate card (generated: npm run db:seed)
  seed_demo_marketplace.sql  optional sample sellers/listings
  functions/              create-razorpay-order, razorpay-webhook, notify-whatsapp (Deno)
scripts/                  gen-seed.mjs, test-sql.mjs
docs/BACKEND_SETUP.md     owner's step-by-step backend setup
```

## Data layer: demo mode vs connected mode

`src/lib/api.js` is the only module pages use for data. Each function is `async` and returns the same plain JSON in both modes:

- Bookings: `createBooking`, `getBooking(id, { phoneLast4 })`, `listBookings(filters)`, `listMyBookings`, `updateBookingStatus`, `assignTechnician`, `cancelBooking`
- Orders: `createOrder`, `listOrders`, `updateOrderStatus`
- Marketplace: `listListings`, `createListing`, `removeListing`, `listSellers`, `getSeller`, `getSellerByPhone`, `createSeller`, `updateSeller`
- Growth: `joinWaitlist`, `listWaitlist`, `createLead(type, data)` (incl. `data_deletion`), `listLeads`, `updateLeadStatus`
- Live/payments: `watchBooking`, `watchOps`, `createPaymentOrder`

| | Demo mode (no env keys – today’s live site) | Connected mode (`VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` at build) |
|---|---|---|
| Storage | visitor’s browser (localStorage) | Supabase Postgres (Mumbai), Row Level Security on every table |
| Booking IDs | per-browser counter | atomic per-IST-day `FW-YYMMDD-NNN` in the database |
| Prices | client rate card | re-read from the `services` table server-side |
| Login | any number + code `123456` | Supabase phone OTP (+91 only) |
| `/ops` | PIN `2468` + “Demo mode” ribbon | OTP + role `ops`, realtime refresh |
| `/track/:id` | same browser only | any device (booking device auto; else last 4 phone digits), realtime |
| Pay now | hidden | shown only if `VITE_RAZORPAY_KEY_ID` is also set |
| Bundle | supabase-js not included at all | supabase-js lazy-loaded in its own chunk |

Booking status flow: `requested → confirmed → technician_assigned → en_route → in_progress → completed` (or `cancelled`), each change recorded with a timestamp (`history[]` in demo, `booking_events` in Supabase). Every booking stores the DPDP consent text version and timestamp.

Setup for the owner: **[docs/BACKEND_SETUP.md](docs/BACKEND_SETUP.md)**. Copy `.env.example` to `.env.local` to run connected locally (`.env*` files are git-ignored).

## Cities and pincodes

`src/data/cities.js` holds `REGIONS` (state → cities → zones). Karnataka pincodes (first two digits 56–59) are accepted; a city’s `pincodePrefixes` decide which city a pincode belongs to (longest prefix wins). Live city + mapped zone → bookable with an ETA. Live city + unmapped pincode → bookable, flagged for ops to confirm coverage. “Launching soon” city or another state → waitlist. To add a state, append a region; to open a city, set `status: 'live'` and add zones.

## Demo-only pieces (replace before launch)

- Demo mode only: `/ops` PIN `2468` (override with `VITE_OPS_PIN`) is compiled into the bundle — not security. Connected mode replaces it with OTP + the `ops` role.
- Demo mode only: login accepts any number with OTP `123456`; no SMS is sent.
- Seller names, ratings, sales counts, inspection scores and listings are sample data (`marketplaceData.js`).
- Grievance Officer name in `companyInfo.js` is a placeholder.
- Kannada strings are a first pass and need native review.

## Deploy

Push to `main` → `.github/workflows/deploy.yml` runs `npm ci`, checks the DB seed is in sync (warning only), `npm run build` (passing `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_RAZORPAY_KEY_ID` from repo secrets/variables when present – empty means demo mode), copies `index.html` to `404.html`, adds `.nojekyll`, and publishes `dist/` to the `gh-pages` branch with `peaceiris/actions-gh-pages`. Pages source must be the `gh-pages` branch. Vite `base` is `/Fixwow/` (case-sensitive); change it in `vite.config.js` if the repo name changes.
