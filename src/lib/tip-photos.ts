import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { rows } from "@/lib/house";
import { LINK_LIFE, filesOf, isJpeg, isNamed, removeFiles, replaceFiles, uploadCopies } from "@/lib/photos";
import { PHOTOS_PER_TIP } from "@/lib/tip-form";

/**
 * Photos of a tip. A row of `tip_photos` is one of three kinds: new (`city-tip-photos`, with a small copy in
 * `thumb_path`), old with its original in `tip-photos`, or old with only an address in the old app's first project
 * (`legacy_url`). "Reduzir fotos antigas" turns the last two into the first, one at a time.
 * Never log a path, an address or a caption.
 */

type Db = SupabaseClient;
type Where = { bucket: string | null; path: string | null; thumb_path: string | null; legacy_url: string | null };
type Row = Where & { id: string; tip_id: string };
/** For the page: `url` and `thumb` of a new photo, each null when its file cannot be read; both null when the photo is `old`. */
export type TipPhoto = { id: string; caption: string | null; bought: boolean; old: boolean; url: string | null; thumb: string | null };

const BUCKET = "city-tip-photos";
const OLD_BUCKET = "tip-photos";
const FAILED = "Não consegui guardar a foto. Tente de novo.";

const isOld = (p: Where) => p.bucket !== BUCKET;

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
    return { id: p.id, caption: p.caption, bought: p.bought, old: isOld(p), url: link(p.path), thumb: link(p.thumb_path) };
  });
}

type Copies = { photo: Blob; thumb: Blob };
const newRow = (tip: string, photo: Blob) => {
  const name = `tips/${tip}/${crypto.randomUUID()}`;
  return { bucket: BUCKET, path: `${name}.jpg`, thumb_path: `${name}-320.jpg`, mime_type: "image/jpeg", size_bytes: photo.size };
};

/** Stores one photo already made small by the browser, with its thumbnail. Null when saved. */
export async function addTipPhoto(db: Db, tipId: string, copies: Copies): Promise<string | null> {
  if (!(await isJpeg(copies.photo)) || !(await isJpeg(copies.thumb))) return "Esse arquivo não é uma foto que eu consiga guardar.";
  const { data: tip, error: unread } = await db.from("city_tips").select("id, tip_photos(position)").eq("id", tipId).maybeSingle();
  if (unread) return FAILED;
  if (!tip) return "Essa dica não existe mais.";
  const positions = tip.tip_photos.map((p) => p.position as number);
  if (positions.length >= PHOTOS_PER_TIP) return `São no máximo ${PHOTOS_PER_TIP} fotos por dica.`;
  const file = newRow(tip.id, copies.photo);
  if (!(await uploadCopies(db, file, copies))) return FAILED;
  const { error } = await db.from("tip_photos").insert({ tip_id: tip.id, ...file, position: Math.max(0, ...positions) + 1, source: "app" });
  if (!error) return null;
  console.error("tip_photos insert failed", error.code);
  return (await isNamed(db, "tip_photos", file)) ? null : FAILED;
}

const WHERE = "id, tip_id, bucket, path, thumb_path, legacy_url";

/** Deletes one photo: its files, then its row. */
export async function deleteTipPhoto(db: Db, id: string) {
  const { data, error } = await db.from("tip_photos").select(WHERE).eq("id", id).maybeSingle();
  if (error) return false;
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

/** The small files take the place of an old photo (`replaceFiles`). */
export async function replaceOldPhoto(db: Db, id: string, copies: Copies): Promise<boolean> {
  if (!(await isJpeg(copies.photo)) || !(await isJpeg(copies.thumb))) return false;
  const old = await readOld(db, id);
  return !old || (await replaceFiles(db, "tip_photos", old, newRow(old.tip_id, copies.photo), copies)) !== "failed";
}

/** Removes the rows of old photos whose address did not open. How many went. */
export async function deleteUnopened(db: Db, ids: string[]) {
  const { data } = await db.from("tip_photos").delete().in("id", ids).is("bucket", null).not("legacy_url", "is", null).select("id");
  return data?.length ?? null;
}
