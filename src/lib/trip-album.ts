import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { type AlbumProblem, PHOTOS_PER_TRIP } from "@/lib/album";
import { type Changed, copyToCover } from "@/lib/covers";
import { rows } from "@/lib/house";
import { type Copies, filesOf, isJpeg, isNamed, removeFiles, uploadCopies } from "@/lib/photos";

/**
 * The album of a trip: rows of `trip_photos`, each with its file and its small copy in `city-tip-photos`, under
 * `viagens/<trip id>/`. It has nothing to do with the cover of the trip (covers.ts), which one of them becomes by a copy.
 * Never log a path or a caption.
 */

type Db = SupabaseClient;
type Row = { id: string; bucket: string; path: string; thumb_path: string; caption: string | null };

const BUCKET = "city-tip-photos";
/** What `trip_photos_room` answers with, when two members send at the same moment. */
const FULL = "23514";

/** All of them, the one that was sent first before the others. */
export const readAlbum = (db: Db, trip: string) =>
  rows<Row>(db.from("trip_photos").select("id, bucket, path, thumb_path, caption").eq("trip_id", trip).order("created_at").order("id"), "trip_photos");

/** For the page: the addresses of one, each null when its file cannot be read. */
export type AlbumPhoto = { id: string; caption: string | null; url: string | null; thumb: string | null };
export const albumFiles = (album: Row[]) => album.flatMap(filesOf);
export const albumPhotos = (album: Row[], link: (file: { bucket: string; path: string }) => string | null) =>
  album.map(({ id, caption, bucket, path, thumb_path }): AlbumPhoto => ({ id, caption, url: link({ bucket, path }), thumb: link({ bucket, path: thumb_path }) }));

/** Stores one photo already made small by the browser: the files, then the row. Null when saved. */
export async function addAlbumPhoto(db: Db, tripId: string, copies: Copies): Promise<AlbumProblem | null> {
  if (!(await isJpeg(copies.photo)) || !(await isJpeg(copies.thumb))) return "failed";
  const { data: trip, error: unread } = await db.from("trips").select("id, trip_photos(id)").eq("id", tripId).maybeSingle();
  if (unread) return "failed";
  if (!trip) return "gone";
  if (trip.trip_photos.length >= PHOTOS_PER_TRIP) return "full";
  const name = `viagens/${trip.id}/${crypto.randomUUID()}`;
  const file = { bucket: BUCKET, path: `${name}.jpg`, thumb_path: `${name}-320.jpg`, mime_type: "image/jpeg", size_bytes: copies.photo.size };
  if (!(await uploadCopies(db, file, copies))) return "failed";
  const { error } = await db.from("trip_photos").insert({ trip_id: trip.id, ...file });
  if (!error) return null;
  if (error.code !== FULL) console.error("trip_photos insert failed", error.code);
  // Its files go, when surely no row names them.
  if (await isNamed(db, "trip_photos", file)) return null;
  return error.code === FULL ? "full" : "failed";
}

/** False when it was not saved. */
export async function captionAlbumPhoto(db: Db, id: string, caption: string) {
  const { data } = await db.from("trip_photos").update({ caption: caption.trim().slice(0, 300) || null }).eq("id", id).select("id").maybeSingle();
  return Boolean(data);
}

/** Deletes one: its files, then its row. */
export async function deleteAlbumPhoto(db: Db, id: string) {
  const { data, error } = await db.from("trip_photos").select("bucket, path, thumb_path").eq("id", id).maybeSingle();
  if (error) return false;
  if (!data) return true;
  await removeFiles(db, filesOf(data));
  return !(await db.from("trip_photos").delete().eq("id", id)).error;
}

/** "Usar como capa": the photo of its trip is a copy of this one from here on. What was changed, with its trip, or a line for the person. */
export async function coverFromAlbum(db: Db, id: string): Promise<{ trip: string; changed: Changed } | string> {
  const { data, error } = await db.from("trip_photos").select("trip_id, path, thumb_path").eq("id", id).maybeSingle();
  if (error) return "Não consegui guardar a foto. Tente de novo.";
  if (!data) return "Essa foto não existe mais.";
  const answer = await copyToCover(db, data.trip_id, data);
  return typeof answer === "string" ? answer : { trip: data.trip_id, changed: answer };
}
