import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { rows, whileSaying } from "@/lib/house";
import { isJpeg, photoLinks, removeFiles, uploadCopies } from "@/lib/photos";
import { CHANGED_SINCE } from "@/lib/put-off";
import { isId } from "@/lib/text";
import { sourceOf } from "@/lib/wikimedia";

/**
 * The cover of a city: one of the photos of its own tips (`cover_photo_id`, which counts first), or a file under
 * `covers/<city id>/` in `city-tip-photos`, sent by a member or found at Wikimedia, and then with its credit. And the photo
 * of a trip, which only a member sends or copies from its album (`copyToCover`), under `covers/viagens/<trip id>/`; whose
 * photo a trip shows is said by `readTripPhotos` (trips.ts). Never log a path or a credit.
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

/** The photo of each trip that has one of its own, by its id. */
export async function readOwnPhotos(db: Db) {
  type Own = { id: string; cover_path: string; cover_thumb_path: string };
  const trips = await rows<Own>(db.from("trips").select("id, cover_path, cover_thumb_path").not("cover_path", "is", null), "photos of trips");
  return new Map(trips.map((t): [string, Cover] => [t.id, { photo: { bucket: BUCKET, path: t.cover_path }, thumb: { bucket: BUCKET, path: t.cover_thumb_path }, credit: null }]));
}

/** The photos of the tips of a city that have a small copy: one of them may be its cover. */
async function tipPhotosOf(db: Db, city: string) {
  type Tip = { id: string; title: string; tip_photos: { id: string; bucket: string; path: string; thumb_path: string }[] };
  const tips = await rows<Tip>(
    db.from("city_tips").select("id, title, tip_photos!inner(id, bucket, path, thumb_path)").eq("city_id", city).not("tip_photos.thumb_path", "is", null)
      .order("title").order("position", { referencedTable: "tip_photos" }).order("created_at", { referencedTable: "tip_photos" }),
    "photos of the tips of a city",
  );
  return tips.flatMap((t) => t.tip_photos.map((p) => ({ id: p.id, tip_id: t.id, tip: t.title, photo: { bucket: p.bucket, path: p.path }, thumb: { bucket: p.bucket, path: p.thumb_path } })));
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

/** The same, large, to be looked at one by one; none that has no address. */
export async function largeTipPhotos(db: Db, city: string) {
  const photos = await tipPhotosOf(db, city);
  const link = await photoLinks(db, photos.map((p) => p.photo));
  return photos.flatMap((p) => {
    const url = link(p.photo);
    return url ? [{ id: p.id, tip: p.tip, url }] : [];
  });
}

// Writes. Each answers with a line for the person, or with what was changed, so that it can be undone: the files that the row
// had before stay until that can no longer be asked for (`dropBefore`).

/** Whose cover it is. */
export type Owner = { of: "city" | "trip"; id: string };
/** What a row says of its cover: a trip has only the two files. */
type Said = Record<string, string | null>;
export type Changed = { before: Said; now: Said };

const FILES = { cover_path: null, cover_thumb_path: null };
const OWNERS = {
  city: {
    table: "cities",
    none: { cover_photo_id: null, ...FILES, cover_credit: null, cover_source_url: null } as Said,
    folder: (id: string) => `covers/${id}/`,
    gone: "Essa cidade não existe mais.",
    failed: "Não consegui guardar a capa. Tente de novo.",
  },
  trip: { table: "trips", none: FILES as Said, folder: (id: string) => `covers/viagens/${id}/`, gone: "Essa viagem não existe mais.", failed: "Não consegui guardar a foto. Tente de novo." },
};

const filesOf = (said: Said): Stored[] => [said.cover_path, said.cover_thumb_path].filter((x): x is string => Boolean(x)).map((path) => ({ bucket: BUCKET, path }));
const same = (a: Said, b: Said) => Object.keys(a).every((column) => a[column] === b[column]);

/** What the row says now; null when there is none, "unread" when that could not be read. */
async function readSaid(db: Db, { of, id }: Owner): Promise<Said | null | "unread"> {
  const { data, error } = await db.from(OWNERS[of].table).select(Object.keys(OWNERS[of].none).join(", ")).eq("id", id).maybeSingle();
  return error ? "unread" : (data as unknown as Said | null);
}

/**
 * Makes the row say `to` of its cover, but only over what was read right before it: of two people at once, the second goes
 * over what the first has just saved, and its file is not left without a row. "unread": nobody knows what it says now.
 */
async function change(db: Db, owner: Owner, to: Said): Promise<Changed | "gone" | "failed" | "unread"> {
  for (let tries = 0; tries < 3; tries++) {
    const before = await readSaid(db, owner);
    if (before === "unread") return "failed";
    if (!before) return "gone";
    const now = { ...before, ...to };
    const { data, error } = await whileSaying(db.from(OWNERS[owner.of].table).update(to).eq("id", owner.id), before).select("id");
    if (data && data.length > 0) return { before, now };
    if (!error) continue;
    console.error("cover update failed", error.code);
    const after = await readSaid(db, owner);
    return after === "unread" ? after : after && same(after, now) ? { before, now } : "failed";
  }
  return "failed";
}

/** The answer of a change as the person hears it. */
const told = (owner: Owner, answer: Awaited<ReturnType<typeof change>>, failed = OWNERS[owner.of].failed) => (typeof answer === "object" ? answer : answer === "gone" ? OWNERS[owner.of].gone : failed);

/** One of the city's own tip photos as its cover. */
export async function chooseCover(db: Db, city: string, photo: string): Promise<Changed | string> {
  if (!(await tipPhotosOf(db, city)).some((p) => p.id === photo)) return "Essa foto não está mais nesta cidade.";
  const owner: Owner = { of: "city", id: city };
  return told(owner, await change(db, owner, { cover_photo_id: photo }));
}

/** A photo made small by the browser as the cover: the files, then the row. `from`: whose it is, when it came from Wikimedia; never for a trip. */
export async function saveCover(db: Db, owner: Owner, copies: { photo: Blob; thumb: Blob }, from: { credit: string; source: string } | null): Promise<Changed | string> {
  const { folder, failed, none } = OWNERS[owner.of];
  if (!(await isJpeg(copies.photo)) || !(await isJpeg(copies.thumb))) return "Esse arquivo não é uma foto que eu consiga guardar.";
  const source = from && sourceOf(from.source);
  const credit = from && from.credit.trim().slice(0, 300);
  if (from && (!source || !credit || owner.of === "trip")) return failed;
  const name = `${folder(owner.id)}${crypto.randomUUID()}`;
  const file = { bucket: BUCKET, path: `${name}.jpg`, thumb_path: `${name}-480.jpg`, mime_type: "image/jpeg", size_bytes: copies.photo.size };
  if (!(await uploadCopies(db, file, copies))) return failed;
  const said = { ...none, cover_path: file.path, cover_thumb_path: file.thumb_path };
  const answer = await change(db, owner, owner.of === "city" ? { ...said, cover_credit: credit, cover_source_url: source } : said);
  // Only when surely no row names them: in doubt they stay.
  if (answer === "gone" || answer === "failed") await removeFiles(db, filesOf(said));
  return told(owner, answer);
}

/** A photo of the album of a trip as the photo of the trip: a copy of its two files, then the row, so that neither of the two goes with the other. */
export async function copyToCover(db: Db, trip: string, from: { path: string; thumb_path: string }): Promise<Changed | string> {
  const owner: Owner = { of: "trip", id: trip };
  const { folder, failed } = OWNERS.trip;
  const name = `${folder(trip)}${crypto.randomUUID()}`;
  const said = { cover_path: `${name}.jpg`, cover_thumb_path: `${name}-320.jpg` };
  for (const [file, to] of [[from.path, said.cover_path], [from.thumb_path, said.cover_thumb_path]]) {
    const { error } = await db.storage.from(BUCKET).copy(file, to);
    if (!error) continue;
    console.error("photo copy failed", error.name);
    await removeFiles(db, filesOf(said));
    return failed;
  }
  const answer = await change(db, owner, said);
  if (answer === "gone" || answer === "failed") await removeFiles(db, filesOf(said));
  return told(owner, answer);
}

/** "Tirar a capa", "Tirar a foto da viagem": only the row. */
export async function clearCover(db: Db, owner: Owner): Promise<Changed | string> {
  return told(owner, await change(db, owner, OWNERS[owner.of].none), `Não consegui tirar a ${owner.of === "city" ? "capa" : "foto"}. Tente de novo.`);
}

/** What the browser sends back of a change, checked: only the columns of a cover, and only files of its own folder. Null when it is not one. */
export function changedOf(owner: Owner, value: unknown): Changed | null {
  const { none, folder } = OWNERS[owner.of];
  const said = (v: unknown): Said | null => {
    if (!v || typeof v !== "object") return null;
    const row = Object.fromEntries(Object.keys(none).map((column) => [column, (v as Said)[column] ?? null]));
    const fine =
      Object.values(row).every((x) => x === null || typeof x === "string") &&
      filesOf(row).every((f) => f.path.startsWith(folder(owner.id)) && !f.path.includes("..")) &&
      (!row.cover_photo_id || isId(row.cover_photo_id)) &&
      (!row.cover_source_url || sourceOf(row.cover_source_url) === row.cover_source_url);
    return fine ? row : null;
  };
  const [before, now] = [said((value as Changed | null)?.before), said((value as Changed | null)?.now)];
  return before && now ? { before, now } : null;
}

/** "Desfazer": what was there before, while the row still says what was saved; then the files that were saved go. Null when it is as it was. */
export async function putCoverBack(db: Db, owner: Owner, { before, now }: Changed): Promise<string | null> {
  const FAILED = "Não consegui desfazer. Tente de novo.";
  const link = await photoLinks(db, filesOf(before));
  if (filesOf(before).some((f) => !link(f))) return "Não consegui desfazer: a foto de antes não está mais guardada.";
  const { data, error } = await whileSaying(db.from(OWNERS[owner.of].table).update(before).eq("id", owner.id), now).select("id");
  if (error) return FAILED;
  if (data.length === 0) return CHANGED_SINCE;
  await dropFiles(db, owner, now);
  return null;
}

/** Removes those files, but for what the row names now; when that cannot be read, they stay. */
async function dropFiles(db: Db, owner: Owner, said: Said) {
  if (filesOf(said).length === 0) return;
  const now = await readSaid(db, owner);
  if (now === "unread") return;
  const named = new Set(now ? filesOf(now).map((f) => f.path) : []);
  const gone = filesOf(said).filter((f) => !named.has(f.path));
  if (gone.length > 0) await removeFiles(db, gone);
}

/** Once a change can no longer be undone: the files that the row had before it. */
export const dropBefore = (db: Db, owner: Owner, { before }: Changed) => dropFiles(db, owner, before);

/** Deletes a city that no stop and no tip uses: the files of its cover first, then the row. False when it is still there. */
export async function deleteCityWithFiles(db: Db, city: string) {
  const [said, stops, tips] = await Promise.all([
    readSaid(db, { of: "city", id: city }),
    db.from("trip_stops").select("id").eq("city_id", city).limit(1),
    db.from("city_tips").select("id").eq("city_id", city).limit(1),
  ]);
  // With the cover unread, deleting now would leave files that no row names.
  if (said === "unread" || stops.error || tips.error || stops.data.length > 0 || tips.data.length > 0) return false;
  if (said) await removeFiles(db, filesOf(said));
  return !(await db.from("cities").delete().eq("id", city)).error;
}

/** Where the files of the album of a trip are (trip-album.ts). */
const ALBUM = (trip: string) => `viagens/${trip}/`;

/** The files of the two folders of a trip, that of its cover and that of its album; null when one cannot be read. */
async function filesOfTrip(db: Db, trip: string): Promise<Stored[] | null> {
  const lists = await Promise.all(
    [OWNERS.trip.folder(trip), ALBUM(trip)].map(async (folder) => {
      const { data } = await db.storage.from(BUCKET).list(folder.slice(0, -1), { limit: 1000 });
      return data?.map((f) => ({ bucket: BUCKET, path: `${folder}${f.name}` })) ?? null;
    }),
  );
  return lists.some((list) => list === null) ? null : lists.flatMap((list) => list!);
}

/**
 * Deletes a trip and every file of its folders, also one that a page closed too soon left there. The folders are read
 * first, and nothing is deleted when they cannot be; the files go once the row is gone, so that none is deleted that a
 * trip still names, and the folders are read again for them, as a photo may have come in between. Its title; null when it
 * was not there, "failed" when it still is.
 */
export async function deleteTripWithFiles(db: Db, trip: string): Promise<{ title: string } | null | "failed"> {
  const before = await filesOfTrip(db, trip);
  if (!before) return "failed";
  const { data, error } = await db.from("trips").delete().eq("id", trip).select("title").maybeSingle();
  if (error) return "failed";
  const files = data ? ((await filesOfTrip(db, trip)) ?? before) : [];
  if (files.length > 0) await removeFiles(db, files);
  return data as { title: string } | null;
}
