import "server-only";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Channel, MessageData } from "@/lib/ai/agent";
import { fold, formatMoney, methodLabel, monthLabel, shortDate } from "@/lib/finance";
import { HOUSE_KEYS, type HouseIds, houseLabels, readList } from "@/lib/house";
import { type Session, readSession } from "@/lib/session";
import { formatDate, formatDateTime, localParts, relativeDay, todayLocal } from "@/lib/time";
import { usChips } from "@/lib/us";
import type { Card, Earlier, Shown, Talk } from "@/lib/talk";

/** The member's conversations of the app, read for the screen: plain data, which the page and the route handler both send. */

const SIX_HOURS = 6 * 60 * 60 * 1000;
/** The newest messages of a conversation that are shown. */
const MESSAGES = 100;
const EARLIER = 8;
/** How long an answer may still be on its way: the time limit of the route that sends, and a little more. */
const UNDER_WAY = 75_000;

/** The member's current conversation on a channel: the latest one, unless its last message is over six hours old. */
export async function currentConversation(session: { supabase: SupabaseClient; userId: string }, create: boolean, channel: Channel = "app") {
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

/** The current conversation, read once per request: null without a session. */
export const readTalk = cache(async (): Promise<Talk | null> => {
  const session = await readSession();
  if (!session) return null;
  // Taken before the reads: of two readings, the later one is the truer.
  const at = Date.now();
  const id = await currentConversation(session, false);
  const { messages, more, last } = id ? await readMessages(session, id) : { messages: [], more: false, last: null };
  return { id, member: session.userId, messages, more, waiting: last?.role === "user" && at - Date.parse(last.created_at) < UNDER_WAY, at };
});

/** The conversations before the current one, newest first, some at a time. `before`: where the last page ended. */
export async function readEarlier(session: Session, before: string | null): Promise<Earlier> {
  const current = await currentConversation(session, false);
  let query = session.supabase.from("conversations").select("id, updated_at").eq("owner_id", session.userId).eq("channel", "app");
  if (current) query = query.neq("id", current);
  if (before) query = query.lt("updated_at", before);
  const { data, error } = await query.order("updated_at", { ascending: false }).limit(EARLIER + 1);
  if (error) throw new Error("could not read the earlier conversations");
  const page = (data ?? []).slice(0, EARLIER);
  const today = todayLocal(session.timezone);
  const read = await Promise.all(
    page.map(async (c) => {
      const { messages, more } = await readMessages(session, c.id);
      const { date, time } = localParts(c.updated_at, session.timezone);
      const near = relativeDay(date, today);
      return { id: c.id as string, day: near === "hoje" || near === "ontem" ? near : formatDate(c.updated_at, session.timezone), time, messages, more };
    }),
  );
  return { conversations: read.filter((c) => c.messages.length > 0), next: (data ?? []).length > EARLIER ? (page[page.length - 1].updated_at as string) : null };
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

  const readReminders = async (ids: string[]) => (ids.length ? ((await db.from("reminders").select("id, title, due_at").in("id", ids)).data ?? []) : []);

  const [reminders, house, usChip, list, entries, proposals, transactions, plans] = await Promise.all([
    readReminders(all("reminders")),
    houseLabels(db, Object.fromEntries(HOUSE_KEYS.map((k) => [k, all(k)])) as HouseIds),
    usChips(db, messages.flatMap((m) => m.data?.us ?? [])),
    messages.some((m) => m.data?.removed?.length) ? readList(db) : [],
    entryIds.length ? db.from("entries").select("id, summary, occurred_at").in("id", entryIds) : { data: [] },
    proposalIds.length ? db.from("pending_actions").select("id, payload, status, result").in("id", proposalIds) : { data: [] },
    transactionIds.length
      ? db.from("transactions").select("id, description, amount, occurred_on, payment_method, categories(name)").in("id", transactionIds)
      : { data: [] },
    planIds.length
      ? db.from("installment_plans").select("id, description, installments, transactions(amount, occurred_on, installment_number)").in("id", planIds)
      : { data: [] },
  ]);
  // The reminders that came from a proposal: only the proposal says which.
  const proposed = await readReminders((proposals.data ?? []).flatMap((p) => (p.result as { reminder_id?: string } | null)?.reminder_id ?? []));

  type Tx = { id: string; description: string; amount: number; occurred_on: string; payment_method: string | null; categories: { name: string } | null };
  type Plan = { id: string; description: string; transactions: { amount: number; occurred_on: string; installment_number: number }[] };
  const entryById = new Map((entries.data ?? []).map((e) => [e.id as string, e]));
  const reminderById = new Map([...reminders, ...proposed].map((r) => [r.id as string, r]));
  const proposalById = new Map((proposals.data ?? []).map((p) => [p.id as string, p]));
  const transactionById = new Map(((transactions.data ?? []) as unknown as Tx[]).map((t) => [t.id, t]));
  const planById = new Map(((plans.data ?? []) as unknown as Plan[]).map((p) => [p.id, p]));

  const reminderCard = (id: string): Card => {
    const r = reminderById.get(id);
    return r ? { is: "done", text: `Lembrete: ${r.title} · ${formatDateTime(r.due_at, tz)}`, undo: "reminder", fields: { id } } : { is: "gone", text: "Lembrete desfeito." };
  };

  const cards = (m: Message): Card[] => [
    ...(m.data?.entries ?? []).map((id): Card => {
      const e = entryById.get(id);
      return e
        ? { is: "done", text: `Salvo: ${e.summary ?? "registro"} · ${formatDate(e.occurred_at, tz)}`, href: `/registros?id=${id}`, undo: "entry", fields: { id } }
        : { is: "gone", text: "Registro desfeito." };
    }),
    ...(m.data?.reminders ?? []).map(reminderCard),
    ...(m.data?.transactions ?? []).map((id): Card => {
      const t = transactionById.get(id);
      if (!t) return { is: "gone", text: "Lançamento desfeito." };
      const parts = [t.description, formatMoney(Number(t.amount)), t.categories?.name ?? "—", t.payment_method && methodLabel(t.payment_method), shortDate(t.occurred_on)];
      return { is: "done", text: `Lançado: ${parts.filter(Boolean).join(" · ")}`, undo: "transaction", fields: { id } };
    }),
    ...(m.data?.plans ?? []).map((id): Card => {
      const p = planById.get(id);
      const rows = [...(p?.transactions ?? [])].sort((a, b) => a.installment_number - b.installment_number);
      const last = rows.at(-1);
      return p && last
        ? { is: "done", text: `Parcelado: ${p.description} · ${rows.length}× ${formatMoney(Number(last.amount))} · até ${monthLabel(last.occurred_on.slice(0, 7))}`, undo: "plan", fields: { id } }
        : { is: "gone", text: "Parcelamento desfeito." };
    }),
    ...HOUSE_KEYS.flatMap((key) =>
      (m.data?.[key] ?? []).map((id): Card => {
        const label = house[key].get(id);
        return label ? { is: "done", text: label, undo: "house", fields: { key, id } } : { is: "gone", text: HOUSE_UNDONE[key] };
      }),
    ),
    ...(m.data?.us ?? []).map((done, at): Card => {
      const c = usChip(done);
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
      const payload = p.payload as { title: string; due_at: string };
      const created = (p.result as { reminder_id?: string } | null)?.reminder_id;
      if (p.status === "confirmed" && created) return [reminderCard(created)];
      if (p.status !== "proposed") return [{ is: "gone", text: `Sugestão dispensada: ${payload.title}` }];
      return [{ is: "ask", id, title: payload.title, when: formatDateTime(payload.due_at, tz) }];
    }),
  ];

  return messages.map((m) => ({
    id: m.id,
    role: m.role,
    content: m.content,
    cards: m.role === "assistant" ? cards(m) : [],
    sources: (m.role === "assistant" ? (m.data?.sources ?? []) : []).flatMap((id) => {
      const e = entryById.get(id);
      return e ? [{ id, text: `${formatDate(e.occurred_at, tz)} · ${e.summary ?? "registro"}` }] : [];
    }),
  }));
}
