import "server-only";
import { type Door, PHOTO_LOST } from "@/lib/ai/agent";
import { storeAnswer, storeMessage } from "@/lib/conversation";
import { dropWaiting, joinVisit, keepWaiting, recentVisits, whereIs } from "@/lib/inbox";
import type { Session } from "@/lib/session";
import { PHOTO_LINE, RECENT, SAY_THE_PLACE, VISIT_IS_FULL, oneMore } from "@/lib/waiting";

/**
 * A photo sent on its own: it joins the visit just told on WhatsApp, without the model. Returns the answer, or null when
 * the message was already handled.
 */
export async function handlePhoto({ supabase: db, userId }: Session, conversationId: string, door: Door, photo: { name: string; file: Blob }): Promise<string | null> {
  if (!(await storeMessage(db, conversationId, PHOTO_LINE, door))) return null;
  const at = Date.now();
  const say = async (reply: string) => {
    await storeAnswer(db, conversationId, reply, { photo: true });
    return reply;
  };
  if (!(await keepWaiting(db, userId, photo.name, photo.file))) return say(PHOTO_LOST);

  const [visit] = await recentVisits(db, userId, at - RECENT);
  if (visit) {
    const { full } = await joinVisit(db, userId, visit.id, [{ name: photo.name, at }], door.thumbOf);
    if (full > 0) return say(VISIT_IS_FULL);
  }
  const where = await whereIs(db, photo.name);
  if (where) return say(oneMore(where.place, where.count));
  await dropWaiting(db, userId, photo.name);
  return say(visit ? PHOTO_LOST : SAY_THE_PLACE);
}
