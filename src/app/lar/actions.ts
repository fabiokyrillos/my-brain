"use server";

import { refresh } from "next/cache";
import { requireSession } from "@/lib/session";
import { addDays, isDate } from "@/lib/time";
import { DATE_KIND_KEYS, oneOf } from "@/lib/vocab";
import { addItem, completeChore, houseToday, saveChore, saveDate, saveItem, unbuy, undoHouse } from "@/lib/house";

/** Each action used by a NoticeForm answers with a line for the person, or null when there is nothing to say. */
type Notice = string | null;

const get = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const whole = (v: string) => (/^\d+$/.test(v) ? Number(v) : NaN);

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

/** "Nova tarefa": due one interval from today, or today. Answers with its id, to undo it. */
export async function createChore(_: Notice, form: FormData): Promise<string | { id: string }> {
  const { supabase } = await requireSession();
  const everyDays = whole(get(form, "every_days"));
  const today = houseToday();
  const nextDueOn = get(form, "due_today") || !(everyDays <= 730) ? today : addDays(today, everyDays);
  const saved = await saveChore(supabase, { title: get(form, "title"), everyDays, nextDueOn, isActive: true, assignedTo: assigned(form) });
  refresh();
  return "error" in saved ? saved.error : saved;
}

export async function updateChore(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const saved = await saveChore(supabase, {
    id: get(form, "id"),
    title: get(form, "title"),
    everyDays: whole(get(form, "every_days")),
    nextDueOn: get(form, "next_due_on"),
    isActive: get(form, "is_active") === "1",
    assignedTo: assigned(form),
  });
  refresh();
  return "error" in saved ? saved.error : null;
}

/** Deletes the chore and, with it, its completions. */
export async function deleteChore(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const { error } = await supabase.from("chores").delete().eq("id", get(form, "id"));
  refresh();
  return error ? "Não consegui excluir a tarefa. Tente de novo." : null;
}

export async function addToList(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const name = get(form, "name");
  if (!name) return "Escreva o item.";
  const item = await addItem(supabase, name, get(form, "quantity"), "app");
  refresh();
  if (!item) return "Não consegui adicionar. Tente de novo.";
  return item.already_listed ? `${item.name} já estava na lista${item.quantity ? ` (${item.quantity})` : ""}.` : null;
}

export async function updateItem(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const saved = await saveItem(supabase, { id: get(form, "id"), name: get(form, "name"), quantity: get(form, "quantity") });
  refresh();
  return "error" in saved ? saved.error : null;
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

export async function deleteItem(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const { error } = await supabase.from("shopping_items").delete().eq("id", get(form, "id"));
  refresh();
  return error ? "Não consegui excluir o item. Tente de novo." : null;
}

/** Creates a date, or edits the one whose id the form carries. */
export async function writeDate(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const saved = await saveDate(supabase, {
    id: get(form, "id") || undefined,
    title: get(form, "title"),
    date: get(form, "event_date"),
    isYearly: get(form, "is_yearly") === "1",
    kind: oneOf(DATE_KIND_KEYS, form.get("kind")) ?? "birthday",
    notifyDays: whole(get(form, "notify_days_before")),
    yearKnown: get(form, "year_known") === "1",
  });
  refresh();
  return "error" in saved ? saved.error : null;
}

export async function deleteDate(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const { error } = await supabase.from("important_dates").delete().eq("id", get(form, "id"));
  refresh();
  return error ? "Não consegui excluir a data. Tente de novo." : null;
}
