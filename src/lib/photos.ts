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

  const path = `visits/${visit.id}/${crypto.randomUUID()}.jpg`;
  const { error: uploadError } = await db.storage.from(BUCKET).upload(path, file, { contentType: "image/jpeg" });
  if (uploadError) {
    console.error("photo upload failed", uploadError.name);
    return failed;
  }
  const { error } = await db.from("visit_photos").insert({ visit_id: visit.id, bucket: BUCKET, path, mime_type: "image/jpeg", size_bytes: file.size, source: "app" });
  if (!error) return null;
  console.error("visit_photos insert failed", error.code);
  await removeFiles(db, [{ bucket: BUCKET, path }]);
  return failed;
}

/** Removes the files. One that stays (the copied photo, for a member who does not own it) is logged, never its path. */
export async function removeFiles(db: Db, photos: Stored[]) {
  for (const [bucket, paths] of byBucket(photos)) {
    const { data, error } = await db.storage.from(bucket).remove(paths);
    const left = paths.length - (error ? 0 : (data?.length ?? 0));
    if (left > 0) console.error(`photo files not removed: ${left} in ${bucket}`);
  }
}

/** Deletes one photo: its file, then its row. */
export async function deletePhoto(db: Db, id: string) {
  const { data } = await db.from("visit_photos").select("bucket, path").eq("id", id).maybeSingle();
  if (!data) return;
  await removeFiles(db, [data as Stored]);
  await db.from("visit_photos").delete().eq("id", id);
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
