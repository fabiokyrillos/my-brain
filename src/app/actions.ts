"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { refresh } from "next/cache";
import { openClient } from "@/lib/supabase/server";
import { requireSession } from "@/lib/session";
import { deleteNote, saveNote, tickNote } from "@/lib/board";
import { confirmSuggestion, dismissSuggestion, dropSuggestionsOf, reopenSuggestion } from "@/lib/data";
import { undoRecord } from "@/lib/entry-files";
import { HAS_FILES } from "@/lib/files";
import { HOUSE_KEYS, addItem, undoHouse } from "@/lib/house";
import { type UsDone, undoUs } from "@/lib/us";
import { localParts } from "@/lib/time";
import { oneOf } from "@/lib/vocab";
import { HIDE_COOKIE } from "./money";

export async function signOut() {
  const { supabase, answers } = await openClient();
  // "local": the other devices stay signed in.
  await answers.within(supabase.auth.signOut({ scope: "local" }));
  // Whatever the service answered, nobody stays signed in here.
  const jar = await cookies();
  for (const { name } of jar.getAll()) if (/^sb-.+-auth-token/.test(name)) jar.delete(name);
  // Nothing that was seen stays in the browser for who signs in next.
  refresh();
  redirect("/login");
}

const NOT_UNDONE = "Não consegui desfazer. Tente de novo.";

const idOf = (formData: FormData) => String(formData.get("id") ?? "");

/** "Desfazer" on an entry saved by the assistant: deletes it, unless it has files by now. */
export async function undoEntry(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const undone = await undoRecord(supabase, idOf(formData));
  // Not renewed: the card would come back without its "Desfazer", and without these words.
  if (undone === "files") return HAS_FILES;
  if (undone === "failed") return NOT_UNDONE;
  await dropSuggestionsOf(supabase, [idOf(formData)]);
  refresh();
  return null;
}

/** "Desfazer" on a reminder created by the assistant: deletes it (and marks its card undone, if any). */
export async function undoReminder(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const id = idOf(formData);
  const { error } = await supabase.from("reminders").delete().eq("id", id);
  if (error) return NOT_UNDONE;
  await supabase
    .from("pending_actions")
    .update({ status: "undone", resolved_at: new Date().toISOString() })
    .eq("status", "confirmed")
    .eq("result->>reminder_id", id);
  refresh();
  return null;
}

/** "Desfazer" on a transaction the assistant saved. */
export async function undoTransaction(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const { error } = await supabase.from("transactions").delete().eq("id", idOf(formData));
  refresh();
  return error ? NOT_UNDONE : null;
}

/** "Desfazer" on a purchase in instalments the assistant saved: every instalment and the plan. */
export async function undoPlan(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const { error } = await supabase.rpc("delete_installment_plan", { p_plan_id: idOf(formData) });
  refresh();
  return error ? NOT_UNDONE : null;
}

/** "Desfazer" on something the assistant did in the house; answers when an item cannot go back to the list. */
export async function undoHouseChip(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const key = oneOf(HOUSE_KEYS, formData.get("key"));
  const result = key ? await undoHouse(supabase, key, idOf(formData)) : null;
  refresh();
  return result && "error" in result ? result.error : null;
}

/** "Desfazer" on a moment, a visit, a place, a trip, a tip, a note of the board or something of work: the chip names the message and the position, the message says what was done. */
export async function undoUsChip(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const { data } = await supabase.from("messages").select("data").eq("id", idOf(formData)).maybeSingle();
  const done = (data?.data as { us?: UsDone[] } | undefined)?.us?.[Number(formData.get("at"))];
  const undone = done ? await undoUs(supabase, done) : null;
  refresh();
  return undone === null ? NOT_UNDONE : null;
}

/** "Desfazer" on an item the assistant took off the shopping list: back on it. */
export async function restoreItem(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const item = await addItem(supabase, String(formData.get("name") ?? ""), String(formData.get("quantity") ?? ""), "app");
  refresh();
  return item ? null : NOT_UNDONE;
}

/** "Confirmar" on a suggested reminder. */
export async function confirmProposal(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase, userId } = await requireSession();
  const created = await confirmSuggestion(supabase, userId, idOf(formData));
  refresh();
  return created ? null : "Não consegui criar o lembrete. Tente de novo.";
}

/** "Agora não" on a suggested reminder. */
export async function dismissProposal(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const dismissed = await dismissSuggestion(supabase, idOf(formData));
  refresh();
  return dismissed ? null : "Não consegui dispensar. Tente de novo.";
}

/** "Desfazer" on either of the two, and on the card of a reminder that a suggestion made. */
export async function undoProposal(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const error = await reopenSuggestion(supabase, idOf(formData));
  refresh();
  return error;
}

/**
 * One press on a reminder. `was`: a recurring one as it stood, because completing it moves its date and reopening it
 * would not bring the old one back; null for the others.
 */
export async function completeReminder(id: string): Promise<{ error: string } | { was: Record<string, string> | null }> {
  const { supabase, timezone } = await requireSession();
  const { data: before } = await supabase.from("reminders").select("title, notes, due_at, recurrence, visibility").eq("id", String(id)).maybeSingle();
  const { error } = await supabase.rpc("complete_reminder", { p_id: String(id) });
  refresh();
  if (error || !before) return { error: "Não consegui concluir o lembrete. Tente de novo." };
  if (before.recurrence === "none") return { was: null };
  const { date, time } = localParts(before.due_at, timezone);
  return { was: { title: before.title, notes: before.notes ?? "", date, time, recurrence: before.recurrence, visibility: before.visibility } };
}

/** The eye of the line of money: whether the amount is hidden on this device. The page comes again with it, or without. */
export async function hideAmount(hide: boolean) {
  await requireSession();
  const kept = await cookies();
  if (hide === true) kept.set(HIDE_COOKIE, "1", { path: "/", maxAge: 400 * 24 * 60 * 60, httpOnly: true, sameSite: "lax" });
  else kept.delete(HIDE_COOKIE);
  refresh();
}

// The board.

/** Answers with the id of the new note, to undo it. */
export async function addNote(_: string | null, formData: FormData): Promise<string | { id: string }> {
  const { supabase } = await requireSession();
  const saved = await saveNote(supabase, String(formData.get("content") ?? ""));
  if ("error" in saved) return saved.error;
  refresh();
  return saved;
}

export async function editNote(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const id = idOf(formData);
  const saved = id ? await saveNote(supabase, String(formData.get("content") ?? ""), { id }) : { error: "Essa nota não existe mais." };
  if ("error" in saved) return saved.error;
  refresh();
  return null;
}

/** One press on a note of the board. Throws when it was not saved: the page then shows the note again. */
export async function tickOff(id: string) {
  const { supabase, userId } = await requireSession();
  await tickNote(supabase, String(id), { by: userId });
  refresh();
}

export async function putNoteBack(_: string | null, formData: FormData): Promise<null> {
  const { supabase } = await requireSession();
  await tickNote(supabase, idOf(formData), null);
  refresh();
  return null;
}

export async function removeNote(_: string | null, formData: FormData): Promise<null> {
  const { supabase } = await requireSession();
  await deleteNote(supabase, idOf(formData));
  refresh();
  return null;
}
