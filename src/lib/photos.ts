import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Photos of a visit: the file in Storage, and a row of `visit_photos` that says which file. Everything runs as the
 * member, under the Storage policies. New files go to `place-photos`; a row copied from the old app names another
 * bucket, so the bucket is always read from the row.
 */

type Db = SupabaseClient;
type Stored = { bucket: string; path: string };
export type PhotoRow = Stored & { id: string; caption: string | null };

const BUCKET = "place-photos";
/** A photo copied from the old app, still in that app's bucket and at its original size. */
export const isOldPhoto = (p: Stored) => p.bucket !== BUCKET;
export const PHOTOS_PER_VISIT = 10;
/** Seconds a photo's address works: long enough to scroll the page and open a photo. */
export const LINK_LIFE = 30 * 60;

const byBucket = (photos: Stored[]) => [...new Set(photos.map((p) => p.bucket))].map((b) => [b, photos.filter((p) => p.bucket === b).map((p) => p.path)] as const);

/** The short-lived address of each photo; a photo whose file cannot be read has none. */
export async function photoLinks(db: Db, photos: PhotoRow[]) {
  const signed = await Promise.all(
    byBucket(photos).map(async ([bucket, paths]) => {
      const { data } = await db.storage.from(bucket).createSignedUrls(paths, LINK_LIFE);
      return (data ?? []).map((s) => [`${bucket}/${s.path}`, s.error ? null : s.signedUrl] as const);
    }),
  );
  const links = new Map(signed.flat());
  return (p: Stored) => links.get(`${p.bucket}/${p.path}`) ?? null;
}

export async function isJpeg(file: Blob) {
  const head = new Uint8Array(await file.slice(0, 3).arrayBuffer());
  return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
}

/** Stores one photo already shrunk to JPEG. The row comes after the file; a file whose row fails is removed. Null when saved. */
export async function addPhoto(db: Db, visitId: string, file: Blob): Promise<string | null> {
  const failed = "Não consegui guardar a foto. Tente de novo.";
  if (!(await isJpeg(file))) return "Esse arquivo não é uma foto que eu consiga guardar.";
  const { data: visit } = await db.from("place_visits").select("id, visit_photos(id)").eq("id", visitId).maybeSingle();
  if (!visit) return "Essa visita não existe mais.";
  if (visit.visit_photos.length >= PHOTOS_PER_VISIT) return `São no máximo ${PHOTOS_PER_VISIT} fotos por visita.`;

  const row = newRow(visit.id, file);
  if (!(await uploadCopies(db, row, { photo: file }))) return failed;
  const { error } = await db.from("visit_photos").insert({ visit_id: visit.id, ...row, source: "app" });
  if (!error) return null;
  console.error("visit_photos insert failed", error.code);
  return (await isNamed(db, "visit_photos", row)) ? null : failed;
}

const newRow = (visitId: string, file: Blob) => ({ bucket: BUCKET, path: `visits/${visitId}/${crypto.randomUUID()}.jpg`, mime_type: "image/jpeg", size_bytes: file.size });

/** "Reduzir" on a photo of the old app: the small file takes its place. */
export async function replaceOldVisitPhoto(db: Db, id: string, photo: Blob): Promise<Replaced> {
  const { data, error } = await db.from("visit_photos").select("id, visit_id, bucket, path").eq("id", id).maybeSingle();
  if (error || !data || !(await isJpeg(photo))) return "failed";
  return isOldPhoto(data) ? replaceFiles(db, "visit_photos", data, newRow(data.visit_id, photo), { photo }) : "small";
}

// The files of a photo, of a visit or of a tip.

type Table = "visit_photos" | "tip_photos";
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

/** Deletes one photo: its file, then its row. */
export async function deletePhoto(db: Db, id: string) {
  const { data } = await db.from("visit_photos").select("bucket, path").eq("id", id).maybeSingle();
  if (!data) return true;
  await removeFiles(db, [data as Stored]);
  return !(await db.from("visit_photos").delete().eq("id", id)).error;
}

/** Deletes a visit, or a place with its visits: first the files of the photos, then the row, which takes the rest with it. */
export async function deleteVisits(db: Db, of: { visit: string } | { place: string }) {
  const photos = db.from("visit_photos").select("bucket, path, place_visits!inner(place_id)");
  const { data, error } = await ("visit" in of ? photos.eq("visit_id", of.visit) : photos.eq("place_visits.place_id", of.place));
  if (error) return false; // deleting now would leave files that no row names
  await removeFiles(db, data as unknown as Stored[]);
  const [table, id] = "visit" in of ? ["place_visits", of.visit] : ["places", of.place];
  const { data: gone } = await db.from(table).delete().eq("id", id).select("id");
  return (gone ?? []).length > 0;
}
