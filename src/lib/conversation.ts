import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Channel, MessageData } from "@/lib/ai/agent";
import { CALENDAR } from "@/lib/calendar";
import { DATES } from "@/lib/expiries";
import { EXPORT } from "@/lib/export";
import { fold, formatMoney, methodLabel, monthLabel, monthName, readCategories, signedMoney } from "@/lib/finance";
import { HOUSE_KEYS, type HouseIds, houseLabels, readList, rows } from "@/lib/house";
import { idFrom } from "@/lib/ids";
import { analysisHref, monthHref } from "@/lib/money-views";
import { MONTHLY_HREF } from "@/lib/recurring";
import { type Session, readSession } from "@/lib/session";
import { TIDY } from "@/lib/tidy";
import { formatDate, formatDateTime, localParts, longDay, relativeDay, todayLocal } from "@/lib/time";
import { usChips } from "@/lib/us";
import { type Card, FOUND_MAX, FOUND_SHOWN, type FoundTalks, type LastTalk, OPEN_COOKIE, type Reading, type Shown, type Talk, type TalkPage, readOpenCookie, stillOpen, titleOf } from "@/lib/talk";
import { type About, type Where, aboutOf } from "@/lib/talk-about";
import { isId } from "@/lib/text";
import type { MoneyKind } from "@/lib/vocab";

/** The member's conversations of the app, read for the screen: plain data, which the page and the route handler both send. */

const SIX_HOURS = 6 * 60 * 60 * 1000;
/** The newest messages of a conversation that are shown. */
const MESSAGES = 100;
/** How many conversations the list shows at a time. */
const LISTED = 8;
/** How long an answer may still be on its way: the time limit of the route that sends, and a little more. */
const UNDER_WAY = 75_000;

/** The member's conversation of WhatsApp: the latest one, or a new one when its last message is over six hours old. In the app the person chooses. */
export async function whatsappConversation(session: { supabase: SupabaseClient; userId: string }) {
  const { supabase: db, userId } = session;
  const { data: last } = await db
    .from("conversations")
    .select("id, updated_at")
    .eq("owner_id", userId)
    .eq("channel", "whatsapp")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (last && Date.now() - Date.parse(last.updated_at) <= SIX_HOURS) return last.id as string;
  // The photos of an album come at once: the new conversation has the id that the last one gives it, so they all start the same.
  const id = idFrom(`after ${last?.id ?? userId}`);
  return create(db, { id, owner_id: userId, channel: "whatsapp" });
}

async function create(db: SupabaseClient, row: { id?: string; owner_id: string; channel: Channel; title?: string }) {
  const { data, error } = await db.from("conversations").insert(row).select("id").single();
  if (row.id && error?.code === "23505") return row.id;
  if (error || !data) throw new Error("could not start a conversation");
  return data.id as string;
}

/** Stores what a person said. False when the door's message id was already handled. */
export async function storeMessage(db: SupabaseClient, conversationId: string, content: string, door?: { externalId?: string; data?: Record<string, unknown> }) {
  const { error } = await db.from("messages").insert({ conversation_id: conversationId, role: "user", content, external_id: door?.externalId ?? null, data: door?.data ?? {} });
  if (error?.code === "23505") return false; // messages_external_id_idx: delivered twice
  if (error) throw new Error("could not store the message");
  return true;
}

/** Stores what the assistant answered. `once`: a key for what may be said a single time; false when it was already. */
export async function storeAnswer(db: SupabaseClient, conversationId: string, content: string, data: MessageData, once: string | null = null) {
  const { error } = await db.from("messages").insert({ conversation_id: conversationId, role: "assistant", content, data, external_id: once });
  if (once && error?.code === "23505") return false;
  await db.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId);
  return true;
}

const NAMED = { trip: ["trips", "title"], city: ["cities", "name"], tip: ["city_tips", "title"], place: ["places", "name"], company: ["companies", "name"] } as const;
/** What the page that the browser names is, in words made here, with only the names that the member may read. Null when there is nothing to say of it, or it could not be read. */
export async function readAbout({ supabase: db, timezone }: Session, where: Where | null): Promise<About | null> {
  if (!where) return null;
  const one = async ([table, column]: readonly [string, string], id: string) => {
    const { data, error } = await db.from(table).select(column).eq("id", id).maybeSingle();
    if (error) throw new Error(`${table} failed (${error.code})`);
    return (data as unknown as Record<string, string> | null)?.[column] ?? null;
  };
  try {
    return await aboutOf(where, todayLocal(timezone), {
      categories: () => readCategories(db),
      name: (thing, id) => one(NAMED[thing], id),
      shared: async (id) => (await one(["entries", "visibility"], id)) === "household",
      companyOf: async (id) => {
        const { data, error } = await db.from("entries").select("companies!entries_company(name)").eq("id", id).maybeSingle();
        if (error) throw new Error(`entries failed (${error.code})`);
        return (data?.companies as unknown as { name: string } | null)?.name ?? null;
      },
    });
  } catch (error) {
    console.error("what a conversation is about could not be read", error instanceof Error ? error.message : error);
    return null;
  }
}

/** Starts one of the app, with the message that is about to be stored in it. */
export const startTalk = ({ supabase, userId }: Session, text: string) => create(supabase, { owner_id: userId, channel: "app", title: titleOf(text) });

/** Takes back one that was started for a message that could not be stored: an empty conversation is never kept. */
export async function dropIfEmpty({ supabase: db }: Session, id: string) {
  const { count } = await db.from("messages").select("id", { count: "exact", head: true }).eq("conversation_id", id);
  if (count === 0) await db.from("conversations").delete().eq("id", id);
}

/** Makes a conversation the one used last, as a message is about to be written in it. False: it is not the member's own, or not of the app. */
export async function touchTalk({ supabase, userId }: Session, id: string) {
  const { data, error } = await supabase.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", id).eq("owner_id", userId).eq("channel", "app").select("id");
  if (error) throw new Error("could not find the conversation");
  return data.length > 0;
}

/** The app's conversations that hold something, newest first; `first` is what the person wrote first, for one without a title. */
const talks = <Q extends string>({ supabase, userId }: Session, columns: Q) =>
  supabase
    .from("conversations")
    .select(`id, title, updated_at, first:messages!inner(content), ${columns}`)
    .eq("owner_id", userId)
    .eq("channel", "app")
    .eq("first.role", "user")
    .order("created_at", { referencedTable: "first" })
    .limit(1, { referencedTable: "first" })
    .order("updated_at", { ascending: false });
type Row = { id: string; title: string | null; updated_at: string; first: { content: string }[] };
const named = (title: string | null, first: string | undefined) => titleOf(title || (first ?? "")) || "Conversa";
const nameOf = (c: Row) => named(c.title, c.first[0]?.content);

const isWaiting = (last: { role: string; created_at: string } | null | undefined, at: number) => last?.role === "user" && at - Date.parse(last.created_at) < UNDER_WAY;

/** One conversation of the app, whole; null when the member has no such one. */
async function readTalk(session: Session, id: string): Promise<Talk | null> {
  // Taken before the reads: of two readings, the later one is the truer.
  const at = Date.now();
  const [{ data, error }, { messages, more, last }] = await Promise.all([
    talks(session, "said:messages(count)").in("said.role", ["user", "assistant"]).eq("id", id).maybeSingle(),
    readMessages(session, id),
  ]);
  if (error) throw new Error("could not read the conversation");
  if (!data) return null;
  const c = data as unknown as Row & { said: { count: number }[] };
  // The two reads are apart: a message stored between them is in only one.
  return { id, title: nameOf(c), messages, more, count: Math.max(c.said[0]?.count ?? 0, messages.length), waiting: isWaiting(last, at), at };
}

/** The conversation used last, without its messages. */
async function readLast(session: Session): Promise<LastTalk | null> {
  const at = Date.now();
  const { data, error } = await talks(session, "said:messages(id, role, content, created_at)")
    .in("said.role", ["user", "assistant"])
    .order("created_at", { referencedTable: "said", ascending: false })
    .limit(2, { referencedTable: "said" })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("could not read the last conversation");
  if (!data) return null;
  const c = data as unknown as Row & { said: { id: string; role: string; content: string; created_at: string }[] };
  const answer = c.said.find((m) => m.role === "assistant");
  return { id: c.id, title: nameOf(c), ago: at - Date.parse(c.said[0].created_at), waiting: isWaiting(c.said[0], at), answer: answer ? { id: answer.id, content: answer.content } : null };
}

/** The conversation asked for, or none for null, or the one used last; and what is known of the last. `open` is null too when there is no such one. */
export async function readTalks(session: Session, which: string | null | "ultima"): Promise<Reading> {
  const at = Date.now();
  if (which !== "ultima") {
    const [open, last] = await Promise.all([which ? readTalk(session, which) : null, readLast(session)]);
    return { member: session.userId, timezone: session.timezone, at, open, last };
  }
  const last = await readLast(session);
  return { member: session.userId, timezone: session.timezone, at, open: last && (await readTalk(session, last.id)), last };
}

/** What the panel opens with a page, read once per request: what the device keeps, or else the conversation used last while it is still open. Null without a session. */
export const readOpenTalk = cache(async (): Promise<Reading | null> => {
  const session = await readSession();
  if (!session) return null;
  const kept = readOpenCookie((await cookies()).get(OPEN_COOKIE)?.value, Date.now());
  if (kept) return readTalks(session, kept.id && isId(kept.id) ? kept.id : null);
  const at = Date.now();
  const last = await readLast(session);
  return { member: session.userId, timezone: session.timezone, at, open: last && stillOpen(last.ago) ? await readTalk(session, last.id) : null, last };
});

/** The list of the conversations, some at a time, in one read. `before`: where the last page ended. */
export async function readTalkPage(session: Session, before: string | null): Promise<TalkPage> {
  let query = talks(session, "said:messages(count)").in("said.role", ["user", "assistant"]);
  if (before) query = query.lt("updated_at", before);
  const { data, error } = await query.limit(LISTED + 1);
  if (error) throw new Error("could not read the conversations");
  const all = data as unknown as (Row & { said: { count: number }[] })[];
  const page = all.slice(0, LISTED);
  const when = whenUsed(session.timezone);
  return {
    talks: page.map((c) => ({ id: c.id, title: nameOf(c), ...when(c.updated_at), count: c.said[0]?.count ?? 0 })),
    next: all.length > LISTED ? page[page.length - 1].updated_at : null,
  };
}

/** The day and the time of a line of the list. */
function whenUsed(timezone: string) {
  const today = todayLocal(timezone);
  return (at: string) => {
    const { date, time } = localParts(at, timezone);
    const near = relativeDay(date, today);
    return { day: near === "hoje" || near === "ontem" ? near : formatDate(at, timezone), time };
  };
}

/** The conversations that have the words, in the title or in a message, newest first. What was searched for is never in an error. */
export async function searchTalks(session: Session, words: string): Promise<FoundTalks> {
  const { data, error } = await session.supabase.rpc("talk_search", { p_query: words, p_limit: FOUND_MAX });
  if (error) throw new Error(`could not search the conversations (${error.code})`);
  const found = data as { id: string; title: string | null; first: string; updated_at: string; said: number; hit: string | null; hit_at: string | null }[];
  const when = whenUsed(session.timezone);
  return {
    talks: found.slice(0, FOUND_SHOWN).map((c) => ({ id: c.id, title: named(c.title, c.first), ...when(c.updated_at), count: c.said, piece: c.hit, at: c.hit_at })),
    count: found.length,
  };
}

/** The member's own conversation of the app: no other is ever renamed or deleted. */
const own = ({ userId }: Session, id: string) => ({ id, owner_id: userId, channel: "app" });

/** Gives a conversation the title that a person wrote; an empty one leaves it to its first message. It keeps its place in the list. The title as it is shown, or null when there is no such conversation. */
export async function renameTalk(session: Session, id: string, title: string) {
  const { data, error } = await session.supabase.from("conversations").update({ title: title || null }).match(own(session, id)).select("id");
  if (error) throw new Error("could not rename the conversation");
  if (data.length === 0) return null;
  const { data: now } = await talks(session, "channel").eq("id", id).maybeSingle();
  return now ? nameOf(now as unknown as Row) : named(title, undefined);
}

/**
 * Deletes a conversation with its messages, and nothing that it saved. Not while an answer is on its way: nor when
 * something was written in it since it was looked at, which changes `updated_at` first (`touchTalk`).
 */
export async function deleteTalk(session: Session, id: string): Promise<"deleted" | "waiting" | "gone"> {
  const { supabase: db } = session;
  const at = Date.now();
  const { data: c, error } = await db
    .from("conversations")
    .select("updated_at, said:messages(role, created_at)")
    .match(own(session, id))
    .in("said.role", ["user", "assistant"])
    .order("created_at", { referencedTable: "said", ascending: false })
    .limit(1, { referencedTable: "said" })
    .maybeSingle();
  if (error) throw new Error("could not read the conversation");
  if (!c) return "gone";
  if (isWaiting(c.said[0], at)) return "waiting";
  const { data, error: refused } = await db.from("conversations").delete().match(own(session, id)).eq("updated_at", c.updated_at).select("id");
  if (refused) throw new Error("could not delete the conversation");
  if (data.length > 0) return "deleted";
  const { data: still } = await db.from("conversations").select("id").match(own(session, id)).maybeSingle();
  return still ? "waiting" : "gone";
}

type Message = { id: string; role: "user" | "assistant"; content: string; data: MessageData; created_at: string };

/** The newest messages of a conversation, in the order they were said. `more`: older ones are not shown. */
async function readMessages(session: Session, conversationId: string) {
  const { data, error } = await session.supabase
    .from("messages")
    .select("id, role, content, data, created_at")
    .eq("conversation_id", conversationId)
    .in("role", ["user", "assistant"])
    .order("created_at", { ascending: false })
    .limit(MESSAGES + 1);
  if (error) throw new Error("could not read the conversation");
  const newest = ((data ?? []) as Message[]).slice(0, MESSAGES).reverse();
  return { messages: await shown(session, newest), more: (data ?? []).length > MESSAGES, last: newest.at(-1) ?? null };
}

const HOUSE_UNDONE = {
  completions: "Registro da tarefa desfeito.",
  chores: "Tarefa desfeita.",
  items: "Item desfeito.",
  bought: "Compra desfeita.",
  dates: "Data desfeita.",
};

/** The messages with a card for every thing the assistant did, as it stands now, and the answers' sources. */
async function shown(session: Session, messages: Message[]): Promise<Shown[]> {
  const { supabase: db, timezone: tz } = session;
  const all = (key: keyof MessageData) => [...new Set(messages.flatMap((m) => (Array.isArray(m.data?.[key]) ? (m.data[key] as string[]) : [])))];
  const entryIds = [...new Set([...all("entries"), ...all("sources")])];
  const proposalIds = all("proposals");
  const transactionIds = all("transactions");
  const planIds = all("plans");

  /** What could not be read, by the key of the messages that has it: a card of it says that, and never that it was undone. */
  const unread = new Set<keyof MessageData>();
  const tried = <T, E>(keys: readonly (keyof MessageData)[], otherwise: E, read: Promise<T>) =>
    read.catch((error: unknown): E => {
      console.error("the cards of a conversation could not be read", error);
      for (const key of keys) unread.add(key);
      return otherwise;
    });
  const readReminders = (ids: string[]) => (ids.length ? rows<{ id: string; title: string; due_at: string }>(db.from("reminders").select("id, title, due_at").in("id", ids), "reminders") : Promise.resolve([]));
  const one = <T>(ids: string[], query: () => Parameters<typeof rows>[0], what: string) => (ids.length ? rows<T>(query(), what) : Promise.resolve([]));

  type Paid = { amount: number; occurred_on: string; payment_method: string | null; bank: string | null; categories: { name: string } | null; subcategories: { name: string } | null };
  type Tx = Paid & { id: string; kind: MoneyKind; description: string };
  type Plan = { id: string; description: string; transactions: (Paid & { installment_number: number })[] };
  const PAID = "amount, occurred_on, payment_method, bank, categories(name), subcategories(name)";
  type SavedEntry = { id: string; summary: string | null; occurred_at: string; attachments: { count: number }[] };
  type Proposed = { id: string; payload: { title: string; due_at: string }; status: string; result: { reminder_id?: string } | null };

  const [reminders, house, usChip, list, entries, proposals, transactions, plans] = await Promise.all([
    tried(["reminders"], [], readReminders(all("reminders"))),
    tried(HOUSE_KEYS, null, houseLabels(db, Object.fromEntries(HOUSE_KEYS.map((k) => [k, all(k)])) as HouseIds)),
    tried(["us"], null, usChips(db, messages.flatMap((m) => m.data?.us ?? []))),
    tried(["removed"], [], messages.some((m) => m.data?.removed?.length) ? readList(db) : Promise.resolve([])),
    tried(["entries", "sources"], [], one<SavedEntry>(entryIds, () => db.from("entries").select("id, summary, occurred_at, attachments(count)").in("id", entryIds), "entries")),
    tried(["proposals"], [], one<Proposed>(proposalIds, () => db.from("pending_actions").select("id, payload, status, result").in("id", proposalIds), "proposals")),
    tried(["transactions"], [], one<Tx>(transactionIds, () => db.from("transactions").select(`id, kind, description, ${PAID}`).in("id", transactionIds), "transactions")),
    tried(["plans"], [], one<Plan>(planIds, () => db.from("installment_plans").select(`id, description, transactions(installment_number, ${PAID})`).in("id", planIds), "plans")),
  ]);
  // The reminders that came from a proposal: only the proposal says which.
  const proposed = await tried(["proposals"], [], readReminders(proposals.flatMap((p) => p.result?.reminder_id ?? [])));

  const entryById = new Map(entries.map((e) => [e.id, e]));
  /** How many files a record has: then nothing here deletes it. */
  const filesOf = (id: string) => entryById.get(id)?.attachments[0]?.count ?? 0;
  const reminderById = new Map([...reminders, ...proposed].map((r) => [r.id, r]));
  const proposalById = new Map(proposals.map((p) => [p.id, p]));
  const transactionById = new Map(transactions.map((t) => [t.id, t]));
  const planById = new Map(plans.map((p) => [p.id, p]));

  /** `suggestion`: the one that it came from, which waits again when it is undone. */
  const reminderCard = (id: string, suggestion?: string): Card => {
    const r = reminderById.get(id);
    return r ? { is: "done", text: `Lembrete: ${r.title} · ${formatDateTime(r.due_at, tz)}`, ...(suggestion ? { undo: "suggestion", fields: { id: suggestion } } : { undo: "reminder", fields: { id } }) } : { is: "gone", text: "Lembrete desfeito." };
  };

  /** "Restaurantes, Almoço · Cartão · Aurora". */
  const paidWith = (t: Paid) => [[t.categories?.name ?? "—", t.subcategories?.name].filter(Boolean).join(", "), t.payment_method && methodLabel(t.payment_method), t.bank].filter(Boolean).join(" · ");
  const today = todayLocal(tz);
  /** "hoje, 28 de dezembro". */
  const saidDay = (date: string) => {
    const near = relativeDay(date, today);
    return `${["ontem", "hoje", "amanhã"].includes(near) ? `${near}, ` : ""}${longDay(date, today.slice(0, 4))}`;
  };

  /** The keys of a message with something in them that could be read. */
  const readable = (data: MessageData): MessageData => Object.fromEntries(Object.entries(data ?? {}).filter(([key]) => !unread.has(key as keyof MessageData)));
  const isUnread = (data: MessageData) => [...unread].some((key) => Array.isArray(data?.[key]) && (data[key] as unknown[]).length > 0);

  const cards = (of: Message): Card[] => [
    ...cardsOf({ ...of, data: readable(of.data) }),
    ...(isUnread(of.data) ? [{ is: "gone", text: "Não consegui ler tudo o que esta resposta traz. Recarregue a página." } as const] : []),
  ];
  const cardsOf = (m: Message): Card[] => [
    ...(m.data?.entries ?? []).map((id): Card => {
      const e = entryById.get(id);
      return e
        ? { is: "done", text: `Salvo: ${e.summary ?? "registro"} · ${formatDate(e.occurred_at, tz)}`, href: `/registros?id=${id}`, undo: filesOf(id) > 0 ? null : "entry", fields: { id }, files: filesOf(id) }
        : { is: "gone", text: "Registro desfeito." };
    }),
    ...(m.data?.reminders ?? []).map((id) => reminderCard(id)),
    ...(m.data?.transactions ?? []).map((id): Card => {
      const t = transactionById.get(id);
      if (!t) return { is: "gone", text: "Lançamento desfeito." };
      const amount = Number(t.amount);
      return { is: "done", text: t.description, lines: [paidWith(t), saidDay(t.occurred_on)], amount: t.kind === "income" ? signedMoney(amount) : formatMoney(amount), edit: id, undo: "transaction", fields: { id } };
    }),
    ...(m.data?.plans ?? []).map((id): Card => {
      const p = planById.get(id);
      const rows = [...(p?.transactions ?? [])].sort((a, b) => a.installment_number - b.installment_number);
      const last = rows.at(-1);
      return p && last
        ? { is: "done", text: p.description, lines: [paidWith(last), `${rows.length}x de ${formatMoney(Number(last.amount))}, até ${monthLabel(last.occurred_on.slice(0, 7))}`], undo: "plan", fields: { id } }
        : { is: "gone", text: "Parcelamento desfeito." };
    }),
    ...HOUSE_KEYS.flatMap((key) =>
      (m.data?.[key] ?? []).map((id): Card => {
        const label = house?.[key].get(id);
        return label ? { is: "done", text: label, undo: "house", fields: { key, id } } : { is: "gone", text: HOUSE_UNDONE[key] };
      }),
    ),
    ...(usChip ? (m.data?.us ?? []) : []).map((done, at): Card => {
      const c = usChip!(done);
      return "undone" in c ? { is: "gone", text: c.undone } : { is: "done", text: c.text, href: c.href, undo: "us", fields: { id: m.id, at } };
    }),
    ...(m.data?.removed ?? []).map((item): Card =>
      list.some((i) => fold(i.name) === fold(item.name))
        ? { is: "gone", text: `De volta à lista: ${item.name}` }
        : { is: "done", text: `Tirado da lista: ${item.name}`, undo: "removed", fields: { name: item.name, quantity: item.quantity ?? "" } },
    ),
    ...(m.data?.proposals ?? []).flatMap((id): Card[] => {
      const p = proposalById.get(id);
      if (!p) return [];
      const { payload } = p;
      const created = p.result?.reminder_id;
      if (p.status === "confirmed" && created) return [reminderCard(created, id)];
      if (p.status !== "proposed") return [{ is: "gone", text: `Sugestão dispensada: ${payload.title}` }];
      return [{ is: "ask", id, title: payload.title, when: formatDateTime(payload.due_at, tz) }];
    }),
  ];

  const thisYear = today.slice(0, 4);
  /** The month whose totals an answer was made from, in Finanças, with what they were of. */
  const page = (month: string, asked?: Record<string, string>) => ({ text: `Ver ${month.startsWith(thisYear) ? monthName(month) : monthLabel(month)} em Finanças`, href: monthHref(month, asked) });

  return messages.map((m) => ({
    id: m.id,
    role: m.role,
    content: m.content,
    at: m.created_at,
    about: m.role === "user" ? (m.data?.about ?? null) : null,
    page: m.role !== "assistant" ? null : m.data?.copy ? { text: "Abrir Exportar meus dados", href: EXPORT } : m.data?.calendar ? { text: "Abrir Calendário", href: CALENDAR } : m.data?.tidy ? { text: "Abrir Para arrumar", href: TIDY } : m.data?.year ? { text: `Ver ${m.data.year} na Análise`, href: analysisHref(m.data.year) } : m.data?.month ? page(m.data.month, m.data.asked) : m.data?.prices ? { text: "Ver Compromissos em Finanças", href: MONTHLY_HREF } : m.data?.expiries ? { text: "Ver Datas em Casa", href: DATES } : null,
    cards: m.role === "assistant" ? cards(m) : [],
    sources: (m.role === "assistant" ? (m.data?.sources ?? []) : []).flatMap((id) => {
      const e = entryById.get(id);
      return e ? [{ id, text: `${formatDate(e.occurred_at, tz)} · ${e.summary ?? "registro"}`, files: filesOf(id) }] : [];
    }),
  }));
}
