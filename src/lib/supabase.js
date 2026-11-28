/**
 * Supabase client. Import this module only from code that runs when
 * `isConnected` is true (it is pulled in lazily via adapters/supabase.js).
 */
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'fixwow-auth', detectSessionInUrl: false },
  realtime: { params: { eventsPerSecond: 5 } },
});
