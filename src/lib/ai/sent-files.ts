import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { embedEntry } from "@/lib/data";
import { putFile, removeEntry } from "@/lib/entry-files";
import { FILE_LOST, SAVED_WITHOUT_IT, filesOver, heldFiles, keptAlone, titleOfFile, withFiles } from "@/lib/files";
import { captionedPhotos, joinRecord, readWaiting, whereIs } from "@/lib/inbox";
import { RECENT, photosForRecord, whereTo } from "@/lib/waiting";
import type { SentPdf, Turn } from "./turn";

/**
 * The files that come with a message of WhatsApp, once it is known what the message became. `whereTo` says where each
 * goes; here it is done. A failure is told and never thrown: what was saved stays. Never log a name or a path.
 */

type Put = { kept: number; over: number; failed: number };

/**
 * Puts on a record just saved the files that are of it. `said`: the person says that the photos that wait are of it, which
 * counts only when the message brought no photo. What the tool tells the model of them.
 */
export async function filesOn(turn: Turn, entryId: string, said: boolean) {
  const done: Put = { kept: 0, over: 0, failed: 0 };
  const became = { visit: turn.photos?.visit ?? false, record: turn.saved[0] ?? null };
  const isOf = (is: "photo" | "pdf") => {
    const goes = whereTo({ is, ...became });
    return goes.to === "record" && goes.id === entryId;
  };
  try {
    if (turn.pdf && isOf("pdf")) add(done, await putPdf(turn, entryId));
    if (turn.photos?.own ? isOf("photo") : said) add(done, await putPhotos(turn, entryId, said));
  } catch (error) {
    console.error("files not put on the record", error instanceof Error ? error.message : error);
    done.failed++;
  }
  // The photos may have gone somewhere else, or have waited for too long.
  if (said && !turn.photos?.own && turn.files.length === 0 && done.kept + done.over + done.failed === 0) return { no_photo: "No photo is waiting, so the entry has no file: say so." };
  return filesSaid(turn, done);
}

const add = (to: Put, more: Put) => {
  for (const key of ["kept", "over", "failed"] as const) to[key] += more[key];
};

async function putPdf(turn: Turn, entryId: string): Promise<Put> {
  const pdf = turn.pdf;
  turn.pdf = null;
  const put = pdf ? await putFile(turn.db, entryId, { called: pdf.called, name: pdf.name, at: Date.now(), blobs: [pdf.file] }) : null;
  return { kept: Number(put === "saved"), over: Number(put === "full"), failed: Number(put === "failed") };
}

async function putPhotos(turn: Turn, entryId: string, said: boolean): Promise<Put> {
  const { photos } = turn;
  if (!photos) return { kept: 0, over: 0, failed: 0 };
  const { own } = photos;
  const names: string[] = [];
  if (own) photos.onRecord = { id: entryId, names };
  const now = Date.now();
  const [waiting, captioned] = await Promise.all([readWaiting(turn.db, turn.userId), captionedPhotos(turn.db, now - RECENT)]);
  const mine = photosForRecord(waiting, { own, said, captioned, now });
  // The message of another photo of the album may have taken it already.
  const elsewhere = own && !mine.some((w) => w.name === own) ? await whereIs(turn.db, own) : null;
  if (elsewhere) turn.files.push({ words: elsewhere, sentence: elsewhere });
  const { joined, full, failed } = await joinRecord(turn.db, turn.userId, entryId, mine, photos.copiesOf);
  names.push(...joined);
  return { kept: joined.length, over: full, failed };
}

/** The words of a tool about the files of a record; the answer has them too, whatever the model writes. */
function filesSaid(turn: Turn, { kept, over, failed }: Put) {
  const same = (words: string) => ({ words, sentence: words });
  if (kept > 0) turn.files.push({ words: withFiles(kept), sentence: heldFiles(kept) });
  if (over > 0) turn.files.push(same(filesOver(over)));
  if (failed > 0) turn.files.push(same(SAVED_WITHOUT_IT));
  return {
    ...(kept > 0 ? { files: withFiles(kept) } : {}),
    ...(over > 0 ? { files_not_kept: filesOver(over) } : {}),
    ...(failed > 0 ? { file_failed: SAVED_WITHOUT_IT } : {}),
  };
}

/** Once the model has answered, or failed to (`unread`): a PDF that is on no record yet goes where it goes. */
export async function settlePdf(turn: Turn, unread: boolean) {
  if (!turn.pdf) return;
  const goes = whereTo({ is: "pdf", visit: false, record: turn.saved[0] ?? null, unread });
  if (goes.to === "record") {
    filesSaid(turn, await putPdf(turn, goes.id).catch(() => ({ kept: 0, over: 0, failed: 1 })));
    return;
  }
  const { said, id } = await recordOfPdf(turn.db, turn.userId, turn.pdf, turn.rawText);
  turn.pdf = null;
  if (id) turn.saved.push(id);
  turn.files.push({ words: said, sentence: said });
}

/** The answer with what it left out of the files. */
export const withFileWords = (reply: string, files: Turn["files"]) => [reply, ...files.filter((f) => !reply.includes(f.words)).map((f) => f.sentence)].join("\n\n");

/**
 * A record made only of a PDF: private, with what the person wrote, or else the name of the file. No call to the chat
 * model. What to say, and the record's id; none when it could not be made with its file, and then nothing stays.
 */
export async function recordOfPdf(db: SupabaseClient, ownerId: string, pdf: SentPdf, text: string): Promise<{ said: string; id: string | null }> {
  const summary = titleOfFile(pdf.name);
  const rawText = text || pdf.name;
  const { data, error } = await db.from("entries").insert({ owner_id: ownerId, visibility: "private", source: "whatsapp", kind: "note", raw_text: rawText, summary }).select("id").single();
  if (error || !data) {
    console.error("record of a file not saved", error?.code);
    return { said: FILE_LOST, id: null };
  }
  const put = await putFile(db, data.id, { called: pdf.called, name: pdf.name, at: Date.now(), blobs: [pdf.file] }).catch(() => "failed");
  if (put !== "saved") return (await removeEntry(db, data.id).catch(() => false)) ? { said: FILE_LOST, id: null } : { said: SAVED_WITHOUT_IT, id: data.id };
  await embedEntry(db, data.id, summary, rawText).catch(() => false);
  return { said: keptAlone(summary), id: data.id };
}
