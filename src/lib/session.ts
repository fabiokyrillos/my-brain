import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_TIMEZONE } from "@/lib/time";

/** A member's Supabase client (RLS applies) and profile: from the app's cookies, or opened by the WhatsApp door. */
export type Session = { supabase: SupabaseClient; userId: string; timezone: string; displayName: string };

/**
 * The session and the member's row, read once per request: the navigation and the page both ask for them. React's
 * `cache` lasts for that one rendering, so nothing is kept for the next request.
 */
export const readSession = cache(async (): Promise<(Session & { name: string | null }) | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;

  const { data: member } = await supabase
    .from("members")
    .select("display_name, timezone")
    .eq("id", userId)
    .maybeSingle();
  const name = (member?.display_name as string | undefined) ?? null;

  return {
    supabase,
    userId,
    timezone: (member?.timezone as string | undefined) ?? DEFAULT_TIMEZONE,
    displayName: name ?? (data.claims.email as string | undefined) ?? "",
    name,
  };
});

/** The caller's Supabase client (RLS applies) and member profile; sends anyone without a session to /login. */
export async function requireSession(): Promise<Session> {
  return (await readSession()) ?? redirect("/login");
}

/** The same for what only a member of the house has: an account that is not one is sent away as if it had no session. */
export async function requireMember(): Promise<Session & { name: string }> {
  const session = await requireSession();
  return { ...session, name: (await memberName()) ?? redirect("/login") };
}

/** The member's name for the navigation, which every page has, the sign-in too: null without a session. */
export async function memberName(): Promise<string | null> {
  return (await readSession())?.name ?? null;
}
