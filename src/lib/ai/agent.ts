import "server-only";
import type OpenAI from "openai";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Session } from "@/lib/session";
import { openai } from "./openai";
import { CHAT_MODEL } from "./models";
import { systemPrompt } from "./prompt";
import { afterTurn, runTool, tools } from "./tools";
import type { Turn } from "./turn";
import { embedEntry } from "@/lib/data";
import { readCategories } from "@/lib/finance";
import { type HouseIds, type Removed, noHouseIds, readChores, readMembers } from "@/lib/house";
import { type UsDone, readPlaces } from "@/lib/us";

const SIX_HOURS = 6 * 60 * 60 * 1000;
const HISTORY = 10;
const ANNOUNCED_FOR = 36 * 60 * 60 * 1000;
const MAX_ROUNDS = 6;

/** What an assistant message carries in `messages.data`. */
export type MessageData = {
  entries?: string[];
  reminders?: string[];
  proposals?: string[];
  sources?: string[];
  completed?: string[];
  /** Single transactions and instalment plans the turn created, each with its own "Desfazer". */
  transactions?: string[];
  plans?: string[];
  failed?: boolean;
  /** Set by undo_last: what this message created was removed. */
  undone?: boolean;
  /** A reminder announced on WhatsApp by the reminders endpoint. */
  announced?: string[];
  /** The chores a morning message announced. */
  announced_chores?: string[];
  /** On a person's message: the text of the message it answers (a WhatsApp reply). */
  quoted?: string;
  /** Items taken off the shopping list. */
  removed?: Removed[];
  /** Moments, visits and places it changed. */
  us?: UsDone[];
} & Partial<HouseIds>;

export type Channel = "app" | "whatsapp";

/** How a message reached the agent, when not typed in the app. */
export type Door = { channel: "whatsapp"; externalId: string; data?: Record<string, unknown> };

const ANSWER_FORMAT = {
  type: "json_schema",
  name: "answer",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["reply", "sources"],
    properties: { reply: { type: "string" }, sources: { type: "array", items: { type: "string" } } },
  },
} as const;

/** The member's current conversation on a channel: the latest one, unless its last message is over six hours old. */
export async function currentConversation(
  session: { supabase: SupabaseClient; userId: string },
  create: boolean,
  channel: Channel = "app",
) {
  const { supabase: db, userId } = session;
  const { data: last } = await db
    .from("conversations")
    .select("id, updated_at")
    .eq("owner_id", userId)
    .eq("channel", channel)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (last && Date.now() - Date.parse(last.updated_at) <= SIX_HOURS) return last.id as string;
  if (!create) return null;
  const { data, error } = await db
    .from("conversations")
    .insert({ owner_id: userId, channel })
    .select("id")
    .single();
  if (error || !data) throw new Error("could not start a conversation");
  return data.id as string;
}

function looksLikeQuestion(text: string) {
  return /\?\s*$/.test(text) || /^(o que|oq|quando|quem|onde|como|qual|quais|quanto|quantos|quantas|por ?que|cad[eê]|lista|liste|mostra|mostre)\b/i.test(text.trim());
}

/**
 * One message from the person: store it, run the model with tools until it answers, store the answer.
 * Returns the reply, or null when the door's message id was already handled.
 */
export async function handleMessage(session: Session, text: string, door?: Door): Promise<string | null> {
  const db = session.supabase;
  const channel: Channel = door?.channel ?? "app";
  const conversationId = await currentConversation(session, true, channel);
  if (!conversationId) throw new Error("no conversation");

  const { error: userError } = await db.from("messages").insert({
    conversation_id: conversationId,
    role: "user",
    content: text,
    external_id: door?.externalId ?? null,
    data: door?.data ?? {},
  });
  if (userError?.code === "23505") return null; // messages_external_id_idx: delivered twice
  if (userError) throw new Error("could not store the message");

  const turn: Turn = {
    db,
    userId: session.userId,
    timezone: session.timezone,
    channel,
    rawText: text,
    conversationId,
    saved: [],
    reminders: [],
    proposals: [],
    found: new Set(),
    completed: [],
    transactions: [],
    plans: [],
    categories: [],
    house: noHouseIds(),
    removed: [],
    chores: [],
    members: [],
    us: [],
    places: [],
  };

  let reply: string;
  let sources: string[] = [];
  let failed = false;
  try {
    ({ reply, sources } = await runModel(session, turn, conversationId));
  } catch (error) {
    console.error("agent failed", error);
    failed = true;
    reply = await fallback(turn, text);
  }

  try {
    await afterTurn(turn);
  } catch (error) {
    console.error("embedding backfill failed", error);
  }

  const data: MessageData = {
    entries: turn.saved,
    reminders: turn.reminders,
    proposals: turn.proposals,
    completed: turn.completed,
    transactions: turn.transactions,
    plans: turn.plans,
    ...turn.house,
    removed: turn.removed,
    us: turn.us,
    sources: sources.filter((id) => turn.found.has(id)),
    ...(failed ? { failed: true } : {}),
  };
  await db.from("messages").insert({ conversation_id: conversationId, role: "assistant", content: reply, data });
  await db.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId);
  return reply;
}

/**
 * Titles of the chores the member's latest morning message announced that are still late or due today, however far
 * back that message is in the conversation. RLS leaves only the member's own messages to find.
 */
async function announcedChores(turn: Turn) {
  const { data } = await turn.db
    .from("messages")
    .select("data")
    .not("data->announced_chores->>0", "is", null) // a message with dates only announced no chore
    .gte("created_at", new Date(Date.now() - ANNOUNCED_FOR).toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const ids = (data?.data as MessageData | undefined)?.announced_chores ?? [];
  return turn.chores.filter((c) => c.status !== "ahead" && ids.includes(c.chore_id)).map((c) => c.title);
}

async function runModel(session: Session, turn: Turn, conversationId: string) {
  const ai = openai();
  if (!ai) throw new Error("OPENAI_API_KEY is not set");

  const { data: recent } = await session.supabase
    .from("messages")
    .select("role, content, data")
    .eq("conversation_id", conversationId)
    .in("role", ["user", "assistant"])
    .order("created_at", { ascending: false })
    .limit(HISTORY);
  [turn.categories, turn.chores, turn.members, turn.places] = await Promise.all([
    readCategories(session.supabase),
    // Only for the tool descriptions: the handlers read again, so a failure here does not stop the turn.
    readChores(session.supabase).catch(() => []),
    readMembers(session.supabase).catch(() => []),
    readPlaces(session.supabase).catch(() => []),
  ]);
  const announced = turn.channel === "whatsapp" ? await announcedChores(turn) : [];
  const input: OpenAI.Responses.ResponseInputItem[] = (recent ?? [])
    .reverse()
    .map((m) => {
      const quoted = (m.data as MessageData | null)?.quoted;
      return {
        role: m.role as "user" | "assistant",
        content: quoted ? `[Em resposta a: "${quoted}"]\n${m.content}` : (m.content as string),
      };
    });

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const response = await ai.responses.create({
      model: CHAT_MODEL,
      instructions: systemPrompt(session.displayName, session.timezone, turn.channel, announced),
      input,
      tools: tools(turn),
      text: { format: ANSWER_FORMAT },
      reasoning: { effort: "low" },
      store: false,
      include: ["reasoning.encrypted_content"],
    });

    const calls = response.output.filter(
      (item): item is OpenAI.Responses.ResponseFunctionToolCall => item.type === "function_call",
    );
    if (calls.length === 0) return parseAnswer(response.output_text);

    input.push(...(response.output as OpenAI.Responses.ResponseInputItem[]));
    for (const call of calls) {
      const result = await runTool(turn, call.name, call.arguments);
      input.push({ type: "function_call_output", call_id: call.call_id, output: JSON.stringify(result) });
    }
  }
  throw new Error("the model did not answer within the round limit");
}

function parseAnswer(text: string): { reply: string; sources: string[] } {
  try {
    const parsed = JSON.parse(text) as { reply?: unknown; sources?: unknown };
    const reply = typeof parsed.reply === "string" && parsed.reply.trim() ? parsed.reply.trim() : "Pronto.";
    const sources = Array.isArray(parsed.sources) ? parsed.sources.filter((s): s is string => typeof s === "string") : [];
    return { reply, sources };
  } catch {
    return { reply: text.trim() || "Pronto.", sources: [] };
  }
}

/** Without the model: a statement is still saved as typed (no embedding, a plain summary); nothing is lost. */
async function fallback(turn: Turn, text: string) {
  const done = [turn.saved, turn.reminders, turn.transactions, turn.plans, turn.removed, turn.us, ...Object.values(turn.house)];
  if (done.some((list) => list.length > 0)) {
    return turn.channel === "app"
      ? "O assistente parou no meio do caminho. O que aparece abaixo já foi salvo; tente de novo o resto daqui a pouco."
      : "O assistente parou no meio do caminho. Parte já foi salva (veja no app); tente de novo o resto daqui a pouco.";
  }
  if (looksLikeQuestion(text)) {
    return "Não consegui falar com o assistente agora, então não pude buscar a resposta. Tente de novo em instantes; você também pode procurar em Registros no app.";
  }
  const summary = text.replace(/\s+/g, " ").trim().slice(0, 140);
  const { data } = await turn.db
    .from("entries")
    .insert({ owner_id: turn.userId, source: turn.channel, kind: "note", raw_text: text, summary })
    .select("id")
    .single();
  if (!data) return "Não consegui falar com o assistente nem salvar a nota. Sua mensagem ficou guardada nesta conversa.";
  turn.saved.push(data.id);
  await embedEntry(turn.db, data.id, summary, text).catch(() => false);
  return turn.channel === "app"
    ? "Não consegui falar com o assistente agora. Guardei sua nota como está; você pode ajustar tipo e área em Registros."
    : "Não consegui falar com o assistente agora. Guardei sua nota como está; responda \"desfazer\" para apagá-la.";
}
