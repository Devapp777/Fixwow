export const companyInfo = {
  name: 'FixWow',
  tagline: 'Doorstep repairs and home services across Karnataka',
  phone: '+91 90190 88160',
  phoneHref: 'tel:+919019088160',
  landline: '080-2856-7890',
  whatsapp: '+91 90190 88160',
  whatsappNumber: '919019088160', // wa.me format, no plus/spaces
  email: 'support@fixwow.in',
  partnerEmail: 'partners@fixwow.in',
  privacyEmail: 'privacy@fixwow.in',
  address: {
    line1: '117, Vijayaraja Estates',
    landmark: 'Beside Shobha City',
    area: 'Chokkana Halli',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560064',
    fullAddress: '117, Vijayaraja Estates, Beside Shobha City, Chokkana Halli, Bengaluru, Karnataka 560064',
  },
  mapUrl: 'https://www.google.com/maps/search/?api=1&query=Vijayaraja+Estates+Chokkana+Halli+Bengaluru+560064',
  mapEmbedUrl: 'https://maps.google.com/maps?q=Chokkana%20Halli%2C%20Bengaluru%20560064&z=14&output=embed',
  hours: [
    { days: 'Mon – Sun', time: '7:00 AM – 10:00 PM' },
    { days: 'Roadside breakdown (RSA)', time: '24 × 7' },
  ],
  operatingHours: '7:00 AM – 10:00 PM, roadside breakdown 24×7',
  // Placeholder – appoint a named Grievance Officer before launch (DPDP Act 2023, IT Rules 2021).
  grievanceOfficer: {
    name: '[Grievance Officer name – to be appointed]',
    email: 'grievance@fixwow.in',
    address: '117, Vijayaraja Estates, Chokkana Halli, Bengaluru 560064',
    responseTime: 'Acknowledged within 48 hours, resolved within 30 days',
  },
  socials: {
    instagram: 'https://instagram.com/fixwow_india',
    facebook: 'https://facebook.com/fixwow.official',
    twitter: 'https://twitter.com/fixwow_india',
    linkedin: 'https://linkedin.com/company/fixwow',
  },
  policy: {
    reworkDays: 30,
    freeCancelHours: 2, // free cancellation until this many hours before the slot
    lateCancelFee: 99,
    deliveryFreeAbove: 999,
    deliveryFee: 99,
  },
};

/** Brands we service – used in the marquee and service pages. */
export const SERVICED_BRANDS = [
  'Maruti Suzuki', 'Hyundai', 'Tata', 'Mahindra', 'Honda', 'Royal Enfield', 'TVS', 'Bajaj', 'Ather',
  'LG', 'Samsung', 'Whirlpool', 'Voltas', 'Daikin', 'IFB', 'Bosch', 'Sony', 'Godrej', 'Havells', 'Kent',
];
