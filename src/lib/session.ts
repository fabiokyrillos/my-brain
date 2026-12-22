import "server-only";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_TIMEZONE } from "@/lib/time";

/** A member's Supabase client (RLS applies) and profile: from the app's cookies, or opened by the WhatsApp door. */
export type Session = { supabase: SupabaseClient; userId: string; timezone: string; displayName: string };

/** The caller's Supabase client (RLS applies) and member profile; sends anyone without a session to /login. */
export async function requireSession(): Promise<Session> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login");

  const { data: member } = await supabase
    .from("members")
    .select("display_name, timezone")
    .eq("id", userId)
    .maybeSingle();

  return {
    supabase,
    userId,
    timezone: (member?.timezone as string | undefined) ?? DEFAULT_TIMEZONE,
    displayName: (member?.display_name as string | undefined) ?? (data.claims.email as string | undefined) ?? "",
  };
}

/** The member's name for the navigation, which every page has, the sign-in too: null without a session. */
export async function memberName(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return null;
  const { data: member } = await supabase.from("members").select("display_name").eq("id", data.claims.sub).maybeSingle();
  return (member?.display_name as string | undefined) ?? null;
}
