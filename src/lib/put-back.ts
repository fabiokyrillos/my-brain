import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { deleteCityWithFiles, deleteTripWithFiles } from "@/lib/covers";
import { type Row, whileSaying } from "@/lib/house";
import { CHANGED_SINCE } from "@/lib/put-off";
import { deleteTipWithFiles } from "@/lib/tip-photos";
import { deleteCities } from "@/lib/trips";
import { type Item, undoUs, updateVisit } from "@/lib/us";

/**
 * "Desfazer" of a save in "Nós": what a thing said before and what it said once saved, both read from its row, so that
 * they compare as the database writes them. It goes back only while the row still says what was saved.
 */

type Db = SupabaseClient;
/** `columns`: what a form writes. `touched`: the table knows when a row last changed. `holds`: what may have been put in a thing that was just made, which then is not taken back. */
type Kind = { table: string; columns: string; touched?: boolean; holds?: Record<string, string> };

const THINGS = {
  moment: { table: "moments", columns: "title, body, happened_on, marked_by" },
  place: { table: "places", columns: "name, kind, cuisines, neighborhood, city, address, instagram_url, maps_url, latitude, longitude, wants_to_go, notes", holds: { place_visits: "place_id" } },
  visit: { table: "place_visits", columns: "visited_on, rating, notes, companions" },
  city: { table: "cities", columns: "name, country_code, state_code, notes", holds: { trip_stops: "city_id", city_tips: "city_id" } },
  tip: { table: "city_tips", columns: "city_id, title, body, notes, categories, must_see, cost, source_url, maps_url" },
  trip: { table: "trips", columns: "title, notes", holds: { trip_stops: "trip_id", trip_bookings: "trip_id", trip_checklist_items: "trip_id" } },
  stop: { table: "trip_stops", columns: "city_id, starts_on, ends_on, notes" },
  booking: { table: "trip_bookings", columns: "kind, title, starts_at, ends_at, location, confirmation_code, link, notes" },
  item: { table: "trip_checklist_items", columns: "title, category" },
  mark: { table: "visited_marks", columns: "visited_on, notes", touched: false },
} satisfies Record<string, Kind>;

export type Thing = keyof typeof THINGS;
type Said = Record<string, unknown>;
/** `said`: the columns of its form, and the dishes of a visit; `at`: when the row last changed. */
export type Read = { said: Said; at: string | null };
/**
 * What "Desfazer" is told. `was`: null for a thing that was just made, which is deleted. `visit`: what recording it did to
 * its place. `city`: the one that a stop brought, which goes with it when nothing else uses it.
 */
export type Before = { of: Thing; id: string; was: Said | null; now: Read; visit?: { created: boolean; wished: boolean }; city?: string };

const isThing = (of: unknown): of is Thing => typeof of === "string" && Object.hasOwn(THINGS, of);
const namesOf = (of: Thing) => THINGS[of].columns.split(", ");

/** What a thing says now; null when it is not there, "unread" when it could not be read. */
export async function readThing(db: Db, of: Thing, id: string): Promise<Read | null | "unread"> {
  const { table, columns, touched = true }: Kind = THINGS[of];
  const select = [columns, touched && "updated_at", of === "visit" && "visit_items(id, name, rating, notes)"].filter(Boolean).join(", ");
  const query = db.from(table).select(select).eq("id", id);
  const { data, error } = await (of === "visit" ? query.order("id", { referencedTable: "visit_items" }) : query).maybeSingle();
  if (error) return "unread";
  if (!data) return null;
  const { updated_at: at = null, ...said } = data as unknown as Said & { updated_at?: string };
  return { said, at };
}

/** The same columns with the same values, whatever the order they came in. */
const alike = (a: Said, b: Said) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k]));

const FAILED = "Não consegui desfazer. Tente de novo.";

/** Undoes a save, as the member. A line when it did not. */
export async function putThingBack(db: Db, b: Before): Promise<string | null> {
  if (!isThing(b?.of) || typeof b.id !== "string" || !b.now?.said) return FAILED;
  const now = await readThing(db, b.of, b.id);
  if (now === "unread") return FAILED;
  if (!now || !alike(now.said, b.now.said)) return CHANGED_SINCE;
  // One that was just made goes with all it has: anything that changed in it since, also what no form writes, keeps it.
  if (!b.was) return now.at === b.now.at ? takeAway(db, b) : CHANGED_SINCE;

  const row = Object.fromEntries(namesOf(b.of).map((name) => [name, b.was![name] ?? null]));
  if (b.of === "visit") {
    const { visited_on, rating, notes, companions } = row as { visited_on: string; rating: number | null; notes: string | null; companions: string | null };
    const saved = await updateVisit(db, b.id, { date: visited_on, rating, notes, companions, items: (b.was.visit_items ?? []) as Item[] });
    return "error" in saved ? FAILED : null;
  }
  const query = db.from(THINGS[b.of].table).update(row).eq("id", b.id);
  const { data, error } = await (now.at ? query.eq("updated_at", now.at) : whileSaying(query, now.said as Row)).select("id");
  if (error) return FAILED;
  if (data.length === 0) return CHANGED_SINCE;
  if (b.city) await deleteCities(db, [b.city]);
  return null;
}

/** Deletes a thing that was just made, unless something was put in it since. */
async function takeAway(db: Db, b: Before): Promise<string | null> {
  const { table, holds = {} }: Kind = THINGS[b.of];
  const held = await Promise.all(Object.entries(holds).map(([inside, column]) => db.from(inside).select("id").eq(column, b.id).limit(1)));
  if (held.some((h) => h.error)) return FAILED;
  if (held.some((h) => h.data!.length > 0)) return CHANGED_SINCE;
  if (b.of === "visit") return (await undoUs(db, { did: "visit", id: b.id, created: b.visit?.created === true, wished: b.visit?.wished === true })) ? null : FAILED;
  if (b.of === "tip") return (await deleteTipWithFiles(db, b.id)) === null ? FAILED : null;
  if (b.of === "city") return (await deleteCityWithFiles(db, b.id)) ? null : FAILED;
  if (b.of === "trip") return (await deleteTripWithFiles(db, b.id)) === "failed" ? FAILED : null;
  if ((await db.from(table).delete().eq("id", b.id)).error) return FAILED;
  if (b.city) await deleteCities(db, [b.city]);
  return null;
}
