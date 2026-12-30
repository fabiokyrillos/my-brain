"use server";

import { refresh } from "next/cache";
import { confirmChanged } from "@/lib/data";
import { PASSED, reminderRow } from "@/lib/reminders";
import { requireMember, requireSession } from "@/lib/session";
import { isId } from "@/lib/text";
import { isDate, zonedInstant } from "@/lib/time";
import { RECURRENCE_KEYS, isCardInstalment, oneOf, visibilityOf } from "@/lib/vocab";

const NOT_SAVED = "Não consegui salvar o lembrete. Tente de novo.";

/** What the form says, and what is wrong with it. */
function read(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim().slice(0, 200);
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 1000) || null;
  const date = String(formData.get("date") ?? "");
  const time = String(formData.get("time") ?? "") || "09:00";
  const wrong = !title
    ? "Escreva o título do lembrete."
    : !isDate(date)
      ? "Escolha a data do lembrete."
      : isCardInstalment(`${title} ${notes ?? ""}`)
        ? "Parcela ou fatura de cartão não vira lembrete."
        : null;
  return { title, notes, date, time, wrong };
}

/** The form refuses it before it is sent; the way here may take a moment. */
const GRACE = 60_000;
const isPast = (due_at: string) => Date.parse(due_at) < new Date().getTime() - GRACE;

/** A new one, by the rules of `reminderRow`, or why not. */
function newRow(member: { userId: string; timezone: string }, formData: FormData) {
  const { wrong, ...asked } = read(formData);
  if (wrong) return wrong;
  const made = reminderRow(member, { ...asked, visibility: formData.get("visibility"), recurrence: formData.get("recurrence") });
  if ("error" in made) return NOT_SAVED;
  return isPast(made.row.due_at) ? PASSED : made.row;
}

/** Each action answers with a line for the person when it did not save, or null. A new one answers with its id, to undo it. */
export async function createReminder(_: string | null, formData: FormData): Promise<string | { id: string }> {
  const { supabase, ...member } = await requireMember();
  const row = newRow(member, formData);
  if (typeof row === "string") return row;
  const { data } = await supabase.from("reminders").insert(row).select("id").maybeSingle();
  refresh();
  return data ? { id: data.id as string } : NOT_SAVED;
}

/** What was suggested (`suggestion`), made for another moment: the suggestion is then answered. */
export async function createSuggested(suggestion: string, _: string | null, formData: FormData): Promise<string | null> {
  const { supabase, ...member } = await requireMember();
  const row = newRow(member, formData);
  if (typeof row === "string") return row;
  const made = isId(suggestion) && (await confirmChanged(supabase, member.userId, suggestion, row));
  refresh();
  return made ? null : "Não consegui criar o lembrete. Tente de novo.";
}

export async function updateReminder(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase, timezone } = await requireSession();
  const { title, notes, date, time, wrong } = read(formData);
  if (wrong) return wrong;

  const { error } = await supabase
    .from("reminders")
    .update({
      title,
      notes,
      due_at: zonedInstant(date, time, timezone).toISOString(),
      recurrence: oneOf(RECURRENCE_KEYS, formData.get("recurrence")) ?? "none",
      visibility: visibilityOf(formData.get("visibility")),
    })
    .eq("id", String(formData.get("id") ?? ""));
  refresh();
  return error ? NOT_SAVED : null;
}

const KEPT = "id, owner_id, visibility, title, notes, due_at, recurrence, entry_id, person_id, last_notified_at, done_at, created_at";
type Kept = Record<string, string | null>;

/** `was`: all of it, for "Desfazer"; null when there is no way back: it was the other member's, who alone may write one in their own name, or it was gone already. */
export async function deleteReminder(_: string | null, formData: FormData): Promise<string | { was: Kept | null }> {
  const { supabase, userId } = await requireSession();
  const { data, error } = await supabase.from("reminders").delete().eq("id", String(formData.get("id") ?? "")).select(KEPT).maybeSingle();
  refresh();
  if (error) return "Não consegui excluir o lembrete. Tente de novo.";
  const was = data as Kept | null;
  return { was: was?.owner_id === userId ? was : null };
}

/** "Desfazer" of that: the same reminder, with its id, when it was last sent and what it is of, unless that has gone since. */
export async function restoreReminder(was: Kept): Promise<string | null> {
  const { supabase, userId } = await requireSession();
  const text = (name: string) => (typeof was[name] === "string" ? was[name] : null);
  const still = async (table: "entries" | "people", id: string | null) => (isId(id ?? "") ? ((await supabase.from(table).select("id").eq("id", id).maybeSingle()).data?.id ?? null) : null);
  const [entry_id, person_id] = await Promise.all([still("entries", text("entry_id")), still("people", text("person_id"))]);
  const { error } = await supabase.from("reminders").insert({
    id: text("id"),
    owner_id: userId,
    visibility: visibilityOf(was.visibility),
    title: text("title"),
    notes: text("notes"),
    due_at: text("due_at"),
    recurrence: oneOf(RECURRENCE_KEYS, was.recurrence) ?? "none",
    entry_id,
    person_id,
    last_notified_at: text("last_notified_at"),
    done_at: text("done_at"),
    created_at: text("created_at"),
  });
  refresh();
  // Pressed twice, it is there already.
  return error && error.code !== "23505" ? "Não consegui desfazer. Tente de novo." : null;
}

/** Reopens a completed one-off reminder. */
export async function reopenReminder(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const { error } = await supabase.from("reminders").update({ done_at: null }).eq("id", String(formData.get("id") ?? ""));
  refresh();
  return error ? "Não consegui reabrir o lembrete. Tente de novo." : null;
}
