"use server";

import { refresh } from "next/cache";
import { requireSession } from "@/lib/session";
import { addDays, isDate } from "@/lib/time";
import { DATE_KIND_KEYS, oneOf } from "@/lib/vocab";
import { type Row, addItem, completeChore, houseToday, saveChore, saveDate, saveItem, unbuy, undoHouse, whileSaying } from "@/lib/house";
import { CHANGED_SINCE } from "@/lib/put-off";
import { type Added, NAME_MAX } from "@/lib/shopping";

/** Each action used by a NoticeForm answers with a line for the person, or null when there is nothing to say. */
type Notice = string | null;

const get = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const whole = (v: string) => (/^\d+$/.test(v) ? Number(v) : NaN);

const SAID = {
  chore: ["title", "every_days", "next_due_on", "is_active", "assigned_to"],
  item: ["name", "quantity"],
  date: ["title", "event_date", "is_yearly", "kind", "notify_days_before", "year_known"],
};

/** What "Desfazer" sends with it (`now`): the thing as it was saved, which it must still be for anything to be written. Null when no save is being undone. */
function since(form: FormData, of: keyof typeof SAID): Row | null {
  const sent = get(form, "now");
  if (!sent) return null;
  const said = JSON.parse(sent) as Row;
  return Object.fromEntries(SAID[of].filter((column) => column in said).map((column) => [column, said[column]]));
}

/** The Tick (today, the signed-in member) and "Outra pessoa ou outro dia". Answers with the record's id, to undo it. */
export async function markDone(_: Notice, form: FormData): Promise<{ error: string } | { completion: string }> {
  const { supabase } = await requireSession();
  const on = get(form, "on");
  if (on && (!isDate(on) || on > houseToday())) return { error: "O dia não pode ser no futuro." };
  const done = await completeChore(supabase, get(form, "id"), "app", get(form, "by") || null, on || null);
  refresh();
  return done ? { completion: done.completion_id } : { error: "Não consegui registrar. Tente de novo." };
}

export async function undoDone(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const undone = await undoHouse(supabase, "completions", get(form, "id"));
  refresh();
  if (!undone) return "Não consegui desfazer. Tente de novo.";
  return "error" in undone ? undone.error : null;
}

/** "Quem faz": a member, or null for "Revezamos". A form without the field leaves it as it is. */
const assigned = (form: FormData) => (form.has("assigned_to") ? get(form, "assigned_to") || null : undefined);

/** "Nova tarefa": due one interval from today, or today. Answers with its id and what was saved, to undo it. */
export async function createChore(_: Notice, form: FormData): Promise<string | { id: string; now: Row }> {
  const { supabase } = await requireSession();
  const everyDays = whole(get(form, "every_days"));
  const today = houseToday();
  const nextDueOn = get(form, "due_today") || !(everyDays <= 730) ? today : addDays(today, everyDays);
  const saved = await saveChore(supabase, { title: get(form, "title"), everyDays, nextDueOn, isActive: true, assignedTo: assigned(form) });
  refresh();
  return "error" in saved ? saved.error : saved;
}

/** Answers with what was saved, to undo it. */
export async function updateChore(_: Notice, form: FormData): Promise<string | { now: Row }> {
  const { supabase } = await requireSession();
  const saved = await saveChore(
    supabase,
    {
      id: get(form, "id"),
      title: get(form, "title"),
      everyDays: whole(get(form, "every_days")),
      nextDueOn: get(form, "next_due_on"),
      isActive: get(form, "is_active") === "1",
      assignedTo: assigned(form),
    },
    since(form, "chore") ?? undefined,
  );
  refresh();
  return "error" in saved ? saved.error : saved;
}

/** Deletes the chore and, with it, its completions. One that was just made is taken back only while nobody has done it. */
export async function deleteChore(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const [id, now] = [get(form, "id"), since(form, "chore")];
  const { data: done, error: unread } = now ? await supabase.from("chore_completions").select("id").eq("chore_id", id).limit(1) : { data: [], error: null };
  const answer = unread || done.length > 0 ? { data: [], error: unread } : await whileSaying(supabase.from("chores").delete().eq("id", id), now ?? {}).select("id");
  refresh();
  if (answer.error) return "Não consegui excluir a tarefa. Tente de novo.";
  return now && answer.data.length === 0 ? CHANGED_SINCE : null;
}

/** Puts an item on the list, or gives a new quantity to the one that is there with its name. */
export async function addToList(name: string, quantity: string | null): Promise<{ error: string } | Added> {
  const { supabase } = await requireSession();
  const written = String(name).trim().slice(0, NAME_MAX);
  if (!written) return { error: "Escreva o item." };
  const item = await addItem(supabase, written, quantity === null ? null : String(quantity), "app");
  refresh();
  if (!item) return { error: "Não consegui adicionar. Tente de novo." };
  return { id: item.item_id, name: item.name, quantity: item.quantity, ...(item.already_listed ? { before: item.before } : {}) };
}

/** "Voltar para a lista", of what was bought before today: a new item like it. The old one stays, and is what "Comprar de novo" counts. */
export async function listAgain(id: string): Promise<{ error: string } | Added> {
  const { supabase } = await requireSession();
  const failed = { error: "Não consegui devolver o item à lista. Tente de novo." };
  const { data: old } = await supabase.from("shopping_items").select("name, quantity").eq("id", String(id)).maybeSingle();
  if (!old) return failed;
  // With no quantity first: one that is there already keeps its own.
  const item = await addItem(supabase, old.name, null, "app");
  const written = item && !item.already_listed && old.quantity ? await saveItem(supabase, { id: item.item_id, name: item.name, quantity: old.quantity }) : null;
  refresh();
  if (!item) return failed;
  if (item.already_listed) return { error: `${item.name} já está na lista.` };
  return { id: item.item_id, name: item.name, quantity: written && "id" in written ? old.quantity : null };
}

/** Answers with what was saved, to undo it. */
export async function updateItem(_: Notice, form: FormData): Promise<string | { now: Row }> {
  const { supabase } = await requireSession();
  const saved = await saveItem(supabase, { id: get(form, "id"), name: get(form, "name"), quantity: get(form, "quantity") }, since(form, "item") ?? undefined);
  refresh();
  return "error" in saved ? saved.error : saved;
}

export async function markBought(_: Notice, form: FormData): Promise<Notice> {
  const { supabase, userId } = await requireSession();
  const { error } = await supabase
    .from("shopping_items")
    .update({ bought_at: new Date().toISOString(), bought_by: userId })
    .eq("id", get(form, "id"))
    .is("bought_at", null);
  refresh();
  return error ? "Não consegui marcar o item. Tente de novo." : null;
}

export async function returnToList(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const back = await unbuy(supabase, get(form, "id"));
  refresh();
  return back && "error" in back ? back.error : null;
}

/** Deletes an item; one that was just put on the list, only while it is there as it was put. */
export async function deleteItem(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const now = since(form, "item");
  const { data, error } = await whileSaying(supabase.from("shopping_items").delete().eq("id", get(form, "id")), now ? { ...now, bought_at: null } : {}).select("id");
  refresh();
  if (error) return "Não consegui excluir o item. Tente de novo.";
  return now && data.length === 0 ? CHANGED_SINCE : null;
}

/** Creates a date, or edits the one whose id the form carries. Answers with its id and what was saved, to undo it. */
export async function writeDate(_: Notice, form: FormData): Promise<string | { id: string; now: Row }> {
  const { supabase } = await requireSession();
  const saved = await saveDate(
    supabase,
    {
      id: get(form, "id") || undefined,
      title: get(form, "title"),
      date: get(form, "event_date"),
      isYearly: get(form, "is_yearly") === "1",
      kind: oneOf(DATE_KIND_KEYS, form.get("kind")) ?? "birthday",
      notifyDays: whole(get(form, "notify_days_before")),
      yearKnown: get(form, "year_known") === "1",
    },
    since(form, "date") ?? undefined,
  );
  refresh();
  return "error" in saved ? saved.error : saved;
}

/** Deletes a date; one that was just made, only while nobody changed it. */
export async function deleteDate(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const now = since(form, "date");
  const { data, error } = await whileSaying(supabase.from("important_dates").delete().eq("id", get(form, "id")), now ?? {}).select("id");
  refresh();
  if (error) return "Não consegui excluir a data. Tente de novo.";
  return now && data.length === 0 ? CHANGED_SINCE : null;
}
