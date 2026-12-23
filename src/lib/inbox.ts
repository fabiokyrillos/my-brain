import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { rows } from "@/lib/house";
import { BUCKET, type Copies, deletePhoto, filesOf, removeFiles, savePhoto } from "@/lib/photos";
import { PHOTOS_PER_VISIT, WAITS_FOR, type Waiting } from "@/lib/waiting";

/**
 * The photos that came through WhatsApp and are on no visit yet: the files under `inbox/<member id>/` of the bucket
 * `place-photos`, and nothing else. Everything runs as the member. Never log a path.
 */

type Db = SupabaseClient;
export type ThumbMaker = (photo: Blob) => Promise<Blob | null>;

const pathOf = (memberId: string, name: string) => `inbox/${memberId}/${name}.jpg`;

/** The name of a photo, made from WhatsApp's id of its message: the same message always gives the same name. */
export const photoName = (messageId: string) => createHash("sha256").update(messageId).digest("hex").slice(0, 32);

/** Puts a photo to wait. False when it could not be stored. */
export async function keepWaiting(db: Db, memberId: string, name: string, photo: Blob) {
  const { error } = await db.storage.from(BUCKET).upload(pathOf(memberId, name), photo, { contentType: "image/jpeg" });
  if (error) console.error("waiting photo not stored", error.name);
  return !error;
}

const isOld = (w: Waiting, now: number) => now - w.at > WAITS_FOR;

/** The member's photos that are waiting, oldest first; not one that waited for more than a day, which is only yet to be removed. */
export const readWaiting = async (db: Db, memberId: string) => (await readInbox(db, memberId)).filter((w) => !isOld(w, Date.now()));

async function readInbox(db: Db, memberId: string): Promise<Waiting[]> {
  const { data, error } = await db.storage.from(BUCKET).list(`inbox/${memberId}`, { limit: 1000 });
  if (error) throw new Error("could not read the waiting photos");
  return data
    .filter((f) => f.id && f.created_at && f.name.endsWith(".jpg"))
    .map((f) => ({ name: f.name.slice(0, -".jpg".length), at: Date.parse(f.created_at as string) }))
    .sort((a, b) => a.at - b.at || a.name.localeCompare(b.name));
}

/**
 * Takes a photo out of the inbox. Of several messages that try at once, Storage tells only one that it removed the file,
 * so only that one may put it on a visit.
 */
async function claim(db: Db, memberId: string, name: string) {
  const { data, error } = await db.storage.from(BUCKET).remove([pathOf(memberId, name)]);
  if (error) console.error("waiting photo not taken", error.name);
  return !error && data.length > 0;
}

/** Removes the photos, of any member, that have waited for more than a day. Nothing outside `inbox/` is ever touched. */
export async function dropOld(db: Db, now: number) {
  const { data, error } = await db.storage.from(BUCKET).list("inbox", { limit: 1000 });
  if (error) throw new Error("could not read the inbox");
  const folders = data.filter((f) => !f.id).map((f) => f.name);
  const old = await Promise.all(folders.map(async (memberId) => (await readInbox(db, memberId)).filter((w) => isOld(w, now)).map((w) => ({ bucket: BUCKET, path: pathOf(memberId, w.name) }))));
  await removeFiles(db, old.flat());
}

/** `joined`: the names of those that are on the visit now. */
export type Joined = { joined: string[]; full: number; failed: number };

/**
 * Moves waiting photos to a visit, each with its thumbnail: `joined` are on it now. The ones it has no room for (`full`)
 * are not kept, or they would go to the next visit told; the ones that `failed` still wait. One that another message took is
 * counted by that message. A member may not rename a file in Storage, so a move is: read, take out, store.
 */
export async function joinVisit(db: Db, memberId: string, visitId: string, photos: Waiting[], thumbOf: ThumbMaker): Promise<Joined> {
  const move = async ({ name, at }: Waiting, room: boolean) => {
    const { data: photo } = room ? await db.storage.from(BUCKET).download(pathOf(memberId, name)) : { data: null };
    if (!room) return (await claim(db, memberId, name)) ? "full" : "taken";
    if (!photo) return "taken";
    const thumb = await thumbOf(photo);
    if (!thumb) return "failed";
    if (!(await claim(db, memberId, name))) return "taken";
    const saved = await savePhoto(db, visitId, { photo, thumb }, { name, at });
    if (saved === "saved" || saved === "full") return saved;
    await keepWaiting(db, memberId, name, photo);
    return "failed";
  };
  const { count, error } = await db.from("visit_photos").select("id", { count: "exact", head: true }).eq("visit_id", visitId);
  if (error) return { joined: [], full: 0, failed: photos.length };
  const room = PHOTOS_PER_VISIT - (count ?? 0);
  const done = await Promise.all(photos.map((p, i) => move(p, i < room)));
  const saved = photos.filter((_, i) => done[i] === "saved").map((p) => p.name);
  const over = saved.length > 0 ? await trim(db, visitId) : [];
  const joined = saved.filter((name) => !over.some((path) => path.endsWith(`/${name}.jpg`)));
  const times = (what: string) => done.filter((d) => d === what).length;
  return { joined, full: times("full") + saved.length - joined.length, failed: times("failed") };
}

/** Two messages may each find room for the last photo: what is beyond the limit goes. The paths that went. */
async function trim(db: Db, visitId: string) {
  type Row = { id: string; bucket: string; path: string; thumb_path: string | null; source: string };
  const { data } = await db.from("visit_photos").select("id, bucket, path, thumb_path, source").eq("visit_id", visitId).order("created_at").order("id");
  const over = ((data ?? []) as Row[]).slice(PHOTOS_PER_VISIT).filter((p) => p.source === "whatsapp");
  if (over.length === 0) return [];
  await removeFiles(db, over.flatMap(filesOf));
  await db.from("visit_photos").delete().in("id", over.map((p) => p.id));
  return over.map((p) => p.path);
}

/** Puts photos of a visit back to wait, as before they joined it. How many went. */
export async function waitAgain(db: Db, memberId: string, visitId: string, names: string[]) {
  const { data } = await db.from("visit_photos").select("id, path").eq("bucket", BUCKET).in("path", names.map((name) => `visits/${visitId}/${name}.jpg`));
  const back = await Promise.all(
    (data ?? []).map(async (p) => {
      const { data: photo } = await db.storage.from(BUCKET).download(p.path);
      const name = names.find((n) => p.path.endsWith(`/${n}.jpg`));
      return photo && name ? (await keepWaiting(db, memberId, name, photo)) && deletePhoto(db, p.id) : false;
    }),
  );
  return back.filter(Boolean).length;
}

/** The visit that a photo is on, by the name it had while it waited: the place, and how many photos the visit has. */
export async function whereIs(db: Db, name: string) {
  const { data } = await db.from("visit_photos").select("visit_id, place_visits(places(name))").eq("bucket", BUCKET).like("path", `visits/%/${name}.jpg`).limit(1).maybeSingle();
  if (!data) return null;
  const { count } = await db.from("visit_photos").select("id", { count: "exact", head: true }).eq("visit_id", data.visit_id);
  const visit = data.place_visits as unknown as { places: { name: string } };
  return { place: visit.places.name, count: count ?? 0 };
}

/** The visits recorded through WhatsApp by this member since then that have a photo, newest first. */
export async function recentVisits(db: Db, memberId: string, since: number) {
  const found = await rows<{ id: string; created_at: string }>(
    db.from("place_visits").select("id, created_at, visit_photos!inner(id)").eq("source", "whatsapp").eq("created_by", memberId).gte("created_at", new Date(since).toISOString()).order("created_at", { ascending: false }),
    "recent visits",
  );
  return found.map((v) => ({ id: v.id, at: Date.parse(v.created_at) }));
}

/** A photo of a visit held in memory while the visit is undone, so that a correction gets it back. */
export type Held = Copies & { name: string; at: number; caption: string | null };

/** The photos of a visit that came through WhatsApp, with their files. */
export async function holdPhotos(db: Db, visitId: string): Promise<Held[]> {
  const { data } = await db.from("visit_photos").select("path, thumb_path, caption, created_at").eq("visit_id", visitId).eq("bucket", BUCKET).eq("source", "whatsapp").order("created_at");
  const file = async (path: string | null) => (path ? (await db.storage.from(BUCKET).download(path)).data : null);
  const held = await Promise.all(
    (data ?? []).map(async (p) => {
      const [photo, thumb] = await Promise.all([file(p.path), file(p.thumb_path)]);
      const name = (p.path as string).split("/").at(-1)?.replace(/\.jpg$/, "");
      return photo && thumb && name ? { photo, thumb, name, at: Date.parse(p.created_at), caption: p.caption as string | null } : null;
    }),
  );
  return held.filter((h) => h !== null);
}
