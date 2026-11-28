/**
 * Build-time backend switch. Vite inlines import.meta.env, so in a build
 * without keys `isConnected` is the constant `false` and the Supabase code is
 * never loaded (it sits in a lazy chunk that nothing requests).
 */
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
export const RAZORPAY_KEY_ID = import.meta.env.VITE_RAZORPAY_KEY_ID || '';

/* global __FW_CONNECTED__ */
// Literal true/false injected by vite.config.js `define`, so the bundler can drop dead branches.
export const isConnected = typeof __FW_CONNECTED__ !== 'undefined' ? __FW_CONNECTED__ : Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
/** Online payment needs both the backend (edge functions) and a Razorpay key. */
export const paymentsEnabled = isConnected && Boolean(RAZORPAY_KEY_ID);
