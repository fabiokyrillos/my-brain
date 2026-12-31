import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { authAnswers } from "./auth-answers";
import { supabaseEnv } from "./env";

/** A Supabase client bound to the request's session cookies (default cookie options), and what ends its waiting for the sign-in service. */
export async function openClient() {
  const cookieStore = await cookies();
  const { url, key } = supabaseEnv();
  const answers = authAnswers();

  const supabase = createServerClient(url, key, {
    global: { fetch: answers.fetch },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component, where cookies are read-only; the proxy refreshes the session.
        }
      },
    },
  });
  return { supabase, answers };
}

export const createClient = async () => (await openClient()).supabase;
