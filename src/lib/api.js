/**
 * FixWow data layer – one API, two backends.
 *
 *  - Demo mode (default, no env keys): ./adapters/local.js, localStorage only.
 *  - Connected mode (VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY at build time):
 *    ./adapters/supabase.js, loaded on demand so demo builds never download
 *    supabase-js.
 *
 * Every function is async and returns the same plain-JSON shapes in both
 * modes, so pages never branch on the backend (except for copy such as the
 * "Demo mode" ribbon, via `isConnected`).
 */
import * as local from './adapters/local';
import { isConnected, paymentsEnabled } from './config';
import { subscribe as subscribeStore } from './storage';

export * from './constants';
export { isConnected, paymentsEnabled };

let adapterPromise = null;
function adapter() {
  if (!adapterPromise) adapterPromise = isConnected ? import('./adapters/supabase') : Promise.resolve(local);
  return adapterPromise;
}
const call = (name) => (...args) => adapter().then((m) => m[name](...args));

/** Change notifications (same tab, other tabs, and – when connected – realtime). */
export const subscribe = subscribeStore;

// Bookings
export const createBooking = call('createBooking');
export const getBooking = call('getBooking'); // (id, { token, phoneLast4 }?) -> booking | null; throws code 'locked'
export const listBookings = call('listBookings');
export const listMyBookings = call('listMyBookings');
export const updateBookingStatus = call('updateBookingStatus');
export const assignTechnician = call('assignTechnician');
export const cancelBooking = call('cancelBooking'); // (id, { by, reason, token, phoneLast4 }?)
export const rescheduleBooking = call('rescheduleBooking'); // (id, { date, window, token, phoneLast4 })
export { trackPath, trackUrl } from './tracking';
export const seedDemoBookings = call('seedDemoBookings');

// Orders
export const createOrder = call('createOrder');
export const listOrders = call('listOrders');
export const updateOrderStatus = call('updateOrderStatus');

// Sellers & listings
export const listSellers = call('listSellers');
export const getSeller = call('getSeller');
export const getSellerByPhone = call('getSellerByPhone');
export const createSeller = call('createSeller');
export const updateSeller = call('updateSeller');
export const listListings = call('listListings');
export const createListing = call('createListing');
export const removeListing = call('removeListing');

// Waitlist & leads
export const joinWaitlist = call('joinWaitlist');
export const listWaitlist = call('listWaitlist');
export const createLead = call('createLead');
export const listLeads = call('listLeads');
export const updateLeadStatus = call('updateLeadStatus');

// Payments (connected + VITE_RAZORPAY_KEY_ID only)
export const createPaymentOrder = call('createPaymentOrder');

/**
 * Realtime watchers. Return an unsubscribe function synchronously; the adapter
 * may still be loading, in which case the subscription starts when it arrives.
 */
function watcher(name) {
  return (...args) => {
    let stop = null;
    let cancelled = false;
    adapter().then((m) => {
      if (!cancelled) stop = m[name](...args);
    });
    return () => {
      cancelled = true;
      if (stop) stop();
    };
  };
}
export const watchBooking = watcher('watchBooking');
export const watchOps = watcher('watchOps');
