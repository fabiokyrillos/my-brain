import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { rows } from "@/lib/house";
import { isJpeg, photoLinks, removeFiles, uploadCopies } from "@/lib/photos";
import { sourceOf } from "@/lib/wikimedia";

/**
 * The cover of a city: one of the photos of its own tips (`cover_photo_id`, which counts first), or a file under
 * `covers/<city id>/` in `city-tip-photos`, sent by a member or found at Wikimedia, and then with its credit. A trip has
 * the cover of the city of its first stop. Never log a path or a credit.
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
  const href = sourceOf(c.cover_source_url);
  const credit = c.cover_credit && href ? { text: `Foto: ${c.cover_credit}, via Wikimedia Commons`, href } : null;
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

/** The photos of the tips of a city that have a small copy: one of them may be its cover. */
async function tipPhotosOf(db: Db, city: string) {
  type Tip = { id: string; title: string; tip_photos: { id: string; bucket: string; thumb_path: string }[] };
  const tips = await rows<Tip>(
    db.from("city_tips").select("id, title, tip_photos!inner(id, bucket, thumb_path)").eq("city_id", city).not("tip_photos.thumb_path", "is", null)
      .order("title").order("position", { referencedTable: "tip_photos" }).order("created_at", { referencedTable: "tip_photos" }),
    "photos of the tips of a city",
  );
  return tips.flatMap((t) => t.tip_photos.map((p) => ({ id: p.id, tip_id: t.id, tip: t.title, thumb: { bucket: p.bucket, path: p.thumb_path } })));
}

/** The first of them of each tip, by the tip's id. */
export async function firstTipPhotos(db: Db, city: string) {
  const first = new Map<string, Stored>();
  for (const p of await tipPhotosOf(db, city)) if (!first.has(p.tip_id)) first.set(p.tip_id, p.thumb);
  return first;
}

export type CoverChoice = { id: string; tip: string; url: string | null; chosen: boolean };

/** All of them, to choose from, with their links made in one call. */
export async function coverChoices(db: Db, city: string): Promise<CoverChoice[]> {
  const [photos, { data, error }] = await Promise.all([tipPhotosOf(db, city), db.from("cities").select("cover_photo_id").eq("id", city).maybeSingle()]);
  if (error) throw new Error(`cover failed: ${error.message}`);
  const link = await photoLinks(db, photos.map((p) => p.thumb));
  return photos.map((p) => ({ id: p.id, tip: p.tip, url: link(p.thumb), chosen: p.id === data?.cover_photo_id }));
}

// Writes. Each answers with what to tell the person, or null when it was saved.

const FAILED = "Não consegui guardar a capa. Tente de novo.";
const NONE = { cover_photo_id: null, cover_path: null, cover_thumb_path: null, cover_credit: null, cover_source_url: null };

/** The files of its cover; null when there is no such city, "unread" when that could not be read. */
async function filesOfCity(db: Db, city: string): Promise<Stored[] | null | "unread"> {
  const { data, error } = await db.from("cities").select("cover_path, cover_thumb_path").eq("id", city).maybeSingle();
  if (error) return "unread";
  return data && [data.cover_path, data.cover_thumb_path].filter((x): x is string => Boolean(x)).map((path) => ({ bucket: BUCKET, path }));
}

/** One of the city's own tip photos as its cover. */
export async function chooseCover(db: Db, city: string, photo: string): Promise<string | null> {
  if (!(await tipPhotosOf(db, city)).some((p) => p.id === photo)) return "Essa foto não está mais nesta cidade.";
  const { data } = await db.from("cities").update({ cover_photo_id: photo }).eq("id", city).select("id").maybeSingle();
  return data ? null : FAILED;
}

/** A photo made small by the browser as the cover: the files, then the row, then the files it had before. */
export async function saveCover(db: Db, city: string, copies: { photo: Blob; thumb: Blob }, from: { credit: string; source: string } | null): Promise<string | null> {
  if (!(await isJpeg(copies.photo)) || !(await isJpeg(copies.thumb))) return "Esse arquivo não é uma foto que eu consiga guardar.";
  const source = from && sourceOf(from.source);
  const credit = from && from.credit.trim().slice(0, 300);
  if (from && (!source || !credit)) return FAILED;
  const before = await filesOfCity(db, city);
  if (before === "unread") return FAILED;
  if (!before) return "Essa cidade não existe mais.";
  const name = `covers/${city}/${crypto.randomUUID()}`;
  const file = { bucket: BUCKET, path: `${name}.jpg`, thumb_path: `${name}-480.jpg`, mime_type: "image/jpeg", size_bytes: copies.photo.size };
  if (!(await uploadCopies(db, file, copies))) return FAILED;
  const row = { cover_photo_id: null, cover_path: file.path, cover_thumb_path: file.thumb_path, cover_credit: credit, cover_source_url: source };
  const { error } = await db.from("cities").update(row).eq("id", city);
  if (error) console.error("city cover update failed", error.code);
  // Whatever the write answered: the files that the row names now stay, and in doubt all of them do.
  const { data: now, error: unread } = await db.from("cities").select("cover_path").eq("id", city).maybeSingle();
  if (unread) return error ? FAILED : null;
  const saved = now?.cover_path === file.path;
  await removeFiles(db, saved ? before : [{ bucket: BUCKET, path: file.path }, { bucket: BUCKET, path: file.thumb_path }]);
  return saved ? null : FAILED;
}

/** "Tirar a capa": the row, then its files. */
export async function clearCover(db: Db, city: string): Promise<string | null> {
  const before = await filesOfCity(db, city);
  if (!before) return null;
  const { data } = before === "unread" ? { data: null } : await db.from("cities").update(NONE).eq("id", city).select("id").maybeSingle();
  if (!data || before === "unread") return "Não consegui tirar a capa. Tente de novo.";
  await removeFiles(db, before);
  return null;
}

/** Deletes a city that no stop and no tip uses: the files of its cover first, then the row. False when it is still there. */
export async function deleteCityWithFiles(db: Db, city: string) {
  const [files, stops, tips] = await Promise.all([
    filesOfCity(db, city),
    db.from("trip_stops").select("id").eq("city_id", city).limit(1),
    db.from("city_tips").select("id").eq("city_id", city).limit(1),
  ]);
  // With the cover unread, deleting now would leave files that no row names.
  if (files === "unread" || stops.error || tips.error || stops.data.length > 0 || tips.data.length > 0) return false;
  if (files) await removeFiles(db, files);
  return !(await db.from("cities").delete().eq("id", city)).error;
}
