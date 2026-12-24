import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { FILES_FULL, FILES_PER_ENTRY, type FileKind, fileProblem, notKept, storedKind } from "@/lib/files";
import { type Trimmed, photoLinks } from "@/lib/photos";
import { isId } from "@/lib/text";

/**
 * The files of a record: each is in the private bucket `entry-files`, at `<entry id>/<random id>`, with a row of
 * `attachments`. Everything runs as the member: the Storage policies read `entries` as the person, so the files of a
 * private record are its owner's alone. The browser sends a file straight to Storage, with a link signed here for one
 * path. Never log a name, a path or a link.
 */

type Db = SupabaseClient;
const BUCKET = "entry-files";
const GONE = "Esse registro não existe mais.";

export type FileRow = { id: string; bucket: string; storage_path: string; thumb_path: string | null; file_name: string | null; mime_type: string | null; size_bytes: number | null };
export const FILE_COLUMNS = "id, bucket, storage_path, thumb_path, file_name, mime_type, size_bytes";

/** The files as the page shows them, every link made in one request. */
export async function openFiles(db: Db, files: FileRow[]) {
  const paths = files.flatMap(({ bucket, storage_path, thumb_path }) => [storage_path, thumb_path].flatMap((path) => (path ? [{ bucket, path }] : [])));
  const link = await photoLinks(db, paths);
  return files.map(({ bucket, ...f }) => ({
    ...f,
    url: link({ bucket, path: f.storage_path }),
    thumb: f.thumb_path ? link({ bucket, path: f.thumb_path }) : null,
  }));
}

const thumbPath = (path: string) => path.replace(/\.jpg$/, "-320.jpg");
const pathsOf = (path: string, kind: FileKind) => (kind === "photo" ? [path, thumbPath(path)] : [path]);

/** How many files the record has; null when the member cannot read it, "failed" when it could not be asked. */
async function held(db: Db, entryId: string): Promise<number | null | "failed"> {
  if (!isId(entryId)) return null;
  const { data, error } = await db.from("entries").select("id, attachments(count)").eq("id", entryId).maybeSingle();
  if (error) return "failed";
  return data && ((data.attachments as unknown as { count: number }[])[0]?.count ?? 0);
}

/** Before anything is sent: refuses what is not kept, or answers with the file's path and a link to send it to; of a photo, a second one for its thumbnail. */
export async function startFile(db: Db, entryId: string, file: { name: string; type: string; size: number }): Promise<{ error: string } | { path: string; to: string[] }> {
  const count = await held(db, entryId);
  if (count === null) return { error: GONE };
  if (count === "failed") return { error: notKept(file.name) };
  const kind = storedKind(file.type);
  const problem = fileProblem({ ...file, kind }, count);
  if (problem || !kind) return { error: problem ?? notKept(file.name) };

  const path = `${entryId}/${crypto.randomUUID()}.${kind === "photo" ? "jpg" : "pdf"}`;
  const signed = await Promise.all(pathsOf(path, kind).map((p) => db.storage.from(BUCKET).createSignedUploadUrl(p)));
  const to = signed.flatMap((s) => (s.data ? [s.data.signedUrl] : []));
  return to.length === signed.length ? { path, to } : { error: notKept(file.name) };
}

/** After it was sent: writes the row, with the size and the type that Storage holds. Without a row no file stays. Null when it was saved. */
export async function finishFile(db: Db, entryId: string, path: string, name: string): Promise<string | null> {
  const kind = /\.jpg$/.test(path) ? "photo" : "pdf";
  if (!isId(entryId) || !path.startsWith(`${entryId}/`) || !/^[0-9a-f-]{36}\.(jpg|pdf)$/.test(path.slice(entryId.length + 1))) return notKept(name);
  const bucket = db.storage.from(BUCKET);
  const [main, thumb] = await Promise.all(pathsOf(path, kind).map((p) => bucket.info(p)));
  const count = await held(db, entryId);
  const [type, size] = [main.data?.contentType, main.data?.size];

  let problem: string | null = notKept(name);
  if (type && size && storedKind(type) === kind && typeof count === "number") {
    if (count >= FILES_PER_ENTRY) problem = FILES_FULL;
    else {
      const row: NewRow = { entry_id: entryId, bucket: BUCKET, storage_path: path, thumb_path: thumb?.data ? thumbPath(path) : null, file_name: name.slice(0, 200), mime_type: type, size_bytes: size };
      return (await addRow(db, row, kind)) ? null : problem;
    }
  }
  return (await isNamed(db, path, kind)) ? null : problem;
}

type NewRow = Omit<FileRow, "id"> & { entry_id: string; source?: "whatsapp"; created_at?: string };

/** Writes the row of a file that was sent. When it cannot, no file stays. */
async function addRow(db: Db, row: NewRow, kind: FileKind) {
  const { error } = await db.from("attachments").insert(row);
  if (!error) return true;
  console.error("attachments insert failed", error.code);
  return isNamed(db, row.storage_path, kind);
}

/** A write whose answer was lost may have a row all the same. In doubt the files stay: they go with the record. */
async function isNamed(db: Db, path: string, kind: FileKind) {
  const { data: named, error: unread } = await db.from("attachments").select("id").eq("bucket", BUCKET).eq("storage_path", path).maybeSingle();
  if (named) return true;
  if (!unread) await clear(db, pathsOf(path, kind));
  return false;
}

/**
 * Puts on a record a file that came through WhatsApp, a photo with its thumbnail: the files, then the row. `called`: its
 * name in Storage, made from the id of its message; `name`: what the person sees, null for a photo, which has none; `at`:
 * when it came, which keeps an album in order. When it fails nothing stays.
 */
export async function putFile(db: Db, entryId: string, { called, name, at, blobs }: { called: string; name: string | null; at: number; blobs: Blob[] }): Promise<"saved" | "full" | "failed"> {
  const kind = storedKind(blobs[0]?.type);
  const count = await held(db, entryId);
  if (!kind || typeof count !== "number") return "failed";
  if (count >= FILES_PER_ENTRY) return "full";

  const path = `${entryId}/${called}.${kind === "photo" ? "jpg" : "pdf"}`;
  const paths = pathsOf(path, kind);
  for (const [i, blob] of blobs.entries()) {
    const { error } = await db.storage.from(BUCKET).upload(paths[i], blob, { contentType: blob.type });
    if (!error) continue;
    console.error("entry file not stored", error.name);
    await clear(db, paths);
    return "failed";
  }
  const row: NewRow = {
    entry_id: entryId, bucket: BUCKET, storage_path: path, thumb_path: paths[1] ?? null, file_name: name, mime_type: blobs[0].type, size_bytes: blobs[0].size,
    source: "whatsapp", created_at: new Date(at).toISOString(),
  };
  return (await addRow(db, row, kind)) ? "saved" : "failed";
}

/** How many more files the record takes; null when it could not be asked. */
export async function roomOf(db: Db, entryId: string) {
  const count = await held(db, entryId);
  return typeof count === "number" ? FILES_PER_ENTRY - count : null;
}

/** The files of a record in the order that decides which ten stay. */
export const inOrder = async (db: Db, entryId: string) =>
  (await db.from("attachments").select("id, storage_path, thumb_path, source").eq("entry_id", entryId).order("created_at").order("id")).data ?? [];

/** Two messages may each find room for the last file: of those from WhatsApp, what is beyond the limit goes. */
export async function trimFiles(db: Db, entryId: string): Promise<Trimmed> {
  const files = await inOrder(db, entryId);
  const over = files.slice(FILES_PER_ENTRY).filter((f) => f.source === "whatsapp");
  const left = files.filter((f) => !over.includes(f)).map((f) => f.storage_path);
  if (over.length === 0 || !(await clear(db, over.flatMap((f) => [f.storage_path, f.thumb_path].filter((p): p is string => Boolean(p)))))) return { left, gone: 0 };
  const { data } = await db.from("attachments").delete().in("id", over.map((f) => f.id)).select("id");
  return { left, gone: data?.length ?? 0 };
}

/** Removes the files; false when Storage refused. One that is not there any more is no failure. */
async function clear(db: Db, paths: string[]) {
  const { error } = await db.storage.from(BUCKET).remove(paths);
  if (error) console.error("entry files not removed", error.name);
  return !error;
}

/** Removes one file of a record: from Storage, then its row. */
export async function removeFile(db: Db, id: string) {
  if (!isId(id)) return true;
  const { data, error } = await db.from("attachments").select("storage_path, thumb_path").eq("id", id).maybeSingle();
  if (error) return false;
  if (!data) return true;
  if (!(await clear(db, [data.storage_path, data.thumb_path].filter((p): p is string => Boolean(p))))) return false;
  return !(await db.from("attachments").delete().eq("id", id)).error;
}

// Deleting a record. Its files do not go with the row, and without the record nobody could read or remove them.

/** What is in the folder of a record, some at a time: what a broken upload left there too. Null when it could not be read. */
async function folder(db: Db, entryId: string) {
  const { data, error } = await db.storage.from(BUCKET).list(entryId);
  return error ? null : data.map((f) => `${entryId}/${f.name}`);
}

const deleteRow = async (db: Db, entryId: string) => !(await db.from("entries").delete().eq("id", entryId)).error;

/** The one way to delete a record: everything in its folder, then the row. False when something stayed: then the record does too. */
export async function removeEntry(db: Db, entryId: string): Promise<boolean> {
  if (!isId(entryId)) return false;
  for (let round = 0; round < 10; round++) {
    const files = await folder(db, entryId);
    if (!files) return false;
    if (files.length === 0) return deleteRow(db, entryId);
    if (!(await clear(db, files))) return false;
  }
  return false;
}

/** "Desfazer" on a record: it is deleted only when it has no file, as undoing never deletes one. */
export async function undoRecord(db: Db, entryId: string): Promise<"undone" | "files" | "failed"> {
  if (!isId(entryId)) return "failed";
  const [count, files] = await Promise.all([held(db, entryId), folder(db, entryId)]);
  if (count === "failed" || !files) return "failed";
  if (count || files.length > 0) return "files";
  return (await deleteRow(db, entryId)) ? "undone" : "failed";
}
