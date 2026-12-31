import "server-only";
import type OpenAI from "openai";
import type { Session } from "@/lib/session";
import { openai } from "./openai";
import { CHAT_MODEL } from "./models";
import { MORNING_QUOTE, systemPrompt } from "./prompt";
import { afterTurn, runTool, tools } from "./tools";
import { settlePdf, withFileWords } from "./sent-files";
import type { SentPdf, Turn } from "./turn";
import { readWorkNames } from "./work-tools";
import { saysWhere } from "@/lib/calendar";
import { saysExport } from "@/lib/export";
import { embedEntry } from "@/lib/data";
import { RECORDS_COMPLETE_UNTIL, readCategories, readCompleteUntil } from "@/lib/finance";
import { type HouseIds, type Removed, isMorningMessage, morningMessageNow, noHouseIds, readChores, readMembers } from "@/lib/house";
import { chipOf } from "@/lib/money-views";
import { type CopyMaker, keepWaiting, readWaiting } from "@/lib/inbox";
import { storeAnswer, storeMessage } from "@/lib/conversation";
import { KEPT_MEANWHILE, PDF_LINE, PHOTO_LINE, WHICH_PLACE, askedOnce, runOf, upTo } from "@/lib/waiting";
import { readTipCategories } from "@/lib/tips";
import { readCities, readTrips } from "@/lib/trips";
import { type UsDone, readPlaces } from "@/lib/us";
import { onScreen } from "@/lib/talk-about";
import { newPeople } from "@/lib/work-said";
import { yearOf } from "@/lib/year-review";

const HISTORY = 10;
/** What is read to find those: the photos of an album and their short answers do not count. */
const READ = 50;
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
  /** On a person's message of the app: the page it was sent from, in the words of `aboutOf`. */
  about?: string;
  /** Items taken off the shopping list. */
  removed?: Removed[];
  /** Moments, visits, places, trips, tips, notes of the board and things of work it changed. */
  us?: UsDone[];
  /** It asked something that a tool of work needs, and saved nothing of it yet. */
  asking?: boolean;
  /** The one whole month (YYYY-MM) whose totals the answer was made from: the way to it in Finanças. */
  month?: string;
  /** What of that month they were of, as an address of "Lançamentos" writes it. */
  asked?: Record<string, string>;
  /** The one year whose review the answer was made from: the way to "Análise" of it, in the place of that of a month. */
  year?: number;
  /** The answer was made from the prices that changed, and from no month or year: the way to "Compromissos". */
  prices?: boolean;
  /** The answer was made from what expires, and from nothing of money: the way to "Datas". */
  expiries?: boolean;
  /** The answer says where the link of the calendar is made: the way to it, before any other. */
  calendar?: boolean;
  /** The answer says where a copy of the data is taken: the way to it, before any other. */
  copy?: boolean;
  /** The answer says how many things ask to be put in order in the transactions: the way to them. */
  tidy?: boolean;
  /** On a person's message: it came with a photo. On an answer: it only says that one more photo is on a visit. */
  photo?: boolean;
  /** On a person's message: it came with a PDF. */
  pdf?: boolean;
} & Partial<HouseIds>;

export type Channel = "app" | "whatsapp";

/** How a message reached the agent, when not typed in the app. */
export type Door = { channel: "whatsapp"; externalId: string; data?: Record<string, unknown>; photo?: { name: string; file: Blob }; pdf?: SentPdf; copiesOf: CopyMaker };

/** The demonstration has no key of the model (docs/DEMO.md), and nothing said there is kept as a note. */
const TALK_OFF = "Na demonstração, a conversa fica desligada.";
export const PHOTO_LOST = "Não consegui guardar a foto agora. Mande de novo daqui a pouco.";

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

function looksLikeQuestion(text: string) {
  return /\?\s*$/.test(text) || /^(o que|oq|quando|quem|onde|como|qual|quais|quanto|quantos|quantas|por ?que|cad[eê]|lista|liste|mostra|mostre)\b/i.test(text.trim());
}

/**
 * One message from the person, for the conversation it is given: store it, run the model with tools until it answers, store the answer.
 * `about`: the page of the app that it was sent from, in words that the server made.
 * Returns the reply, or null when the door's message id was already handled.
 */
export async function handleMessage(session: Session, text: string, conversationId: string, door?: Door, about: string | null = null): Promise<string | null> {
  const db = session.supabase;
  const channel: Channel = door?.channel ?? "app";

  if (!(await storeMessage(db, conversationId, text, door ?? { data: about ? { about } : {} }))) return null;
  // The photo waits first, so that it is not lost whatever happens to the answer.
  if (door?.photo && !(await keepWaiting(db, session.userId, door.photo.name, door.photo.file))) {
    await storeAnswer(db, conversationId, PHOTO_LOST, { failed: true });
    return PHOTO_LOST;
  }

  const turn: Turn = {
    db,
    userId: session.userId,
    timezone: session.timezone,
    channel,
    rawText: text,
    conversationId,
    about,
    saved: [],
    reminders: [],
    proposals: [],
    found: new Set(),
    completed: [],
    transactions: [],
    plans: [],
    categories: [],
    completeUntil: RECORDS_COMPLETE_UNTIL,
    totalled: [],
    years: [],
    prices: false,
    expiries: false,
    tidy: false,
    expiring: [],
    house: noHouseIds(),
    removed: [],
    chores: [],
    members: [],
    us: [],
    asking: false,
    workReminder: false,
    meetingRefused: false,
    newPeople: [],
    places: [],
    trips: [],
    cities: [],
    tipCategories: [],
    photos: door ? { own: door.photo?.name ?? null, copiesOf: door.copiesOf, held: [], visit: false, onRecord: null } : null,
    pdf: door?.pdf ?? null,
    files: [],
  };

  let reply: string;
  let sources: string[] = [];
  let failed = false;
  try {
    if (process.env.NEXT_PUBLIC_DEMO === "1" && !openai()) reply = TALK_OFF;
    else ({ reply, sources } = await runModel(session, turn, conversationId, door?.externalId ?? null));
  } catch (error) {
    console.error("agent failed", error);
    failed = true;
    reply = await fallback(turn, text);
  }
  await settlePdf(turn, failed);
  reply = withFileWords(reply, turn.files);
  if (turn.newPeople.length > 0) reply += `\n\n${newPeople(turn.newPeople)}`;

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
    ...(!failed && channel === "app" ? (saysExport(reply) ? { copy: true } : saysWhere(reply) ? { calendar: true } : turn.tidy ? { tidy: true } : yearOf(turn.years) ?? chipOf(turn.totalled) ?? (turn.prices ? { prices: true } : turn.expiries ? { expiries: true } : null)) : null),
    ...(failed ? { failed: true } : {}),
    ...(turn.asking && !failed ? { asking: true } : {}),
  };
  // A photo whose caption told of no visit, or of one not recorded yet, waits; the question is one for the whole album.
  const run = door?.photo && !turn.photos?.onRecord && (await stillWaiting(db, session.userId, door.photo.name));
  if (run) {
    const asking = `${reply}\n\n${reply.endsWith("?") ? KEPT_MEANWHILE : WHICH_PLACE}`;
    if (await storeAnswer(db, conversationId, asking, data, askedOnce(run))) return asking;
  }
  await storeAnswer(db, conversationId, reply, data);
  return reply;
}

/** The run of photos that this one belongs to, when it is still waiting. */
async function stillWaiting(db: Session["supabase"], userId: string, name: string) {
  const waiting = await readWaiting(db, userId).catch(() => []);
  const photo = waiting.find((w) => w.name === name);
  return photo && runOf(photo, waiting);
}

type Said = { role: string; content: string; data: MessageData | null; external_id: string | null };
/** The latest messages, oldest first: an album counts as one photo, or it would push out what the conversation is about. */
function latest(newestFirst: Said[]) {
  const bare = (m?: Said) => m?.role === "user" && m.content === PHOTO_LINE;
  const said = newestFirst.filter((m) => !(m.role === "assistant" && m.data?.photo)).reverse();
  return said.filter((m, i) => !(bare(m) && bare(said[i - 1]))).slice(-HISTORY);
}

/**
 * Titles of the chores a morning message announced that are still late or due today: the message the person quotes,
 * or else the latest one of the last 36 hours, however far back it is in the conversation. Null when there is no such
 * message, or no chore could be read: only an empty list means that all of them are done.
 * RLS leaves only the member's own messages to find.
 */
async function announcedChores(turn: Turn, pending: Turn["chores"], quoted?: string) {
  if (turn.chores.length === 0) return null;
  const { data } = await turn.db
    .from("messages")
    .select("content, data, created_at")
    .not("data->announced_chores->>0", "is", null) // a message with dates only announced no chore
    .order("created_at", { ascending: false })
    .limit(30);
  const message =
    (quoted && data?.find((m) => m.content.startsWith(quoted))) ||
    data?.find((m) => Date.now() - Date.parse(m.created_at) <= ANNOUNCED_FOR);
  if (!message) return null;
  const ids = (message.data as MessageData).announced_chores ?? [];
  return pending.filter((c) => ids.includes(c.chore_id)).map((c) => c.title);
}

async function runModel(session: Session, turn: Turn, conversationId: string, own: string | null) {
  const ai = openai();
  if (!ai) throw new Error("OPENAI_API_KEY is not set");

  const { data: read } = await session.supabase
    .from("messages")
    .select("role, content, data, external_id")
    .eq("conversation_id", conversationId)
    .in("role", ["user", "assistant"])
    .order("created_at", { ascending: false })
    .limit(READ);
  const said = (read ?? []) as Said[];
  const recent = latest(own ? upTo(said, own) : said);
  let work: string | null;
  [turn.categories, turn.completeUntil, turn.chores, turn.members, turn.places, turn.trips, turn.cities, turn.tipCategories, work] = await Promise.all([
    // Only for the tool descriptions: the handlers read again, so a failure here does not stop the turn.
    readCategories(session.supabase).catch(() => []),
    readCompleteUntil(session.supabase).then((until) => until ?? RECORDS_COMPLETE_UNTIL),
    readChores(session.supabase).catch(() => []),
    readMembers(session.supabase).catch(() => []),
    readPlaces(session.supabase).catch(() => []),
    readTrips(session.supabase).catch(() => []),
    readCities(session.supabase).catch(() => []),
    readTipCategories(session.supabase).catch(() => []),
    readWorkNames(turn).catch(() => null),
  ]);
  const pending = turn.chores.filter((c) => c.status !== "ahead");
  const quotes = recent.map((m) => m.data?.quoted).reverse();
  const announced =
    turn.channel === "whatsapp" ? await announcedChores(turn, pending, quotes.find((q) => q && isMorningMessage(q))) : null;
  const photosWait = turn.photos ? await readWaiting(turn.db, turn.userId).then((w) => w.length > 0, () => null) : null;
  const input: OpenAI.Responses.ResponseInputItem[] = recent
    .map((m) => {
      const quoted = m.data?.quoted;
      let content = m.content;
      if (m.role === "user" && m.data?.photo && content !== PHOTO_LINE) content = `${PHOTO_LINE}\n${content}`;
      if (m.role === "user" && m.data?.pdf && content !== PDF_LINE) content = `${PDF_LINE}\n${content}`;
      // The morning message lists chores that may be done by now: the model reads only the ones still to be done.
      if (m.role === "user" && m.data?.about && turn.channel === "app") content = `${onScreen(m.data.about)}\n${content}`;
      if (quoted) content = `${isMorningMessage(quoted) ? MORNING_QUOTE : `[Em resposta a: "${quoted}"]`}\n${content}`;
      else if (m.role === "assistant" && isMorningMessage(content) && turn.chores.length > 0)
        content = morningMessageNow(content, pending.map((c) => c.title));
      return { role: m.role as "user" | "assistant", content };
    });

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const response = await ai.responses.create({
      model: CHAT_MODEL,
      instructions: systemPrompt(session.displayName, session.timezone, turn.channel, announced, photosWait, work),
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
    : turn.pdf
      ? "Não consegui falar com o assistente agora. Guardei sua nota como está." // one with a file is not undone
      : "Não consegui falar com o assistente agora. Guardei sua nota como está; responda \"desfazer\" para apagá-la.";
}
