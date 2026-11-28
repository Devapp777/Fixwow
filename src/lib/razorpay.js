/**
 * Razorpay Checkout (UPI, cards, netbanking). Only used when the build has
 * VITE_RAZORPAY_KEY_ID and a Supabase backend. The script is loaded on demand
 * and the amount always comes from the server (create-razorpay-order edge
 * function reads the rate card); the client never sends an amount.
 * Payment is marked paid by the razorpay-webhook function, not by this code.
 */
import { createPaymentOrder, paymentsEnabled } from './api';

const SRC = 'https://checkout.razorpay.com/v1/checkout.js';
let loading = null;

function loadCheckout() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = SRC;
      s.async = true;
      s.onload = () => resolve(window.Razorpay);
      s.onerror = () => {
        loading = null;
        reject(new Error('Could not load the payment window. Check your connection and try again.'));
      };
      document.head.appendChild(s);
    });
  }
  return loading;
}

/** Opens Checkout for a booking. Resolves { paid:true, paymentId } or { paid:false } if dismissed. */
export async function payForBooking(bookingId) {
  if (!paymentsEnabled) throw new Error('Online payment is not enabled');
  const [Razorpay, order] = await Promise.all([loadCheckout(), createPaymentOrder({ kind: 'booking', id: bookingId })]);
  return new Promise((resolve, reject) => {
    const rzp = new Razorpay({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: order.currency || 'INR',
      name: 'FixWow',
      description: order.description || `Booking ${bookingId}`,
      prefill: order.prefill || {},
      notes: { kind: 'booking', id: bookingId },
      theme: { color: '#111111' },
      handler: (res) => resolve({ paid: true, paymentId: res.razorpay_payment_id }),
      modal: { ondismiss: () => resolve({ paid: false }) },
    });
    rzp.on('payment.failed', (res) => reject(new Error(res?.error?.description || 'Payment failed. You can pay after the service instead.')));
    rzp.open();
  });
}
