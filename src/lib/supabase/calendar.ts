import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { FeedRow } from "@/lib/calendar";
import { supabaseEnv } from "./env";

/**
 * What the calendar of a secret link shows, asked with the publishable key alone and no session: `calendar_feed` says by
 * itself what the member of that secret may read, and gives nothing for one that is not a secret. An error is told by its
 * code only, so that the secret is in no log.
 */
export async function calendarFeed(secret: string): Promise<FeedRow[]> {
  const { url, key } = supabaseEnv();
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const { data, error } = await db.rpc("calendar_feed", { p_token: secret });
  if (error) throw new Error(`calendar_feed failed: ${error.code || "no answer"}`);
  return (data ?? []) as FeedRow[];
}
