/**
 * SEO source of truth, shared by the app (usePageMeta), the build (vite.config.js:
 * JSON-LD + per-route static HTML) and scripts/gen-seo.mjs (sitemap.xml).
 * Plain JS with data-only imports so Node can load it without a bundler.
 */
import { companyInfo } from '../data/companyInfo.js';
import { ALL_CITIES } from '../data/cities.js';
import { serviceCategories } from '../data/servicesData.js';

export const SITE_URL = 'https://devapp777.github.io/Fixwow/';
export const SITE_NAME = 'FixWow';
export const DEFAULT_TITLE = 'FixWow — Doorstep repairs & home services in Karnataka';
export const DEFAULT_DESC =
  'Doorstep repairs and home services across Karnataka — bikes, cars, appliances, wiring, plumbing, painting and cleaning, plus certified refurbished cars, bikes and electronics. Live in Bengaluru.';
export const OG_IMAGE = `${SITE_URL}img/og-image.jpg`;

/** Router path ('/services', '/services/') → absolute canonical URL (directory style, trailing slash). */
export function canonicalFor(path = '/') {
  const clean = String(path).replace(/^\/+|\/+$/g, '');
  return clean ? `${SITE_URL}${clean}/` : SITE_URL;
}

export const fullTitle = (title) => (title ? `${title} · ${SITE_NAME}` : DEFAULT_TITLE);

/** Public, indexable routes with the title/description their page sets at runtime. */
export function publicRoutes() {
  return [
    { path: '/', title: null, description: DEFAULT_DESC, priority: '1.0' },
    { path: '/services', title: 'Services & rate card', description: 'FixWow rate card: bike & car servicing, appliance repair, electrical, plumbing, painting, masonry, gardening and deep cleaning. Prices upfront, pay after service.', priority: '0.9' },
    ...serviceCategories.map((c) => ({
      path: `/services/${c.id}`,
      title: `${c.shortName} — rates & booking`,
      description: `${c.name}: ${c.tagline}. Transparent prices, pay after service, 30-day rework guarantee.`,
      priority: '0.8',
    })),
    ...ALL_CITIES.map((c) => ({
      path: `/in/${c.slug}`,
      title: `Doorstep repairs in ${c.name}`,
      description:
        c.status === 'live'
          ? `Doorstep bike, car, appliance, electrical and plumbing repairs in ${c.name}. Rate card upfront, pay after service, 30-day rework guarantee.`
          : `FixWow is launching doorstep repairs and home services in ${c.name}, Karnataka. Join the waitlist to hear first.`,
      priority: c.status === 'live' ? '0.8' : '0.5',
    })),
    { path: '/garage', title: 'Mega Garage & workshop', description: 'FixWow Mega Garage in Chokkana Halli, Bengaluru: free pickup and drop for major car, bike, appliance and electronics repairs, with photo updates and a 40-point quality check.', priority: '0.7' },
    { path: '/marketplace', title: 'Buy & sell certified refurbished', description: 'Certified pre-owned cars (WowCars), two-wheelers (WowBikes), phones, laptops and appliances (WowTronics), plus genuine spares — inspected and sold with a FixWow warranty.', priority: '0.7' },
    { path: '/marketplace/cars', title: 'WowCars — certified pre-owned cars', description: 'Certified pre-owned cars with a 150-point inspection, 6-month engine & gearbox warranty, doorstep test drives and RC transfer. Live in Bengaluru.', priority: '0.6' },
    { path: '/marketplace/bikes', title: 'WowBikes — certified pre-owned two-wheelers', description: '80-point inspected pre-owned motorcycles, scooters and EVs with a 3-month warranty and free doorstep test rides.', priority: '0.6' },
    { path: '/marketplace/electronics', title: 'WowTronics — refurbished phones, laptops & appliances', description: 'Refurbished phones, laptops, desktops, TVs, ACs and home appliances after 40-point diagnostics, with a FixWow warranty and 7-day returns.', priority: '0.6' },
    { path: '/partner', title: 'Partner with FixWow', description: 'Join the FixWow partner network as a technician, service centre or dealer. Zero registration fee, jobs in your locality, across Karnataka.', priority: '0.6' },
    { path: '/about', title: 'About FixWow', description: 'FixWow is a doorstep repair, home services and certified refurbished marketplace company headquartered in Chokkana Halli, Bengaluru, expanding across Karnataka.', priority: '0.5' },
    { path: '/contact', title: 'Contact FixWow', description: `Call ${companyInfo.phone}, WhatsApp, or visit us at Chokkana Halli, Bengaluru 560064. Open ${companyInfo.operatingHours}.`, priority: '0.6' },
    { path: '/privacy', title: 'Privacy policy', description: 'How FixWow collects, uses, keeps and protects your personal data under India’s Digital Personal Data Protection Act, 2023.', priority: '0.3' },
    { path: '/terms', title: 'Terms of service', description: 'FixWow terms: transparent rate-card pricing, pay after service, free cancellation, 30-day rework guarantee and refunds.', priority: '0.3' },
  ];
}

/** schema.org LocalBusiness for the head of every page. */
export function localBusinessJsonLd() {
  const a = companyInfo.address;
  return {
    '@context': 'https://schema.org',
    '@type': ['HomeAndConstructionBusiness', 'AutoRepair'],
    '@id': `${SITE_URL}#business`,
    name: companyInfo.name,
    description: DEFAULT_DESC,
    url: SITE_URL,
    logo: `${SITE_URL}apple-touch-icon.png`,
    image: OG_IMAGE,
    telephone: '+91 9019088160',
    email: companyInfo.email,
    address: {
      '@type': 'PostalAddress',
      streetAddress: `117 Vijayaraja Estates, ${a.landmark}, ${a.area}`,
      addressLocality: a.city,
      addressRegion: a.state,
      postalCode: a.pincode,
      addressCountry: 'IN',
    },
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        opens: '07:00',
        closes: '22:00',
      },
    ],
    areaServed: [
      { '@type': 'State', name: 'Karnataka' },
      ...ALL_CITIES.map((c) => ({ '@type': 'City', name: c.name })),
    ],
    sameAs: Object.values(companyInfo.socials),
  };
}
