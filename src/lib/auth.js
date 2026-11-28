/**
 * Phone-OTP auth for customers, sellers and ops.
 *  - Demo mode: no SMS, code 123456 signs any +91 number in (stored locally).
 *  - Connected: Supabase Auth phone OTP (+91 only). Ops access additionally
 *    requires role 'ops' (profiles.role or app_metadata.role) – enforced by RLS.
 */
import { useEffect, useState } from 'react';
import * as local from './adapters/local';
import { isConnected } from './config';

let p = null;
const adapter = () => (p ||= isConnected ? import('./adapters/supabase') : Promise.resolve(local));

export const DEMO_OTP = local.DEMO_OTP;
export const sendOtp = (phone) => adapter().then((m) => m.sendOtp(phone));
export const verifyOtp = (phone, code) => adapter().then((m) => m.verifyOtp(phone, code));
export const getSession = () => adapter().then((m) => m.getSession());
export const signOut = () => adapter().then((m) => m.signOut());

/** { session, loading } – session = { phone, userId, role, demo } | null */
export function useSession() {
  const [state, setState] = useState({ session: null, loading: true });
  useEffect(() => {
    let stop = () => {};
    let alive = true;
    adapter().then((m) => {
      m.getSession().then((s) => alive && setState({ session: s, loading: false }));
      stop = m.onAuthChange((s) => alive && setState({ session: s, loading: false }));
    });
    return () => {
      alive = false;
      stop();
    };
  }, []);
  return state;
}
