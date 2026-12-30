import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { EXPORT_REMINDER } from "@/lib/export";
import { type Named, filesOf } from "@/lib/export-files";

/** Whether the member has the reminder to take the copy again, still open; null when it could not be read. */
export async function hasExportReminder(db: SupabaseClient, userId: string): Promise<boolean | null> {
  const { data, error } = await db.from("reminders").select("id").eq("owner_id", userId).eq("title", EXPORT_REMINDER).is("done_at", null).limit(1);
  return error ? null : data.length > 0;
}

/** How many rows are asked for at a time: fewer than the most that the API gives, so that a short page is the last. */
const PAGE = 500;

async function every<T extends { id: string }>(db: SupabaseClient, table: keyof Named, columns: string) {
  const all: T[] = [];
  for (;;) {
    const page = db.from(table).select(columns).order("id").limit(PAGE);
    const { data, error } = await (all.length > 0 ? page.gt("id", all[all.length - 1].id) : page).returns<T[]>();
    if (error) throw error;
    all.push(...data);
    if (data.length < PAGE) return all;
  }
}

type RowOf<K extends keyof Named> = Named[K][number] & { id: string };

/** Every file that the rows the member may read name. Throws when one of the lists cannot be read. */
export async function readFiles(db: SupabaseClient) {
  const [attachments, visit_photos, tip_photos, cities, trips] = await Promise.all([
    every<RowOf<"attachments">>(db, "attachments", "id, entry_id, bucket, storage_path, thumb_path, file_name"),
    every<RowOf<"visit_photos">>(db, "visit_photos", "id, visit_id, bucket, path, thumb_path"),
    every<RowOf<"tip_photos">>(db, "tip_photos", "id, tip_id, bucket, path, thumb_path, tip:city_tips(title)"),
    every<RowOf<"cities">>(db, "cities", "id, name, cover_path, cover_thumb_path"),
    every<RowOf<"trips">>(db, "trips", "id, title, cover_path, cover_thumb_path, trip_photos(bucket, path, thumb_path)"),
  ]);
  return filesOf({ attachments, visit_photos, tip_photos, cities, trips });
}
