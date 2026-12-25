import { after } from "next/server";
import type { MessageData } from "@/lib/ai/agent";
import { whatsappConversation } from "@/lib/conversation";
import { type Notice, morningMessage } from "@/lib/house";
import { dropOld } from "@/lib/inbox";
import { doorMembers, openMemberSession, systemClient } from "@/lib/supabase/system";
import { isFirstOfMorning, spokenWhen } from "@/lib/time";
import { type Week, weekMessage } from "@/lib/week";
import { answer, authorized, type Send } from "@/lib/whatsapp";

export const maxDuration = 60;

type Due = {
  reminder_id: string;
  title: string;
  notes: string | null;
  due_at: string;
  visibility: string;
  member_id: string;
  phone: string;
  timezone: string;
};

/** A row of `claim_weekly_summaries`: whose week is to be told now, and which. */
type WeekDue = { member_id: string; display_name: string; phone: string; timezone: string; week_start: string };

/** How long a week may take: what was claimed before it waits in the same answer, and must reach n8n. */
const WEEK_WAITS = 20_000;

/** The announcement, written for the member in their time zone. */
function announcement(r: Due) {
  const when = spokenWhen(r.due_at, r.timezone);
  return [
    `Lembrete: *${r.title}*`,
    r.notes,
    `Quando: ${when.relative}, ${when.date}, às ${when.time}.`,
    r.visibility === "household" ? "(Lembrete da casa)" : null,
    `Responda "feito" quando concluir.`,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Keeps an announcement in the member's WhatsApp conversation, so that a later "feito" has its context. False when it is not there. */
async function store(db: ReturnType<typeof systemClient>, memberId: string, content: string, data: MessageData) {
  try {
    const conversationId = await whatsappConversation({ supabase: db, userId: memberId });
    const { error } = await db.from("messages").insert({ conversation_id: conversationId, role: "assistant", content, data });
    await db.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId);
    return !error;
  } catch (e) {
    console.error("could not store the announcement", e instanceof Error ? e.message : e);
    return false;
  }
}

/**
 * The week of one member, read as that member: what they may read is decided by the database, never here. Kept in their
 * conversation before it is sent. When it cannot be read or kept they get nothing this week, and nobody else waits.
 */
async function tellWeek(db: ReturnType<typeof systemClient>, m: WeekDue): Promise<Send[]> {
  // Where it stands, which is all that the log says: an error may quote what is of the member.
  let at = "sign-in";
  let late = false;
  const told = async () => {
    const session = await openMemberSession({ id: m.member_id, display_name: m.display_name, phone: m.phone, timezone: m.timezone });
    let text: string;
    try {
      at = "read";
      const { data, error } = await session.supabase.rpc("weekly_summary", { p_week_start: m.week_start });
      if (error) at = `read ${error.code}`;
      text = weekMessage(data as Week, m.timezone); // no answer, no words: it throws
    } finally {
      await session.close();
    }
    if (late) return [];
    at = "store";
    return (await store(db, m.member_id, text, {})) ? [{ to: m.phone, text }] : null;
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const waited = new Promise<null>((done) => {
    timer = setTimeout(() => {
      late = true;
      done(null);
    }, WEEK_WAITS);
  });
  const send = await Promise.race([told().catch(() => null), waited]);
  clearTimeout(timer);
  if (!send) console.error("a week was not told:", at, late ? "too late" : "failed");
  return send ?? [];
}

/** Removes the photos that waited a day for their visit. As a member, like everything on photos: any of them may. */
async function tidyInbox() {
  try {
    const [member] = await doorMembers();
    if (!member) return;
    const session = await openMemberSession(member);
    try {
      await dropOld(session.supabase, Date.now());
    } finally {
      await session.close();
    }
  } catch (e) {
    console.error("old waiting photos not removed", e instanceof Error ? e.message : e);
  }
}

/**
 * Called by n8n every five minutes: announces each due reminder once, to each of its recipients, and, from the
 * morning on, what fell due in the house, in one message to each member; on Sunday evening, the week that starts the
 * next day. A claim is not retried.
 */
export async function POST(request: Request) {
  if (!authorized(request)) return new Response(null, { status: 401 });

  // Once a day, and once the answer is out: what was claimed is not sent again, so nothing may hold it.
  if (isFirstOfMorning(new Date())) after(tidyInbox);
  const db = systemClient();
  const { data, error } = await db.rpc("claim_due_reminders", { p_limit: 20 });
  if (error) console.error("claim_due_reminders failed", error.message);

  const send: Send[] = [];
  for (const r of (data ?? []) as Due[]) {
    const text = announcement(r);
    send.push({ to: r.phone, text });
    await store(db, r.member_id, text, { announced: [r.reminder_id] });
  }

  const house = await db.rpc("claim_house_notices");
  if (house.error) console.error("claim_house_notices failed", house.error.message);
  const notices = (house.data ?? []) as Notice[];
  for (const memberId of new Set(notices.map((n) => n.member_id))) {
    const mine = notices.filter((n) => n.member_id === memberId);
    const text = morningMessage(mine);
    send.push({ to: mine[0].phone, text });
    await store(db, memberId, text, {
      announced_chores: mine.filter((n) => n.notice === "chore_due").map((n) => n.item_id),
    });
  }

  const weeks = await db.rpc("claim_weekly_summaries");
  if (weeks.error) console.error("claim_weekly_summaries failed", weeks.error.code);
  send.push(...(await Promise.all(((weeks.data ?? []) as WeekDue[]).map((m) => tellWeek(db, m)))).flat());
  return answer(send);
}
