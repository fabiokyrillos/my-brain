import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { counted, fold } from "./text.ts";
import { CHANGED_SINCE } from "./put-off.ts";
import { DEFAULT_TIMEZONE, addDays, isDate, todayLocal } from "./time.ts";
import { DATE_KINDS, isCardInstalment, type DateKind } from "./vocab.ts";

/**
 * The house: chores, the shopping list and the dates that matter, shared by /lar, Hoje, the agent's tools and the
 * morning message. Days late, days left, turns and counts come from the SQL functions of migrations 20261221153034 and
 * 20261222170947; code only puts them in words, tested in house.test.ts. No secret here: every read goes through the
 * caller's client.
 */

type Db = SupabaseClient;
export type Source = "app" | "whatsapp";

export type Chore = {
  chore_id: string;
  title: string;
  every_days: number;
  next_due_on: string;
  days_until: number;
  status: "late" | "today" | "ahead";
  last_done_on: string | null;
  last_done_by: string | null;
  times_done: number;
  is_active: boolean;
};

/** Whose turn a chore is, and why: set on the chore, always the same member lately, or the one who did not do the last. */
export type ChoreTurn = { chore_id: string; member_id: string; display_name: string; basis: "assigned" | "usual" | "turn" };

/** How many chores a member did in a period; no member: the completions without an author. */
export type Share = { member_id: string | null; display_name: string | null; done: number };
export type ChoreShare = Share & { chore_id: string; title: string };

export type HouseDate = {
  date_id: string;
  title: string;
  kind: DateKind;
  is_yearly: boolean;
  event_date: string;
  next_on: string;
  days_until: number;
  notify_days_before: number;
  /** The year of `event_date` is the real one. */
  year_known: boolean;
  /** The age, or how many years, on the next occurrence. */
  turning: number | null;
};

export type HouseMember = { id: string; display_name: string };

/** The household's day, the one the SQL functions use. */
export const houseToday = () => todayLocal(DEFAULT_TIMEZONE);

export async function rows<T>(query: PromiseLike<{ data: unknown; error: { message: string } | null }>, what: string) {
  const { data, error } = await query;
  if (error) throw new Error(`${what} failed: ${error.message}`);
  return (data ?? []) as T[];
}

export const readChores = (db: Db, includeInactive = false) =>
  rows<Chore>(db.rpc("chores_overview", { p_include_inactive: includeInactive }), "chores_overview");
/** Whose turn each active chore is, by the chore's id; a chore with too little history has none. */
export const readTurns = async (db: Db) => new Map((await rows<ChoreTurn>(db.rpc("chores_turns"), "chores_turns")).map((t) => [t.chore_id, t]));
export const readDivision = (db: Db, days: number) => rows<Share>(db.rpc("chores_division", { p_days: days }), "chores_division");
export const readDivisionByChore = (db: Db, days: number) =>
  rows<ChoreShare>(db.rpc("chores_division_by_chore", { p_days: days }), "chores_division_by_chore");
/** The member who always does each chore, by the chore's id, for the forms: null when the two take turns. */
export const readOwners = async (db: Db) =>
  new Map((await rows<{ id: string; assigned_to: string | null }>(db.from("chores").select("id, assigned_to"), "chore owners")).map((c) => [c.id, c.assigned_to]));
/** The same for Hoje, with what the member `by` did on a day, in the one read. `id`: of the completion, which is what is undone. */
export async function readOwnersAndDone(db: Db, by: string, day: string) {
  const all = await rows<{ id: string; title: string; assigned_to: string | null; chore_completions: { id: string }[] }>(
    db.from("chores").select("id, title, assigned_to, chore_completions(id)").eq("chore_completions.done_on", day).eq("chore_completions.done_by", by),
    "chore owners",
  );
  return { owners: new Map(all.map((c) => [c.id, c.assigned_to])), done: all.flatMap((c) => c.chore_completions.map(({ id }) => ({ id, title: c.title }))) };
}
export const readDates = (db: Db) => rows<HouseDate>(db.rpc("dates_overview"), "dates_overview");
export const readMembers = cache((db: Db) =>
  rows<HouseMember>(db.from("members").select("id, display_name").order("display_name"), "members"),
);
/** The shopping list, oldest first. */
export const readList = (db: Db) =>
  rows<{ id: string; name: string; quantity: string | null }>(
    db.from("shopping_items").select("id, name, quantity").is("bought_at", null).order("added_at"),
    "shopping list",
  );

// Words. Every number below was counted by a SQL function.

const days = (n: number) => (n === 1 ? "1 dia" : `${n} dias`);

/** "5 de jan.", or "5 de janeiro" with `month` long; the year appears when it is not this one. */
export function dayText(date: string, month: "short" | "long" = "short", year = date.slice(0, 4) !== houseToday().slice(0, 4)) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month,
    ...(year ? { year: "numeric" } : {}),
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
}

export const everyText = (n: number) => (n === 1 ? "todo dia" : `a cada ${n} dias`);

export function choreState(n: number) {
  return n < 0 ? `atrasada há ${days(-n)}` : n === 0 ? "vence hoje" : `em ${days(n)}`;
}

/** Whose turn it is, in words; nothing when the database has no answer. */
export function turnText(t: Pick<ChoreTurn, "basis" | "display_name"> | undefined) {
  if (!t) return null;
  return `${{ assigned: "com", usual: "costuma ser", turn: "vez de" }[t.basis]} ${t.display_name}`;
}

/** "7 tarefas", "1 tarefa", "nenhuma". */
export const doneText = (n: number) => (n === 0 ? "nenhuma" : counted(n, "tarefa", "tarefas"));

/** The narrowest part of the bar, in pixels: one chore among hundreds is still seen. */
const LEAST = 8;

/**
 * The parts of the bar that divides the chores, one for each count, in the same order: `share`, in hundredths of the bar,
 * is the room it grows into, and `least` the pixels it never goes under. A count of zero has no part.
 */
export function barParts(counts: number[]) {
  const all = counts.reduce((a, b) => a + b, 0);
  return counts.map((n) => (n > 0 ? { share: (100 * n) / all, least: LEAST } : null));
}

/** "2 de dez., Ana"; null when it was never done. */
export const lastTime = (c: Chore) =>
  c.last_done_on ? [dayText(c.last_done_on), c.last_done_by].filter(Boolean).join(", ") : null;

export function daysLeft(n: number) {
  return n < 0 ? "passou" : n === 0 ? "hoje" : n === 1 ? "falta 1 dia" : `faltam ${n} dias`;
}

/** The age that a birthday brings ("faz 8 anos"), or how many years any other date completes ("8 anos"); nothing when the database has none. */
export function ageText(d: Pick<HouseDate, "kind" | "turning">) {
  if (d.turning === null) return null;
  return `${d.kind === "birthday" ? "faz " : ""}${counted(d.turning, "ano", "anos")}`;
}

/** The next day of a date, in words; a date that happens once shows its year. */
export const dateText = (d: Pick<HouseDate, "next_on" | "is_yearly">) => dayText(d.next_on, "long", !d.is_yearly);

// Writes. Each returns what the person should read when nothing was saved.

type Refused = { error: string };
/** What was saved, as the row has it. A save is undone only while the row still says this: `since`, sent back with what was there before. */
export type Row = Record<string, string | number | boolean | null>;
type Kept = { id: string; now: Row };

type Asking<T> = { eq(column: string, value: string | number | boolean): T; is(column: string, value: null): T };
/** Only the row that still says all of this. */
export const whileSaying = <T extends Asking<T>>(query: T, row: Row) => Object.entries(row).reduce((q, [column, value]) => (value === null ? q.is(column, null) : q.eq(column, value)), query);

const realDate = (v: unknown): v is string => isDate(v) && addDays(v, 0) === v;

/** Creates a chore, or edits the one with `id`. `assignedTo`: who always does it, null when the two take turns; left out, it stays as it is. Titles are unique: the conversation finds a chore by its title. */
export async function saveChore(
  db: Db,
  c: { id?: string; title: string; everyDays: number; nextDueOn: string; isActive: boolean; assignedTo?: string | null },
  since?: Row,
): Promise<Kept | Refused> {
  const title = c.title.trim().slice(0, 120);
  if (!title) return { error: "Escreva o nome da tarefa." };
  if (!Number.isInteger(c.everyDays) || c.everyDays < 1 || c.everyDays > 730) return { error: "O intervalo vai de 1 a 730 dias." };
  if (!realDate(c.nextDueOn)) return { error: "Escolha a data." };
  if (isCardInstalment(title)) return { error: "Parcela e fatura de cartão não viram tarefa." };
  const same = (await readChores(db, true)).find((x) => fold(x.title) === fold(title) && x.chore_id !== c.id);
  if (same) return { error: `Já existe a tarefa "${same.title}"${same.is_active ? "" : " (inativa)"}.` };

  const row = { title, every_days: c.everyDays, next_due_on: c.nextDueOn, is_active: c.isActive, ...(c.assignedTo === undefined ? {} : { assigned_to: c.assignedTo }) };
  const query = c.id ? whileSaying(db.from("chores").update(row).eq("id", c.id), since ?? {}) : db.from("chores").insert(row);
  const { data, error } = await query.select("id").maybeSingle();
  if (since && !error && !data) return { error: CHANGED_SINCE };
  return error || !data ? { error: "Não consegui salvar a tarefa." } : { id: data.id as string, now: row };
}

/** Creates a date, or edits the one with `id`. `yearKnown` counts only for a date that comes back every year. */
export async function saveDate(
  db: Db,
  d: { id?: string; title: string; date: string; isYearly: boolean; kind: DateKind; notifyDays: number; yearKnown: boolean },
  since?: Row,
): Promise<Kept | Refused> {
  const title = d.title.trim().slice(0, 120);
  if (!title) return { error: "Escreva o nome da data." };
  if (!realDate(d.date)) return { error: "Essa data não existe no calendário." };
  if (!Number.isInteger(d.notifyDays) || d.notifyDays < 0 || d.notifyDays > 60) return { error: "O aviso vai de 0 a 60 dias antes." };
  if (isCardInstalment(title)) return { error: "Parcela e fatura de cartão não viram data." };
  const same = (await readDates(db)).find((x) => fold(x.title) === fold(title) && x.date_id !== d.id);
  if (same) return { error: `Já existe a data "${same.title}", em ${dateText(same)}.` };

  const row = { title, event_date: d.date, is_yearly: d.isYearly, kind: d.kind, notify_days_before: d.notifyDays, year_known: d.isYearly && d.yearKnown };
  const query = d.id ? whileSaying(db.from("important_dates").update(row).eq("id", d.id), since ?? {}) : db.from("important_dates").insert(row);
  const { data, error } = await query.select("id").maybeSingle();
  if (since && !error && !data) return { error: CHANGED_SINCE };
  return error || !data ? { error: "Não consegui salvar a data." } : { id: data.id as string, now: row };
}

export type Done = { completion_id: string; title: string; done_on: string; next_due_on: string };

/** `complete_chore`: today and the caller unless given. Null when refused (a day to come, a chore that is gone). */
export async function completeChore(db: Db, id: string, source: Source, by: string | null = null, on: string | null = null) {
  const { data, error } = await db.rpc("complete_chore", { p_chore_id: id, p_done_on: on, p_done_by: by, p_source: source });
  if (error) console.error("complete_chore failed", error.message);
  return ((data ?? []) as Done[])[0] ?? null;
}

/** `before`: the quantity that one already on the list had. */
export type Listed = { item_id: string; name: string; quantity: string | null; already_listed: boolean; before?: string | null };

/** `shopping_add`, after finding an open item that differs only in accents ("cafe", "café"). */
export async function addItem(db: Db, name: string, quantity: string | null, source: Source): Promise<Listed | null> {
  const open = (await readList(db)).find((i) => fold(i.name) === fold(name));
  const { data, error } = await db.rpc("shopping_add", {
    p_name: open?.name ?? name.trim().slice(0, 120),
    p_quantity: quantity?.trim().slice(0, 60) || null,
    p_source: source,
  });
  if (error) console.error("shopping_add failed", error.message);
  const listed = ((data ?? []) as Listed[])[0];
  if (!listed) return null;
  // Put there by the other person between the two: what it had is not known, and nothing is said to have changed.
  return listed.already_listed ? { ...listed, before: open ? open.quantity : listed.quantity } : listed;
}

/** Changes the name and the quantity of an item that is still on the list. */
export async function saveItem(db: Db, i: { id: string; name: string; quantity: string }, since?: Row): Promise<Kept | Refused> {
  const name = i.name.trim().slice(0, 120);
  if (!name) return { error: "Escreva o item." };
  const same = (await readList(db)).find((x) => fold(x.name) === fold(name) && x.id !== i.id);
  if (same) return { error: `${same.name} já está na lista${same.quantity ? ` (${same.quantity})` : ""}.` };
  const row = { name, quantity: i.quantity.trim().slice(0, 60) || null };
  const { data, error } = await whileSaying(db.from("shopping_items").update(row).eq("id", i.id).is("bought_at", null), since ?? {}).select("id").maybeSingle();
  if (error) return { error: "Não consegui salvar o item. Tente de novo." };
  return data ? { id: data.id as string, now: row } : { error: since ? CHANGED_SINCE : "Esse item não está mais na lista." };
}

/** Puts a bought item back on the list; refused when one with its name is already there. */
export async function unbuy(db: Db, id: string): Promise<{ title: string } | Refused | null> {
  const { data: item } = await db.from("shopping_items").select("name").eq("id", id).not("bought_at", "is", null).maybeSingle();
  if (!item) return null;
  const { error } = await db.from("shopping_items").update({ bought_at: null, bought_by: null }).eq("id", id);
  if (error?.code === "23505") return { error: `${item.name} já está na lista.` }; // shopping_items_open_idx
  return error ? { error: "Não consegui devolver o item à lista." } : { title: item.name as string };
}

// What a turn of the assistant did in the house, kept in `messages.data`, and its undo.

/** Completions, chores created, items added, items marked as bought, dates created: ids. */
export const HOUSE_KEYS = ["completions", "chores", "items", "bought", "dates"] as const;
export type HouseKey = (typeof HOUSE_KEYS)[number];
export type HouseIds = Record<HouseKey, string[]>;
/** An item taken off the list has no row left: its undo puts it back through `shopping_add`. */
export type Removed = { name: string; quantity: string | null };
export const noHouseIds = (): HouseIds => ({ completions: [], chores: [], items: [], bought: [], dates: [] });

/** Undoes one thing. Its name when undone, null when it was already gone. */
export async function undoHouse(db: Db, key: HouseKey, id: string): Promise<{ title: string } | Refused | null> {
  if (key === "bought") return unbuy(db, id);
  if (key === "completions") {
    const { data } = await db.rpc("undo_chore_completion", { p_completion_id: id });
    const chore = (data as { title: string; next_due_on: string }[] | null)?.[0];
    return chore ? { title: `${chore.title} (vencimento: ${dayText(chore.next_due_on)})` } : null;
  }
  const query =
    key === "items"
      ? db.from("shopping_items").delete().eq("id", id).select("title:name")
      : db.from(key === "chores" ? "chores" : "important_dates").delete().eq("id", id).select("title");
  const { data } = await query.maybeSingle();
  return data as { title: string } | null;
}

/** The text of the chip shown under a reply, by id; an id with no text was undone. */
export async function houseLabels(db: Db, ids: HouseIds) {
  const pick = async <T>(table: string, columns: string, list: string[]) =>
    list.length ? rows<T & { id: string }>(db.from(table).select(columns).in("id", list), table) : [];
  const [completions, chores, items, dates] = await Promise.all([
    pick<{ done_on: string; chores: { title: string }; members: { display_name: string } | null }>(
      "chore_completions",
      "id, done_on, chores(title), members(display_name)",
      ids.completions,
    ),
    pick<{ title: string; every_days: number }>("chores", "id, title, every_days", ids.chores),
    pick<{ name: string; quantity: string | null; bought_at: string | null }>(
      "shopping_items",
      "id, name, quantity, bought_at",
      [...ids.items, ...ids.bought],
    ),
    pick<{ title: string; event_date: string; is_yearly: boolean }>("important_dates", "id, title, event_date, is_yearly", ids.dates),
  ]);
  const join = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(" · ");
  const labels: Record<HouseKey, Map<string, string>> = {
    completions: new Map(completions.map((c) => [c.id, join(`Feita: ${c.chores.title}`, c.members?.display_name, dayText(c.done_on))])),
    chores: new Map(chores.map((c) => [c.id, join(`Tarefa criada: ${c.title}`, everyText(c.every_days))])),
    items: new Map(items.map((i) => [i.id, join(`Na lista: ${i.name}`, i.quantity)])),
    bought: new Map(items.filter((i) => i.bought_at).map((i) => [i.id, `Comprado: ${i.name}`])),
    dates: new Map(
      dates.map((d) => [d.id, join(`Data: ${d.title}`, dateText({ next_on: d.event_date, is_yearly: d.is_yearly }))]),
    ),
  };
  return labels;
}

// The morning message.

/** A row of `claim_house_notices`. */
export type Notice = {
  notice: "chore_due" | "date_early" | "date_today";
  item_id: string;
  title: string;
  on_date: string;
  days: number;
  member_id: string;
  phone: string;
};

const MORNING = "*Casa hoje*";

export const isMorningMessage = (text: string) => text.startsWith(MORNING);

/** A morning message as the model reads it later: only the chores still to be done, and the dates. */
export function morningMessageNow(text: string, pending: string[]) {
  const aboutChores = /^(Quando fizer, |- .+: (vence hoje|venceu há .+)$)/;
  return text
    .split("\n")
    .filter((line) => !aboutChores.test(line) || pending.some((title) => line.startsWith(`- ${title}: `)))
    .join("\n");
}

/** One member's message, with everything claimed for that member. */
export function morningMessage(notices: Notice[]) {
  const chores = notices.filter((n) => n.notice === "chore_due");
  const dates = notices.filter((n) => n.notice !== "chore_due");
  const lines = [
    MORNING,
    ...chores.map((n) => `- ${n.title}: ${n.days === 0 ? "vence hoje" : `venceu há ${days(n.days)}`}`),
    ...dates.map((n) => (n.notice === "date_today" ? `- Hoje: ${n.title}` : `- Em ${days(n.days)}: ${n.title}, ${dayText(n.on_date, "long", false)}`)),
  ];
  if (chores.length > 0) lines.push(`Quando fizer, é só me dizer, por exemplo: "feito: ${chores[0].title}".`);
  return lines.join("\n");
}

export const kindLabel = (kind: DateKind) => DATE_KINDS[kind];
