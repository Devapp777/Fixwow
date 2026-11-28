/**
 * Service geography: state → cities → zones.
 *
 * Phase 1 is Karnataka. To add a state later (e.g. Tamil Nadu), append another
 * entry to REGIONS with its own pincode prefixes and cities; nothing else in the
 * app hard-codes Karnataka.
 *
 * status: 'live'            → bookings accepted
 *         'launching soon'  → customers can join the waitlist (stored via api.joinWaitlist)
 *
 * Pincode lists on Bengaluru zones are a starting map for serviceability and
 * should be reviewed by the ops team; an unmapped 560xxx pincode is still
 * accepted and flagged `needsCoverageCheck` for ops to confirm by phone.
 */

export const REGIONS = [
  {
    id: 'KA',
    state: 'Karnataka',
    stateKn: 'ಕರ್ನಾಟಕ',
    status: 'live',
    // India Post: Karnataka pincodes start with 56, 57, 58 or 59
    pincodePrefixes: ['56', '57', '58', '59'],
    cities: [
      {
        slug: 'bengaluru',
        name: 'Bengaluru',
        nameKn: 'ಬೆಂಗಳೂರು',
        status: 'live',
        pincodePrefixes: ['560', '562'],
        hub: 'Chokkana Halli HQ, 560064',
        zones: [
          { id: 'chokkanahalli', name: 'Chokkana Halli (HQ)', pincodes: ['560064'], etaMin: 20 },
          { id: 'thanisandra', name: 'Thanisandra & Shobha City', pincodes: ['560077'], etaMin: 30 },
          { id: 'yelahanka', name: 'Yelahanka & Yelahanka New Town', pincodes: ['560063', '560065', '560106'], etaMin: 25 },
          { id: 'hebbal', name: 'Hebbal & Sahakarnagar', pincodes: ['560024', '560092'], etaMin: 35 },
          { id: 'manyata', name: 'Manyata Tech Park & Nagavara', pincodes: ['560045'], etaMin: 35 },
          { id: 'hennur', name: 'Hennur & HRBR Layout', pincodes: ['560043'], etaMin: 40 },
          { id: 'kalyannagar', name: 'Kalyan Nagar & Banaswadi', pincodes: ['560033', '560084'], etaMin: 45 },
          { id: 'indiranagar', name: 'Indiranagar & Domlur', pincodes: ['560038', '560071', '560008'], etaMin: 60 },
          { id: 'koramangala', name: 'Koramangala & HSR Layout', pincodes: ['560034', '560095', '560102'], etaMin: 75 },
          { id: 'whitefield', name: 'Whitefield & ITPL', pincodes: ['560066', '560048'], etaMin: 80 },
          { id: 'marathahalli', name: 'Marathahalli & Bellandur', pincodes: ['560037', '560103'], etaMin: 70 },
          { id: 'ecity', name: 'Electronic City Phase 1 & 2', pincodes: ['560100'], etaMin: 90 },
          { id: 'jayanagar', name: 'Jayanagar & JP Nagar', pincodes: ['560011', '560041', '560078', '560069'], etaMin: 75 },
          { id: 'malleshwaram', name: 'Malleshwaram & Rajajinagar', pincodes: ['560003', '560010', '560055'], etaMin: 55 },
          { id: 'btm', name: 'BTM Layout & Bannerghatta Road', pincodes: ['560076', '560029', '560068'], etaMin: 80 },
        ],
      },
      { slug: 'mysuru', name: 'Mysuru', nameKn: 'ಮೈಸೂರು', status: 'launching soon', pincodePrefixes: ['570', '571'], zones: [] },
      { slug: 'mangaluru', name: 'Mangaluru', nameKn: 'ಮಂಗಳೂರು', status: 'launching soon', pincodePrefixes: ['575'], zones: [] },
      { slug: 'hubballi-dharwad', name: 'Hubballi-Dharwad', nameKn: 'ಹುಬ್ಬಳ್ಳಿ-ಧಾರವಾಡ', status: 'launching soon', pincodePrefixes: ['580'], zones: [] },
      { slug: 'belagavi', name: 'Belagavi', nameKn: 'ಬೆಳಗಾವಿ', status: 'launching soon', pincodePrefixes: ['590', '591'], zones: [] },
      { slug: 'kalaburagi', name: 'Kalaburagi', nameKn: 'ಕಲಬುರಗಿ', status: 'launching soon', pincodePrefixes: ['585'], zones: [] },
      { slug: 'davanagere', name: 'Davanagere', nameKn: 'ದಾವಣಗೆರೆ', status: 'launching soon', pincodePrefixes: ['5770'], zones: [] },
      { slug: 'ballari', name: 'Ballari', nameKn: 'ಬಳ್ಳಾರಿ', status: 'launching soon', pincodePrefixes: ['583'], zones: [] },
      { slug: 'shivamogga', name: 'Shivamogga', nameKn: 'ಶಿವಮೊಗ್ಗ', status: 'launching soon', pincodePrefixes: ['5772'], zones: [] },
      { slug: 'tumakuru', name: 'Tumakuru', nameKn: 'ತುಮಕೂರು', status: 'launching soon', pincodePrefixes: ['572'], zones: [] },
      { slug: 'udupi', name: 'Udupi', nameKn: 'ಉಡುಪಿ', status: 'launching soon', pincodePrefixes: ['576'], zones: [] },
      { slug: 'vijayapura', name: 'Vijayapura', nameKn: 'ವಿಜಯಪುರ', status: 'launching soon', pincodePrefixes: ['586'], zones: [] },
    ],
  },
];

export const ALL_CITIES = REGIONS.flatMap((r) => r.cities.map((c) => ({ ...c, state: r.state, stateId: r.id })));
export const LIVE_CITIES = ALL_CITIES.filter((c) => c.status === 'live');
export const DEFAULT_CITY_SLUG = 'bengaluru';

export function getCity(slug) {
  return ALL_CITIES.find((c) => c.slug === slug) || null;
}

export function cityName(city, lang = 'en') {
  if (!city) return '';
  return lang === 'kn' && city.nameKn ? city.nameKn : city.name;
}

/** All zones across live cities, flattened (used by ops filters). */
export const ALL_ZONES = ALL_CITIES.flatMap((c) => c.zones.map((z) => ({ ...z, citySlug: c.slug })));

/**
 * Resolve a pincode against the service map.
 * Returns one of:
 *  { ok:false, reason:'format' }                              – not 6 digits
 *  { ok:false, reason:'outside-state', region:null }          – valid PIN, not in any configured state
 *  { ok:true, kind:'live', city, zone|null, needsCoverageCheck }
 *  { ok:true, kind:'soon', city|null, region }                – known state, city not live (or unknown city)
 */
export function checkPincode(raw) {
  const pin = String(raw || '').replace(/\s/g, '');
  if (!/^[1-9]\d{5}$/.test(pin)) return { ok: false, reason: 'format' };

  const region = REGIONS.find((r) => r.pincodePrefixes.some((p) => pin.startsWith(p)));
  if (!region) return { ok: false, reason: 'outside-state', region: null, pincode: pin };

  // longest prefix wins (e.g. 5770 Davanagere vs 5772 Shivamogga)
  let best = null;
  for (const c of region.cities) {
    for (const p of c.pincodePrefixes) {
      if (pin.startsWith(p) && (!best || p.length > best.len)) best = { city: c, len: p.length };
    }
  }
  const city = best ? { ...best.city, state: region.state } : null;

  if (city && city.status === 'live') {
    const zone = city.zones.find((z) => z.pincodes.includes(pin)) || null;
    return { ok: true, kind: 'live', city, zone, needsCoverageCheck: !zone, pincode: pin, region };
  }
  return { ok: true, kind: 'soon', city, region, pincode: pin };
}
