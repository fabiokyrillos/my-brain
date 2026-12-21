import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { rows } from "@/lib/house";
import { LINK_LIFE, isJpeg, removeFiles } from "@/lib/photos";

/**
 * Photos of a tip. A row of `tip_photos` is one of three kinds: new (`city-tip-photos`, with a small copy in
 * `thumb_path`), old with its original in `tip-photos`, or old with only an address in the old app's first project
 * (`legacy_url`). "Reduzir fotos antigas" turns the last two into the first, one at a time.
 * Never log a path, an address or a caption.
 */

type Db = SupabaseClient;
type Where = { bucket: string | null; path: string | null; thumb_path: string | null; legacy_url: string | null };
type Row = Where & { id: string; tip_id: string };
/** For the page: `url` and `thumb` of a new photo; both null when its files cannot be read, or when the photo is `old`. */
export type TipPhoto = { id: string; caption: string | null; bought: boolean; old: boolean; url: string | null; thumb: string | null };

const BUCKET = "city-tip-photos";
const OLD_BUCKET = "tip-photos";
const FAILED = "Não consegui guardar a foto. Tente de novo.";
export const PHOTOS_PER_TIP = 80;

const isOld = (p: Where) => p.bucket !== BUCKET;
const filesOf = (p: Where) => (p.bucket ? [p.path, p.thumb_path].filter((x): x is string => Boolean(x)).map((path) => ({ bucket: p.bucket as string, path })) : []);

/** The photos of the open tip, with the links of all the new ones made in one call. */
export async function readTipPhotos(db: Db, tip: string): Promise<TipPhoto[]> {
  const photos = await rows<Row & { caption: string | null; bought: boolean }>(
    db.from("tip_photos").select("id, tip_id, bucket, path, thumb_path, legacy_url, caption, bought").eq("tip_id", tip).order("position").order("created_at"),
    "tip_photos",
  );
  const paths = photos.filter((p) => !isOld(p)).flatMap(filesOf).map((f) => f.path);
  const { data } = paths.length ? await db.storage.from(BUCKET).createSignedUrls(paths, LINK_LIFE) : { data: [] };
  const links = new Map((data ?? []).map((s) => [s.path, s.error ? null : s.signedUrl]));
  return photos.map((p) => {
    const link = (path: string | null) => (isOld(p) || !path ? null : (links.get(path) ?? null));
    return { id: p.id, caption: p.caption, bought: p.bought, old: isOld(p), url: link(p.path), thumb: link(p.thumb_path) ?? link(p.path) };
  });
}

type Copies = { photo: Blob; thumb: Blob };
type NewFile = { bucket: string; path: string; thumb_path: string; mime_type: string; size_bytes: number };

/** Uploads both files of a photo. Null when either failed: then neither is left. */
async function upload(db: Db, tip: string, { photo, thumb }: Copies): Promise<NewFile | null> {
  const name = `tips/${tip}/${crypto.randomUUID()}`;
  const file = { bucket: BUCKET, path: `${name}.jpg`, thumb_path: `${name}-320.jpg`, mime_type: "image/jpeg", size_bytes: photo.size };
  for (const [path, blob] of [[file.path, photo], [file.thumb_path, thumb]] as const) {
    const { error } = await db.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg" });
    if (!error) continue;
    console.error("tip photo upload failed", error.name);
    await removeFiles(db, filesOf({ ...file, legacy_url: null }));
    return null;
  }
  return file;
}

/**
 * After a write that did not answer well: whether a row names the new file all the same. Only when surely none does are
 * the files removed; in doubt they stay, since a file nobody names does less harm than a row that names nothing.
 */
async function named(db: Db, file: NewFile) {
  const { data, error } = await db.from("tip_photos").select("id").eq("bucket", file.bucket).eq("path", file.path).maybeSingle();
  if (data) return true;
  if (!error) await removeFiles(db, filesOf({ ...file, legacy_url: null }));
  return false;
}

/** Stores one photo already made small by the browser, with its thumbnail. Null when saved. */
export async function addTipPhoto(db: Db, tipId: string, copies: Copies): Promise<string | null> {
  if (!(await isJpeg(copies.photo)) || !(await isJpeg(copies.thumb))) return "Esse arquivo não é uma foto que eu consiga guardar.";
  const { data: tip } = await db.from("city_tips").select("id, tip_photos(position)").eq("id", tipId).maybeSingle();
  if (!tip) return "Essa dica não existe mais.";
  const positions = tip.tip_photos.map((p) => p.position as number);
  if (positions.length >= PHOTOS_PER_TIP) return `São no máximo ${PHOTOS_PER_TIP} fotos por dica.`;
  const file = await upload(db, tip.id, copies);
  if (!file) return FAILED;
  const { error } = await db.from("tip_photos").insert({ tip_id: tip.id, ...file, position: Math.max(0, ...positions) + 1, source: "app" });
  if (!error) return null;
  console.error("tip_photos insert failed", error.code);
  return (await named(db, file)) ? null : FAILED;
}

const WHERE = "id, tip_id, bucket, path, thumb_path, legacy_url";

/** Deletes one photo: its files, then its row. */
export async function deleteTipPhoto(db: Db, id: string) {
  const { data } = await db.from("tip_photos").select(WHERE).eq("id", id).maybeSingle();
  if (!data) return true;
  await removeFiles(db, filesOf(data as Row));
  return !(await db.from("tip_photos").delete().eq("id", id)).error;
}

/** Deletes a tip: the files of its photos first, then the row, which takes the photos' rows with it. Its title when deleted. */
export async function deleteTipWithFiles(db: Db, id: string) {
  const { data, error } = await db.from("tip_photos").select(WHERE).eq("tip_id", id);
  if (error) return null; // deleting now would leave files that no row names
  await removeFiles(db, (data as Row[]).flatMap(filesOf));
  const { data: gone } = await db.from("city_tips").delete().eq("id", id).select("title").maybeSingle();
  return (gone?.title as string | undefined) ?? null;
}

// The photos of the old app.

/** Those still to be made small, and what they weigh; `unknown` are those whose weight is not recorded. */
export async function readOldPhotos(db: Db) {
  const old = await rows<{ id: string; size_bytes: number | null }>(
    db.from("tip_photos").select("id, size_bytes").or(`bucket.eq.${OLD_BUCKET},legacy_url.not.is.null`).order("tip_id").order("position"),
    "old photos",
  );
  return { ids: old.map((p) => p.id), bytes: old.reduce((n, p) => n + (p.size_bytes ?? 0), 0), unknown: old.filter((p) => !p.size_bytes).length };
}

async function readOld(db: Db, id: string) {
  const { data, error } = await db.from("tip_photos").select(WHERE).eq("id", id).maybeSingle();
  if (error) throw new Error("tip photo not read");
  return data && isOld(data as Row) ? (data as Row) : null;
}

/** Where the browser finds an old photo's original; "done" when the photo is no longer an old one. */
export async function originalOf(db: Db, id: string): Promise<{ url: string | null; elsewhere: boolean } | "done"> {
  const p = await readOld(db, id);
  if (!p) return "done";
  if (!p.bucket || !p.path) return { url: p.legacy_url, elsewhere: true };
  const { data } = await db.storage.from(p.bucket).createSignedUrl(p.path, LINK_LIFE);
  return { url: data?.signedUrl ?? null, elsewhere: false };
}

const MAX_ORIGINAL = 12 * 1024 * 1024;

/** The one kind of address the server opens for an old photo: a public file of the old app's bucket, at Supabase. */
function legacyAddress(address: string | null) {
  const url = address && URL.canParse(address) ? new URL(address) : null;
  const fits =
    url?.protocol === "https:" && url.hostname.endsWith(".supabase.co") && !url.port && !url.username && !url.password &&
    url.pathname.startsWith("/storage/v1/object/public/tip-photos/");
  return fits ? url : null;
}

/** The bytes of a photo that the browser could not fetch (CORS): "closed" when the address does not open here either. */
export async function fetchElsewhere(db: Db, id: string): Promise<Uint8Array<ArrayBuffer> | "closed" | "large"> {
  const url = legacyAddress((await readOld(db, id))?.legacy_url ?? null);
  if (!url) return "closed";
  try {
    const res = await fetch(url, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(40_000) });
    if (res.status !== 200 || !res.body) return "closed";
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
      size += chunk.length;
      if (size > MAX_ORIGINAL) return "large"; // leaving the loop cancels the download
      chunks.push(chunk);
    }
    return new Uint8Array(await new Blob(chunks as BlobPart[]).arrayBuffer());
  } catch {
    return "closed";
  }
}

/**
 * Puts the small files in the place of an old photo: uploads them, points the row at them, then removes the old file.
 * A failure in the middle leaves at most a file that no row names.
 */
export async function replaceOldPhoto(db: Db, id: string, copies: Copies): Promise<boolean> {
  if (!(await isJpeg(copies.photo)) || !(await isJpeg(copies.thumb))) return false;
  const old = await readOld(db, id);
  if (!old) return true;
  const file = await upload(db, old.tip_id, copies);
  if (!file) return false;
  // Only a row still as it was read: another run may have replaced this photo in the meantime.
  const update = db.from("tip_photos").update({ ...file, legacy_url: null }).eq("id", id);
  const { data, error } = await (old.path ? update.eq("bucket", old.bucket as string).eq("path", old.path) : update.not("legacy_url", "is", null)).select("id");
  if (error) console.error("tip_photos update failed", error.code);
  if ((error || data.length === 0) && !(await named(db, file))) return false;
  await removeFiles(db, filesOf(old));
  return true;
}

/** Removes the rows of old photos whose address did not open. How many went. */
export async function deleteUnopened(db: Db, ids: string[]) {
  const { data } = await db.from("tip_photos").delete().in("id", ids).is("bucket", null).not("legacy_url", "is", null).select("id");
  return data?.length ?? null;
}
