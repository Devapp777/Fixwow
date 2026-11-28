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

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server at http://localhost:5173/Fixwow/ |
| `npm run build` | Production build to `dist/` (also writes `dist/404.html` SPA fallback) |
| `npm run preview` | Serve the build at http://localhost:4173/Fixwow/ |
| `npm run lint` | `oxlint src` (0 warnings at time of writing) |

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
| `/seller/dashboard` | Seller hub (demo OTP login) |
| `/seller/:id` | Public seller profile |
| `/track`, `/track/:bookingId` | Booking status timeline, cancel |
| `/about`, `/contact`, `/privacy`, `/terms` | Company & legal (Privacy written for the DPDP Act 2023) |
| `/ops` | Ops dashboard (demo PIN gate) |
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
    api.js                data layer (bookings, orders, listings, sellers, waitlist, leads)
    storage.js            namespaced localStorage + change events
    slots.js, validation.js, format.js, csv.js, whatsapp.js, useData.js
  components/             layout/, booking/, market/, motion/, ui/
  pages/                  one file (+ css) per route
```

## Data layer and swapping in a backend

`src/lib/api.js` is the only module that reads or writes data. Every function is `async` and returns plain JSON, so it can be replaced by Supabase or REST calls without touching UI code:

- Bookings: `createBooking`, `getBooking`, `listBookings(filters)`, `updateBookingStatus`, `assignTechnician`, `cancelBooking`
- Orders: `createOrder`, `listOrders`, `updateOrderStatus`
- Marketplace: `listListings`, `createListing`, `removeListing`, `listSellers`, `getSeller`, `getSellerByPhone`, `createSeller`, `updateSeller`
- Growth: `joinWaitlist`, `listWaitlist`, `createLead(type, data)`, `listLeads`, `updateLeadStatus`

Booking IDs are date-based with a per-day sequence (`FW-YYMMDD-NNN`, IST). Status flow: `requested → confirmed → technician_assigned → en_route → in_progress → completed` (or `cancelled`), each change appended to `history[]` with a timestamp.

To move to Supabase: create tables matching these shapes (`bookings`, `orders`, `listings`, `sellers`, `waitlist`, `leads`), generate IDs server-side (sequence per day), replace each function body with a `supabase.from(...)` call, and swap `subscribe()` for Supabase Realtime so `/ops` and `/track` update live across devices. Add Supabase Auth (phone OTP) for sellers and ops, with row-level security.

**Today all data lives in the visitor’s browser (localStorage).** The ops dashboard only sees bookings made in the same browser.

## Cities and pincodes

`src/data/cities.js` holds `REGIONS` (state → cities → zones). Karnataka pincodes (first two digits 56–59) are accepted; a city’s `pincodePrefixes` decide which city a pincode belongs to (longest prefix wins). Live city + mapped zone → bookable with an ETA. Live city + unmapped pincode → bookable, flagged for ops to confirm coverage. “Launching soon” city or another state → waitlist. To add a state, append a region; to open a city, set `status: 'live'` and add zones.

## Demo-only pieces (replace before launch)

- `/ops` PIN `2468` (override with `VITE_OPS_PIN`) is compiled into the bundle — not security.
- Seller login accepts any number with OTP `123456`; no SMS is sent.
- Seller names, ratings, sales counts, inspection scores and listings are sample data (`marketplaceData.js`).
- Grievance Officer name in `companyInfo.js` is a placeholder.
- Kannada strings are a first pass and need native review.

## Deploy

Push to `main` → `.github/workflows/deploy.yml` runs `npm ci`, `npm run build`, copies `index.html` to `404.html`, adds `.nojekyll`, and publishes `dist/` to the `gh-pages` branch with `peaceiris/actions-gh-pages`. Pages source must be the `gh-pages` branch. Vite `base` is `/Fixwow/` (case-sensitive); change it in `vite.config.js` if the repo name changes.
