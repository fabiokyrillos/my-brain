import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { inOrder, putFile, removeFile, roomOf, trimFiles } from "@/lib/entry-files";
import { FILES_PER_ENTRY, FILE_SIDE } from "@/lib/files";
import { entryTitle } from "@/lib/entries";
import { rows } from "@/lib/house";
import { BUCKET, type Copies, type Trimmed, deletePhoto, filesOf, removeFiles, savePhoto } from "@/lib/photos";
import { PHOTOS_PER_VISIT, PHOTO_LINE, RECENT, WAITS_FOR, type Waiting, oneMore, oneMoreFile } from "@/lib/waiting";

/**
 * The photos that came through WhatsApp and are on no visit or record yet: the files under `inbox/<member id>/` of the
 * bucket `place-photos`, each as `asItWaits` makes it, with no data of the camera, and nothing else. Everything runs as the member. Never log a path.
 */

type Db = SupabaseClient;
/** Makes the copies that are kept of a photo, the large one with at most `side` on its longest side. */
export type CopyMaker = (photo: Blob, side: number) => Promise<Copies | null>;
/** The longest side of a photo of a visit. */
const VISIT_SIDE = 1600;

const pathOf = (memberId: string, name: string) => `inbox/${memberId}/${name}.jpg`;

/** The name of a photo, made from WhatsApp's id of its message: the same message always gives the same name. */
export const photoName = (messageId: string) => createHash("sha256").update(messageId).digest("hex").slice(0, 32);

/** Puts a photo to wait. False when it could not be stored. */
export async function keepWaiting(db: Db, memberId: string, name: string, photo: Blob) {
  const { error } = await db.storage.from(BUCKET).upload(pathOf(memberId, name), photo, { contentType: photo.type });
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
 * so only that one may put it somewhere.
 */
async function claim(db: Db, memberId: string, name: string): Promise<"mine" | "taken" | "failed"> {
  const { data, error } = await db.storage.from(BUCKET).remove([pathOf(memberId, name)]);
  if (error) console.error("waiting photo not taken", error.name);
  return error ? "failed" : data.length > 0 ? "mine" : "taken";
}

/** Removes the photos, of any member, that have waited for more than a day. Nothing outside `inbox/` is ever touched. */
export async function dropOld(db: Db, now: number) {
  const { data, error } = await db.storage.from(BUCKET).list("inbox", { limit: 1000 });
  if (error) throw new Error("could not read the inbox");
  const folders = data.filter((f) => !f.id).map((f) => f.name);
  const old = await Promise.all(folders.map(async (memberId) => (await readInbox(db, memberId)).filter((w) => isOld(w, now)).map((w) => ({ bucket: BUCKET, path: pathOf(memberId, w.name) }))));
  await removeFiles(db, old.flat());
}

/** Where photos go. `room`: how many more it takes, null when it could not be asked; `again`: one that could not be put there waits again. */
type Target = {
  side: number;
  again: boolean;
  room: () => Promise<number | null>;
  put: (copies: Copies, photo: Waiting) => Promise<string>;
  /** Takes off what is beyond the limit. */
  trim: () => Promise<Trimmed>;
};

/** `joined`: the names of those that are there now; `full`: how many had no room, of this message or pushed out by it. */
export type Joined = { joined: string[]; full: number; failed: number };

/**
 * Moves waiting photos to a visit or to a record, each with its thumbnail: `joined` are there now. The ones it has no room
 * for (`full`) are not kept, or they would go to the next one told. One that another message took is counted by that
 * message. A member may not rename a file in Storage, so a move is: read, take out, store.
 */
async function join(db: Db, memberId: string, to: Target, photos: Waiting[], copiesOf: CopyMaker): Promise<Joined> {
  const move = async (photo: Waiting, room: boolean) => {
    const { name } = photo;
    const { data: file } = room ? await db.storage.from(BUCKET).download(pathOf(memberId, name)) : { data: null };
    // Not read: another message took it, or Storage failed, and then it is still there.
    if (room && !file) return (await readInbox(db, memberId).then((w) => w.some((x) => x.name === name), () => true)) ? "failed" : "taken";
    const copies = file && (await copiesOf(file, to.side));
    if (file && !copies) return "failed";
    const claimed = await claim(db, memberId, name);
    if (claimed !== "mine") return claimed;
    if (!file || !copies) return "full";
    const saved = await to.put(copies, photo);
    if (saved === "saved" || saved === "full") return saved;
    if (to.again) await keepWaiting(db, memberId, name, file);
    return "failed";
  };
  const room = await to.room();
  if (room === null) return { joined: [], full: 0, failed: photos.length };
  const done = await Promise.all(photos.map((p, i) => move(p, i < room)));
  const saved = photos.filter((_, i) => done[i] === "saved").map((p) => p.name);
  const { left, gone } = saved.length > 0 ? await to.trim() : { left: [], gone: 0 };
  const joined = saved.filter((name) => left.some((path) => path.endsWith(`/${name}.jpg`)));
  const times = (what: string) => done.filter((d) => d === what).length;
  return { joined, full: times("full") + gone, failed: times("failed") };
}

/** Moves waiting photos to a visit; the ones that failed still wait. */
export const joinVisit = (db: Db, memberId: string, visitId: string, photos: Waiting[], copiesOf: CopyMaker) =>
  join(db, memberId, {
    side: VISIT_SIDE,
    again: true,
    room: async () => {
      const { count, error } = await db.from("visit_photos").select("id", { count: "exact", head: true }).eq("visit_id", visitId);
      return error ? null : PHOTOS_PER_VISIT - (count ?? 0);
    },
    put: (copies, { name, at }) => savePhoto(db, visitId, copies, { name, at }),
    trim: () => trim(db, visitId),
  }, photos, copiesOf);

/** Moves waiting photos to a record, where each is a file like those the app sends; one that failed is not kept, and the person is told to send it again. */
export const joinRecord = (db: Db, memberId: string, entryId: string, photos: Waiting[], copiesOf: CopyMaker) =>
  join(db, memberId, {
    side: FILE_SIDE,
    again: false,
    room: () => roomOf(db, entryId),
    put: ({ photo, thumb }, { name, at }) => putFile(db, entryId, { called: name, name: null, at, blobs: [photo, thumb] }),
    trim: () => trimFiles(db, entryId),
  }, photos, copiesOf);

/** The photos with a caption of their own that the member sent about now, by the name each has while it waits, and the caption. */
export async function captionedPhotos(db: Db, since: number) {
  const said = await rows<{ content: string; external_id: string }>(
    db.from("messages").select("content, external_id").eq("role", "user").eq("data->>photo", "true").neq("content", PHOTO_LINE).not("external_id", "is", null).gte("created_at", new Date(since - RECENT).toISOString()),
    "photos with a caption",
  );
  return new Map(said.map((m) => [photoName(m.external_id), m.content]));
}

/** Puts photos of a record back to wait, for the visit that their caption tells too. How many went. */
export async function leaveRecord(db: Db, memberId: string, entryId: string, names: string[]) {
  const { data } = await db.from("attachments").select("id, bucket, storage_path").eq("entry_id", entryId).in("storage_path", names.map((name) => `${entryId}/${name}.jpg`));
  const back = await Promise.all(
    (data ?? []).map(async (f) => {
      const { data: photo } = await db.storage.from(f.bucket).download(f.storage_path);
      const name = names.find((n) => f.storage_path.endsWith(`/${n}.jpg`));
      return photo && name ? (await keepWaiting(db, memberId, name, photo)) && removeFile(db, f.id) : false;
    }),
  );
  return back.filter(Boolean).length;
}

/** The photos of a visit in the order that decides which ten stay. */
async function visitInOrder(db: Db, visitId: string) {
  type Row = { id: string; bucket: string; path: string; thumb_path: string | null; source: string };
  const { data } = await db.from("visit_photos").select("id, bucket, path, thumb_path, source").eq("visit_id", visitId).order("created_at").order("id");
  return (data ?? []) as Row[];
}

/** Two messages may each find room for the last photo: what is beyond the limit goes. */
async function trim(db: Db, visitId: string): Promise<Trimmed> {
  const photos = await visitInOrder(db, visitId);
  const over = photos.slice(PHOTOS_PER_VISIT).filter((p) => p.source === "whatsapp");
  const left = photos.filter((p) => !over.includes(p)).map((p) => p.path);
  if (over.length === 0) return { left, gone: 0 };
  await removeFiles(db, over.flatMap(filesOf));
  const { data } = await db.from("visit_photos").delete().in("id", over.map((p) => p.id)).select("id");
  return { left, gone: data?.length ?? 0 };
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

/**
 * Where a photo is by now, in words, by the name it had while it waited: the visit or the record, and how many that has.
 * Null when on none, or beyond the ten that stay: whoever put it there is about to take it off, and says so.
 */
export async function whereIs(db: Db, name: string) {
  const [{ data: photo }, { data: file }] = await Promise.all([
    db.from("visit_photos").select("visit_id, place_visits(places(name))").eq("bucket", BUCKET).like("path", `visits/%/${name}.jpg`).limit(1).maybeSingle(),
    db.from("attachments").select("entry_id, entries(summary, raw_text)").like("storage_path", `%/${name}.jpg`).limit(1).maybeSingle(),
  ]);
  const stays = (paths: string[], limit: number) => paths.slice(0, limit).some((path) => path.endsWith(`/${name}.jpg`)) && Math.min(paths.length, limit);
  if (photo) {
    const count = stays((await visitInOrder(db, photo.visit_id)).map((p) => p.path), PHOTOS_PER_VISIT);
    return count ? oneMore((photo.place_visits as unknown as { places: { name: string } }).places.name, count) : null;
  }
  if (!file) return null;
  const count = stays((await inOrder(db, file.entry_id)).map((f) => f.storage_path), FILES_PER_ENTRY);
  return count ? oneMoreFile(entryTitle(file.entries as unknown as { summary: string | null; raw_text: string }), count) : null;
}

/** The visits recorded through WhatsApp by this member since then that have a photo, newest first. */
export async function recentVisits(db: Db, memberId: string, since: number) {
  const found = await rows<{ id: string; created_at: string }>(
    db.from("place_visits").select("id, created_at, visit_photos!inner(id)").eq("source", "whatsapp").eq("created_by", memberId).gte("created_at", new Date(since).toISOString()).order("created_at", { ascending: false }),
    "recent visits",
  );
  return found.map((v) => ({ id: v.id, at: Date.parse(v.created_at) }));
}

/**
 * The records of this member since then that the caption of a photo stated, and that have that photo: the caption of one
 * photo of an album is the caption of all. One that took photos because the person said so is not among them.
 */
export async function captionedRecords(db: Db, memberId: string, since: number) {
  type Row = { id: string; created_at: string; raw_text: string; attachments: { storage_path: string }[] };
  const [captions, found] = await Promise.all([
    captionedPhotos(db, since),
    rows<Row>(
      db.from("entries").select("id, created_at, raw_text, attachments!inner(storage_path)").eq("source", "whatsapp").eq("owner_id", memberId).eq("attachments.source", "whatsapp").gte("created_at", new Date(since).toISOString()),
      "recent records with a photo",
    ),
  ]);
  const stated = (e: Row) => e.attachments.some((f) => captions.get(f.storage_path.slice(e.id.length + 1).replace(/\.jpg$/, "")) === e.raw_text);
  return found.filter(stated).map((e) => ({ id: e.id, at: Date.parse(e.created_at) }));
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
