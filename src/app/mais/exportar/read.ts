import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { EXPORT_REMINDER } from "@/lib/export";

/** Whether the member has the reminder to take the copy again, still open; null when it could not be read. */
export async function hasExportReminder(db: SupabaseClient, userId: string): Promise<boolean | null> {
  const { data, error } = await db.from("reminders").select("id").eq("owner_id", userId).eq("title", EXPORT_REMINDER).is("done_at", null).limit(1);
  return error ? null : data.length > 0;
}
