import { istDateKey, istHourNow } from './format';

/** Service windows, 7 AM – 10 PM operating hours. start/end in 24h IST. */
export const TIME_WINDOWS = [
  { id: '8-10', label: '8 – 10 AM', start: 8, end: 10 },
  { id: '10-12', label: '10 AM – 12 PM', start: 10, end: 12 },
  { id: '12-14', label: '12 – 2 PM', start: 12, end: 14 },
  { id: '14-16', label: '2 – 4 PM', start: 14, end: 16 },
  { id: '16-18', label: '4 – 6 PM', start: 16, end: 18 },
  { id: '18-20', label: '6 – 8 PM', start: 18, end: 20 },
  { id: '20-22', label: '8 – 10 PM', start: 20, end: 22 },
];

const LEAD_TIME_HOURS = 1.5; // need at least this long before a window starts

/** Next 7 days (IST), each with available windows. */
export function nextSevenDays(base = new Date()) {
  const hourNow = istHourNow(base);
  return Array.from({ length: 7 }, (_, i) => {
    const key = istDateKey(i, base);
    const d = new Date(`${key}T12:00:00+05:30`);
    const windows = TIME_WINDOWS.map((w) => ({ ...w, available: i > 0 || w.start - hourNow >= LEAD_TIME_HOURS }));
    return {
      key,
      offset: i,
      weekday: d.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'Asia/Kolkata' }),
      day: d.toLocaleDateString('en-IN', { day: 'numeric', timeZone: 'Asia/Kolkata' }),
      month: d.toLocaleDateString('en-IN', { month: 'short', timeZone: 'Asia/Kolkata' }),
      windows,
      hasAvailability: windows.some((w) => w.available),
    };
  });
}
