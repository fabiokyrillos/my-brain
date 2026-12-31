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
export const readSession = cache(async (): Promise<(Session & { name: string | null; unread: boolean; works: boolean }) | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;

  const { data: member, error } = await supabase
    .from("members")
    .select("display_name, timezone, companies(id), entries(id)")
    .eq("id", userId)
    // Whether there is any, and no more: one of each is enough.
    .limit(1, { referencedTable: "companies" })
    .eq("entries.area", "work")
    .limit(1, { referencedTable: "entries" })
    .maybeSingle();
  if (error) console.error("members failed", error.code);
  const name = (member?.display_name as string | undefined) ?? null;

  return {
    supabase,
    userId,
    timezone: (member?.timezone as string | undefined) ?? DEFAULT_TIMEZONE,
    displayName: name ?? (data.claims.email as string | undefined) ?? "",
    name,
    unread: error !== null,
    works: Boolean(member?.companies.length || member?.entries.length),
  };
});

/** The caller's Supabase client (RLS applies) and member profile; sends anyone without a session to /login. */
export async function requireSession(): Promise<Session> {
  return (await readSession()) ?? redirect("/login");
}

/** The same for what only a member of the house has: an account that is not one is sent away as if it had no session. */
export async function requireMember(): Promise<Session & { name: string }> {
  const session = await requireSession();
  if ((await readSession())?.unread) throw new Error("members failed");
  return { ...session, name: (await memberName()) ?? redirect("/login") };
}

/** The member's name for the navigation, which every page has, the sign-in too: null without a session, and when it could not be read. */
export async function memberName(): Promise<string | null> {
  return (await readSession())?.name ?? null;
}

/** Whether the member has a company or something of work, by the same read: only then does the navigation have the area. */
export async function worksAnywhere(): Promise<boolean> {
  return (await readSession())?.works ?? false;
}

/** Whether the account is of a member of the house. One whose row could not be read is not told that it is none: what it may see is for the database to say. */
export async function isMember(): Promise<boolean> {
  const session = await readSession();
  return session !== null && (session.name !== null || session.unread);
}
