import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { rows } from "@/lib/house";

/**
 * The cover of a city: one of the photos of its own tips (`cover_photo_id`, which counts first), or a file under
 * `covers/` in `city-tip-photos`. A trip has the cover of the city of its first stop. Never log a path or a credit.
 */

type Db = SupabaseClient;
type Stored = { bucket: string; path: string };
/** `photo`: the full size, for a hero; `thumb`: the small copy, for a list. `credit`: whose it is, when it came from Wikimedia. */
export type Cover = { photo: Stored; thumb: Stored; credit: { text: string; href: string } | null };

const BUCKET = "city-tip-photos";

type Row = {
  id: string;
  cover_path: string | null;
  cover_thumb_path: string | null;
  cover_credit: string | null;
  cover_source_url: string | null;
  photo: { bucket: string | null; path: string | null; thumb_path: string | null } | null;
};

function coverOf(c: Row): Cover | null {
  const p = c.photo;
  if (p?.bucket && p.path && p.thumb_path) return { photo: { bucket: p.bucket, path: p.path }, thumb: { bucket: p.bucket, path: p.thumb_path }, credit: null };
  if (!c.cover_path || !c.cover_thumb_path) return null;
  const credit = c.cover_credit && c.cover_source_url ? { text: c.cover_credit, href: c.cover_source_url } : null;
  return { photo: { bucket: BUCKET, path: c.cover_path }, thumb: { bucket: BUCKET, path: c.cover_thumb_path }, credit };
}

/** The cover of each city that has one, by its id. */
export async function readCovers(db: Db) {
  const cities = await rows<Row>(
    db.from("cities").select("id, cover_path, cover_thumb_path, cover_credit, cover_source_url, photo:tip_photos!cover_photo_id(bucket, path, thumb_path)")
      .or("cover_photo_id.not.is.null,cover_path.not.is.null"),
    "covers",
  );
  const covers = new Map<string, Cover>();
  for (const c of cities) {
    const cover = coverOf(c);
    if (cover) covers.set(c.id, cover);
  }
  return covers;
}
