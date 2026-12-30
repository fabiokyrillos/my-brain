import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { type Source, rows } from "@/lib/house";
import { PHOTOS_PER_VISIT } from "@/lib/waiting";

/**
 * Photos of a visit: the file in Storage, and a row of `visit_photos` that says which file. Everything runs as the
 * member, under the Storage policies. New files go to `place-photos`, each photo with a small copy (`thumb_path`), which
 * is all that a list shows; a row copied from the old app names another bucket, so the bucket is always read from the row.
 */

type Db = SupabaseClient;
type Stored = { bucket: string; path: string };
export type PhotoRow = Stored & { id: string; caption: string | null; thumb_path: string | null };

export const BUCKET = "place-photos";
/** A photo copied from the old app, still in that app's bucket and at its original size. */
export const isOldPhoto = (p: Stored) => p.bucket !== BUCKET;
/** Seconds a photo's address works: long enough to scroll the page and open a photo. */
export const LINK_LIFE = 30 * 60;

const byBucket = (photos: Stored[]) => [...new Set(photos.map((p) => p.bucket))].map((b) => [b, photos.filter((p) => p.bucket === b).map((p) => p.path)] as const);

/** The short-lived address of each file, all made in one call for each bucket; a file that cannot be read has none. */
export async function photoLinks(db: Db, photos: Stored[]) {
  const signed = await Promise.all(
    byBucket(photos).map(async ([bucket, paths]) => {
      const { data } = await db.storage.from(bucket).createSignedUrls(paths, LINK_LIFE);
      return (data ?? []).map((s) => [`${bucket}/${s.path}`, s.error ? null : s.signedUrl] as const);
    }),
  );
  const links = new Map(signed.flat());
  return (p: Stored) => links.get(`${p.bucket}/${p.path}`) ?? null;
}

export type Pictured = { bucket: string; path: string; thumb_path: string };
export const thumbOf = (p: Pictured): Stored => ({ bucket: p.bucket, path: p.thumb_path });

/** The photo that stands for each place, by its id: the first of its latest visit that has one with a small copy. */
export async function placePhotos(db: Db) {
  type Row = { place_id: string; visit_photos: Pictured[] };
  const visits = await rows<Row>(
    db.from("place_visits").select("place_id, visit_photos!inner(bucket, path, thumb_path)").not("visit_photos.thumb_path", "is", null)
      .order("visited_on", { ascending: false }).order("created_at", { ascending: false })
      .order("created_at", { referencedTable: "visit_photos" }).limit(1, { referencedTable: "visit_photos" }),
    "photos of places",
  );
  const first = new Map<string, Pictured>();
  for (const { place_id, visit_photos: [p] } of visits) if (p && !first.has(place_id)) first.set(place_id, p);
  return first;
}

export async function isJpeg(file: Blob) {
  const head = new Uint8Array(await file.slice(0, 3).arrayBuffer());
  return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
}

export type Copies = { photo: Blob; thumb: Blob };
/** After what is beyond a limit was removed. `left`: the paths that stay; `gone`: how many this message removed, which is the one that says it. */
export type Trimmed = { left: string[]; gone: number };
const areJpeg = async ({ photo, thumb }: Copies) => (await isJpeg(photo)) && (await isJpeg(thumb));

const NOT_SAVED = {
  unreadable: "Esse arquivo não é uma foto que eu consiga guardar.",
  gone: "Essa visita não existe mais.",
  full: `São no máximo ${PHOTOS_PER_VISIT} fotos por visita.`,
  failed: "Não consegui guardar a foto. Tente de novo.",
};

/** Stores one photo sent in the app, already shrunk by the browser. Null when saved. */
export async function addPhoto(db: Db, visitId: string, copies: Copies): Promise<string | null> {
  const saved = await savePhoto(db, visitId, copies);
  return saved === "saved" ? null : NOT_SAVED[saved];
}

/**
 * Stores one photo already shrunk to JPEG, with its thumbnail. The row comes after the files; those whose row fails are
 * removed. `sent`: for one that came through WhatsApp, the name it had while it waited, when it came, and its caption.
 */
export async function savePhoto(db: Db, visitId: string, copies: Copies, sent?: { name: string; at: number; caption?: string | null }): Promise<"saved" | keyof typeof NOT_SAVED> {
  if (!(await areJpeg(copies))) return "unreadable";
  const { data: visit, error: unread } = await db.from("place_visits").select("id, visit_photos(id)").eq("id", visitId).maybeSingle();
  if (unread) return "failed";
  if (!visit) return "gone";
  if (visit.visit_photos.length >= PHOTOS_PER_VISIT) return "full";

  const row = newRow(visit.id, copies.photo, sent?.name);
  if (!(await uploadCopies(db, row, copies))) return "failed";
  const source: Source = sent ? "whatsapp" : "app";
  // The photos of an album are stored side by side: the time that each one came keeps them in order.
  const from = sent ? { created_at: new Date(sent.at).toISOString(), caption: sent.caption ?? null } : {};
  const { error } = await db.from("visit_photos").insert({ visit_id: visit.id, ...row, ...from, source });
  if (!error) return "saved";
  console.error("visit_photos insert failed", error.code);
  return (await isNamed(db, "visit_photos", row)) ? "saved" : "failed";
}

const newRow = (visitId: string, photo: Blob, called: string = crypto.randomUUID()) => {
  const name = `visits/${visitId}/${called}`;
  return { bucket: BUCKET, path: `${name}.jpg`, thumb_path: `${name}-320.jpg`, mime_type: "image/jpeg", size_bytes: photo.size };
};

/** "Reduzir" on a photo of the old app: the small file takes its place. */
export async function replaceOldVisitPhoto(db: Db, id: string, copies: Copies): Promise<Replaced> {
  const { data, error } = await db.from("visit_photos").select("id, visit_id, bucket, path, thumb_path").eq("id", id).maybeSingle();
  if (error || !data || !(await areJpeg(copies))) return "failed";
  return isOldPhoto(data) ? replaceFiles(db, "visit_photos", data, newRow(data.visit_id, copies.photo), copies) : "small";
}

// "Criar miniaturas": the photos saved before a photo had a small copy. One of the old app gets its own with "Reduzir".

export const withoutThumb = async (db: Db) =>
  (await rows<{ id: string }>(db.from("visit_photos").select("id").eq("bucket", BUCKET).is("thumb_path", null).order("created_at"), "photos without a thumbnail")).map((p) => p.id);

const readThumbless = async (db: Db, id: string) => {
  const { data, error } = await db.from("visit_photos").select("visit_id, bucket, path, thumb_path").eq("id", id).maybeSingle();
  if (error) throw new Error("visit photo not read");
  return data && !data.thumb_path && !isOldPhoto(data) ? { visit: data.visit_id as string, bucket: BUCKET, path: data.path as string } : null;
};

/** Where the browser finds a photo that still has no thumbnail; "done" when it has one by now, or is gone. */
export async function thumblessLink(db: Db, id: string): Promise<{ url: string | null } | "done"> {
  const photo = await readThumbless(db, id);
  return photo ? { url: (await photoLinks(db, [photo]))(photo) } : "done";
}

/** Stores the thumbnail of a photo that has none: the file, then the row. False when it still has none. */
export async function addThumb(db: Db, id: string, thumb: Blob): Promise<boolean> {
  const photo = await readThumbless(db, id);
  if (!photo) return true;
  const file = { bucket: BUCKET, path: `visits/${photo.visit}/${crypto.randomUUID()}-320.jpg` };
  if (!(await isJpeg(thumb)) || (await db.storage.from(BUCKET).upload(file.path, thumb, { contentType: "image/jpeg" })).error) return false;
  const { error } = await db.from("visit_photos").update({ thumb_path: file.path }).eq("id", id).eq("path", photo.path).is("thumb_path", null);
  if (error) console.error("visit_photos update failed", error.code);
  // Another device may have been first: the file that no row names goes, and in doubt it stays.
  const { data: now, error: unread } = await db.from("visit_photos").select("thumb_path").eq("id", id).maybeSingle();
  if (unread) return false;
  if (now?.thumb_path !== file.path) await removeFiles(db, [file]);
  return !now || Boolean(now.thumb_path);
}

// The files of a photo, of a visit, of a tip or of a trip.

type Table = "visit_photos" | "tip_photos" | "trip_photos";
type Where = { bucket: string | null; path: string | null; thumb_path?: string | null };
export type NewFile = Stored & { thumb_path?: string; mime_type: string; size_bytes: number };

export const filesOf = (p: Where): Stored[] =>
  p.bucket ? [p.path, p.thumb_path].filter((x): x is string => Boolean(x)).map((path) => ({ bucket: p.bucket as string, path })) : [];

/** Uploads the photo and, when the row has one, its thumbnail. False when one failed: then none is left. */
export async function uploadCopies(db: Db, file: NewFile, { photo, thumb }: { photo: Blob; thumb?: Blob }) {
  for (const [path, blob] of [[file.path, photo], [file.thumb_path, thumb]] as const) {
    if (!path || !blob) continue;
    const { error } = await db.storage.from(file.bucket).upload(path, blob, { contentType: "image/jpeg" });
    if (!error) continue;
    console.error("photo upload failed", error.name);
    await removeFiles(db, filesOf(file));
    return false;
  }
  return true;
}

/**
 * After a write that did not answer well: whether a row names the new file all the same. Only when surely none does are
 * the files removed; in doubt they stay, since a file nobody names does less harm than a row that names nothing.
 */
export async function isNamed(db: Db, table: Table, file: NewFile) {
  const { data, error } = await db.from(table).select("id").eq("bucket", file.bucket).eq("path", file.path).maybeSingle();
  if (data) return true;
  if (!error) await removeFiles(db, filesOf(file));
  return false;
}

/** "kept": the photo is small, and its old file could not be removed. */
export type Replaced = "small" | "kept" | "failed";

/**
 * Puts the small files in the place of an old photo: uploads them, points the row at them, then removes the old file.
 * A failure in the middle leaves at most a file that no row names.
 */
export async function replaceFiles(db: Db, table: Table, old: Where & { id: string }, file: NewFile, copies: { photo: Blob; thumb?: Blob }): Promise<Replaced> {
  if (!(await uploadCopies(db, file, copies))) return "failed";
  // Only a row still as it was read: another run may have replaced this photo in the meantime.
  const update = db.from(table).update(table === "tip_photos" ? { ...file, legacy_url: null } : file).eq("id", old.id);
  const { data, error } = await (old.path ? update.eq("bucket", old.bucket as string).eq("path", old.path) : update.not("legacy_url", "is", null)).select("id");
  if (error) console.error(`${table} update failed`, error.code);
  if ((error || data.length === 0) && !(await isNamed(db, table, file))) return "failed";
  return (await removeFiles(db, filesOf(old))) ? "small" : "kept";
}

/** Removes the files; false when one stayed. One that stays (the copied photo, for a member who does not own it) is logged, never its path. */
export async function removeFiles(db: Db, photos: Stored[]) {
  let all = true;
  for (const [bucket, paths] of byBucket(photos)) {
    const { data, error } = await db.storage.from(bucket).remove(paths);
    const left = paths.length - (error ? 0 : (data?.length ?? 0));
    if (left > 0) console.error(`photo files not removed: ${left} in ${bucket}`);
    all &&= left <= 0;
  }
  return all;
}

/** Deletes one photo: its files, then its row. */
export async function deletePhoto(db: Db, id: string) {
  const { data, error } = await db.from("visit_photos").select("bucket, path, thumb_path").eq("id", id).maybeSingle();
  if (error) return false;
  if (!data) return true;
  await removeFiles(db, filesOf(data));
  return !(await db.from("visit_photos").delete().eq("id", id)).error;
}

/** Deletes a visit, or a place with its visits: first the files of the photos, then the row, which takes the rest with it. */
export async function deleteVisits(db: Db, of: { visit: string } | { place: string }) {
  const photos = db.from("visit_photos").select("bucket, path, thumb_path, place_visits!inner(place_id)");
  const { data, error } = await ("visit" in of ? photos.eq("visit_id", of.visit) : photos.eq("place_visits.place_id", of.place));
  if (error) return false; // deleting now would leave files that no row names
  await removeFiles(db, (data as unknown as Where[]).flatMap(filesOf));
  const [table, id] = "visit" in of ? ["place_visits", of.visit] : ["places", of.place];
  const { data: gone } = await db.from(table).delete().eq("id", id).select("id");
  return (gone ?? []).length > 0;
}
