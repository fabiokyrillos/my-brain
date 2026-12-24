import type { Sent } from "@/components/send-files";
import { FILE_SIDE, MAX_FILE_BYTES, PDF_TYPE, PHOTO_TYPE, fileKind, fileProblem, notSent, wrongFile } from "@/lib/files";
import { shrink } from "@/lib/shrink";
import { finishAttachment, startAttachment } from "./actions";

/** A PDF begins with these letters, after a few bytes at most, whatever its name says. */
const isPdf = async (file: Blob) => (await file.slice(0, 1024).text()).includes("%PDF-");

/** What travels of a file: a photo made small here, with its thumbnail; a PDF as it is. */
export type Parts = { type: string; blobs: Blob[] };

/** Makes ready what was chosen, or says why it is not kept. */
export async function partsOf(file: File): Promise<Parts | { problem: Sent }> {
  const kind = fileKind(file);
  if (kind === "photo") {
    const copies = await shrink(file, { side: FILE_SIDE, most: MAX_FILE_BYTES });
    return copies ? { type: PHOTO_TYPE, blobs: [copies.photo, copies.thumb] } : { problem: "unreadable" };
  }
  // A file that the device cannot open any more is no PDF that could be sent.
  const problem = fileProblem({ name: file.name, kind, size: file.size }, 0) ?? ((await isPdf(file).catch(() => false)) ? null : wrongFile(file.name));
  return problem ? { problem } : { type: PDF_TYPE, blobs: [file] };
}

/** Sends it from here straight to Storage, with a link that the server signs, and puts it on the record. */
export async function sendParts(entryId: string, name: string, { type, blobs }: Parts): Promise<Sent> {
  try {
    const start = await startAttachment(entryId, { name, type, size: blobs[0].size });
    if ("error" in start) return start.error;
    // Whatever became of these, the server looks at what Storage has.
    await Promise.all(start.to.map((url, i) => fetch(url, { method: "PUT", body: blobs[i], headers: { "content-type": type }, credentials: "omit", referrerPolicy: "no-referrer" }).catch(() => null)));
    return await finishAttachment(entryId, start.path, name);
  } catch {
    return notSent(name);
  }
}
