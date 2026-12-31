import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { whoIs } from "@/lib/supabase/auth-answers";
import { openClient } from "@/lib/supabase/server";
import { DEFAULT_TIMEZONE } from "@/lib/time";

/** A member's Supabase client (RLS applies) and profile: from the app's cookies, or opened by the WhatsApp door. */
export type Session = { supabase: SupabaseClient; userId: string; timezone: string; displayName: string };

type Read = Session & { name: string | null; unread: boolean; works: boolean };

/**
 * The session and the member's row, read once per request: the navigation and the page both ask for them. React's
 * `cache` lasts for that one rendering, so nothing is kept for the next request. "silent": the sign-in service did not
 * say who it is, right after it had told the proxy.
 */
const askSession = cache(async (): Promise<Read | null | "silent"> => {
  const { supabase, answers } = await openClient();
  const claims = await whoIs(supabase.auth, answers);
  if (!claims || claims === "silent") return claims;
  const userId = claims.sub;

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
    displayName: name ?? (claims.email as string | undefined) ?? "",
    name,
    unread: error !== null,
    works: Boolean(member?.companies.length || member?.entries.length),
  };
});

/** For the frame of the app, which stands without it. */
export async function readSession(): Promise<Read | null> {
  const session = await askSession();
  return session === "silent" ? null : session;
}

/** The caller's Supabase client (RLS applies) and member profile. Without a session, /login; when nobody could say, the page fails, and can be tried again. */
export async function requireSession(): Promise<Session> {
  const session = await askSession();
  if (session === "silent") throw new Error("the sign-in did not answer");
  return session ?? redirect("/login");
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
