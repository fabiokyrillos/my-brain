import { createBrowserClient } from '@supabase/ssr';
import type { Database } from './types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// Casa Amor lives in the dedicated "casa" schema of the shared Supabase project.
// Import the supabase client like this:
// import { supabase } from "@/integrations/supabase/client";
//
// The session is kept in cookies, in the format My Brain's server reads and
// writes (@supabase/ssr on both sides). Served under My Brain's domain, the
// two applications therefore share one sign-in: signing in or out in either
// one does so in both.
export const supabase = createBrowserClient<Database, 'casa'>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  db: { schema: 'casa' },
});

// One-time move of a session saved by the previous client (localStorage), so
// nobody is signed out by this change. Runs only when no cookie session exists.
const LEGACY_KEY = `sb-${new URL(SUPABASE_URL).hostname.split('.')[0]}-auth-token`;

export async function adoptLegacySession(): Promise<void> {
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    if (!raw) return;
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      const saved = JSON.parse(raw) as { access_token?: string; refresh_token?: string };
      if (saved.access_token && saved.refresh_token) {
        await supabase.auth.setSession({ access_token: saved.access_token, refresh_token: saved.refresh_token });
      }
    }
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    // A stale or malformed legacy entry only means signing in again.
  }
}
