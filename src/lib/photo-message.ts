import "server-only";
import { type Door, PHOTO_LOST } from "@/lib/ai/agent";
import { recordOfPdf } from "@/lib/ai/sent-files";
import type { SentPdf } from "@/lib/ai/turn";
import { storeAnswer, storeMessage } from "@/lib/conversation";
import { FILE_LOST, filesOver } from "@/lib/files";
import { captionedRecords, joinRecord, joinVisit, keepWaiting, readWaiting, recentVisits, whereIs } from "@/lib/inbox";
import type { Session } from "@/lib/session";
import { PDF_LINE, PHOTO_LINE, RECENT, VISIT_IS_FULL, WHICH_PLACE, askedOnce, pairPhoto } from "@/lib/waiting";

/** The pauses between the looks for what a photo is of: ten seconds in all. */
const PAUSES = [1000, 1500, 2000, 2500, 3000];

/**
 * A photo sent on its own: it joins the visit just told on WhatsApp, or the record that the caption of its album stated, or
 * waits, without the model. Returns the answer, or null when there is nothing to say: the message was already handled, or
 * another of its album asked.
 */
export async function handlePhoto({ supabase: db, userId }: Session, conversationId: string, door: Door, photo: { name: string; file: Blob }): Promise<string | null> {
  if (!(await storeMessage(db, conversationId, PHOTO_LINE, door))) return null;
  const say = async (reply: string) => {
    await storeAnswer(db, conversationId, reply, { photo: true });
    return reply;
  };
  if (!(await keepWaiting(db, userId, photo.name, photo.file))) return say(PHOTO_LOST);

  let failed = false;
  for (const pause of [...PAUSES, null]) {
    const waiting = await readWaiting(db, userId);
    const here = waiting.find((w) => w.name === photo.name);
    if (here) {
      const [visits, records] = failed ? [[], []] : await Promise.all([recentVisits(db, userId, here.at - RECENT), captionedRecords(db, userId, here.at - RECENT)]);
      const step = pairPhoto({ photo: here, visits, records, waiting, again: pause !== null });
      if (step.do === "ask") return (await storeAnswer(db, conversationId, WHICH_PLACE, {}, askedOnce(step.run))) ? WHICH_PLACE : null;
      if (step.do === "join" && "record" in step) {
        const done = await joinRecord(db, userId, step.record, [here], door.copiesOf);
        if (done.full > 0) return say(filesOver(done.full));
        if (done.failed > 0) return say(FILE_LOST);
      } else if (step.do === "join") {
        const done = await joinVisit(db, userId, step.visit, [here], door.copiesOf);
        if (done.full > 0) return say(VISIT_IS_FULL);
        failed = done.failed > 0;
      }
    }
    // It may have been taken by the message that told the visit or the record, which is putting it there now.
    const where = await whereIs(db, photo.name);
    if (where) return say(where);
    if (pause) await new Promise((done) => setTimeout(done, pause));
  }
  return null;
}

/** A PDF sent on its own: a record of its own at once, without the model. Null when the message was already handled. */
export async function handlePdf({ supabase: db, userId }: Session, conversationId: string, door: Door, pdf: SentPdf): Promise<string | null> {
  if (!(await storeMessage(db, conversationId, PDF_LINE, door))) return null;
  const { said, id } = await recordOfPdf(db, userId, pdf, "");
  await storeAnswer(db, conversationId, said, id ? { entries: [id] } : { failed: true });
  return said;
}
