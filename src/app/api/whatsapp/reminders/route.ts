import { currentConversation } from "@/lib/ai/agent";
import { systemClient } from "@/lib/supabase/system";
import { spokenWhen } from "@/lib/time";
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

/** Called by n8n every five minutes: announces each due reminder once, to each of its recipients. */
export async function POST(request: Request) {
  if (!authorized(request)) return new Response(null, { status: 401 });

  const db = systemClient();
  const { data, error } = await db.rpc("claim_due_reminders", { p_limit: 20 });
  if (error) {
    console.error("claim_due_reminders failed", error.message);
    return answer();
  }

  const send: Send[] = [];
  for (const r of (data ?? []) as Due[]) {
    const text = announcement(r);
    send.push({ to: r.phone, text });
    // Kept in the member's WhatsApp conversation, so that a later "feito" has its context.
    try {
      const conversationId = await currentConversation({ supabase: db, userId: r.member_id }, true, "whatsapp");
      await db
        .from("messages")
        .insert({ conversation_id: conversationId, role: "assistant", content: text, data: { announced: [r.reminder_id] } });
      await db.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId);
    } catch (e) {
      console.error("could not store the announcement", e instanceof Error ? e.message : e);
    }
  }
  return answer(send);
}
