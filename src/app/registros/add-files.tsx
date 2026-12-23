"use client";

import { SendFiles, type Sent } from "@/components/send-files";
import { FILES_FULL, FILES_HINT, FILES_PER_ENTRY, FILE_SIDE, MAX_FILE_BYTES, PDF_TYPE, PHOTO_TYPE, fileKind, fileProblem, notSent, wrongFile } from "@/lib/files";
import { shrink } from "@/lib/shrink";
import { finishAttachment, startAttachment } from "./actions";

/** A PDF begins with these letters, after a few bytes at most, whatever its name says. */
const isPdf = async (file: Blob) => (await file.slice(0, 1024).text()).includes("%PDF-");

/** What travels: a photo made small here, with its thumbnail; a PDF as it is. */
async function parts(file: File): Promise<{ type: string; blobs: Blob[] } | { problem: Sent }> {
  const kind = fileKind(file);
  if (kind === "photo") {
    const copies = await shrink(file, { side: FILE_SIDE, most: MAX_FILE_BYTES });
    return copies ? { type: PHOTO_TYPE, blobs: [copies.photo, copies.thumb] } : { problem: "unreadable" };
  }
  const problem = fileProblem({ name: file.name, kind, size: file.size }, 0) ?? ((await isPdf(file)) ? null : wrongFile(file.name));
  return problem ? { problem } : { type: PDF_TYPE, blobs: [file] };
}

/** "Anexar arquivo": each file goes from here straight to Storage, with a link that the server signs, and then on the record. */
export function AddFiles({ entryId, count }: { entryId: string; count: number }) {
  async function send(file: File): Promise<Sent> {
    try {
      const what = await parts(file);
      if ("problem" in what) return what.problem;
      const { type, blobs } = what;
      const start = await startAttachment(entryId, { name: file.name, type, size: blobs[0].size });
      if ("error" in start) return start.error;
      // Whatever became of these, the server looks at what Storage has.
      await Promise.all(start.to.map((url, i) => fetch(url, { method: "PUT", body: blobs[i], headers: { "content-type": type }, credentials: "omit", referrerPolicy: "no-referrer" }).catch(() => null)));
      return await finishAttachment(entryId, start.path, file.name);
    } catch {
      return notSent(file.name);
    }
  }

  return (
    <div className="flex flex-col gap-2 pt-1">
      <SendFiles label="Anexar arquivo" accept="image/*,application/pdf" one="Enviando o arquivo…" room={FILES_PER_ENTRY - count} over={() => FILES_FULL} camera="phone" hint={count >= FILES_PER_ENTRY ? FILES_FULL : FILES_HINT} send={send} />
    </div>
  );
}
