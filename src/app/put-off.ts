"use server";

import { refresh } from "next/cache";
import { houseToday } from "@/lib/house";
import { CHANGED_SINCE, type PutOffKind, dayProblem } from "@/lib/put-off";
import { requireSession } from "@/lib/session";
import { localParts, todayLocal, zonedInstant } from "@/lib/time";

/** To put off a reminder or a chore, by the clock of its line: one column is written, and what was in it is the answer, which "Desfazer" sends back. */

/** `was`: what was there; `now`: what is there since. */
export type PutOffAnswer = { error: string } | { was: string; now: string };

const FAILED = "Não consegui adiar. Tente de novo.";
const NOT_UNDONE = "Não consegui desfazer. Tente de novo.";

/** `day`: "YYYY-MM-DD", in the member's own days. The reminder keeps its hour. One that repeats is not put off: that would move all those to come. */
export async function putOffReminder(id: string, day: string): Promise<PutOffAnswer> {
  const { supabase, timezone } = await requireSession();
  const wrong = dayProblem(day, todayLocal(timezone));
  if (wrong) return answered({ error: wrong });
  const { data: before } = await supabase.from("reminders").select("due_at, recurrence, done_at").eq("id", String(id)).maybeSingle();
  if (!before) return answered({ error: FAILED });
  if (before.recurrence !== "none") return answered({ error: "Um lembrete que se repete não é adiado. Abra o lembrete e mude a data." });
  if (before.done_at) return answered({ error: "Esse lembrete já foi concluído." });
  const due = zonedInstant(day, localParts(before.due_at, timezone).time, timezone).toISOString();
  const { data } = await supabase.from("reminders").update({ due_at: due }).eq("id", String(id)).eq("due_at", before.due_at).is("done_at", null).select("due_at").maybeSingle();
  return answered(data ? { was: before.due_at, now: data.due_at } : { error: FAILED });
}

/** Only the next day of the chore: how often it is done, whose turn it is and what was done stay. */
export async function putOffChore(id: string, day: string): Promise<PutOffAnswer> {
  const { supabase } = await requireSession();
  const wrong = dayProblem(day, houseToday());
  if (wrong) return answered({ error: wrong });
  const { data: before } = await supabase.from("chores").select("next_due_on, is_active").eq("id", String(id)).maybeSingle();
  if (!before) return answered({ error: FAILED });
  if (!before.is_active) return answered({ error: "Essa tarefa está pausada." });
  const { data } = await supabase.from("chores").update({ next_due_on: day }).eq("id", String(id)).eq("next_due_on", before.next_due_on).select("next_due_on").maybeSingle();
  return answered(data ? { was: before.next_due_on, now: data.next_due_on } : { error: FAILED });
}

/** "Desfazer": the very value that was there, unless somebody changed it, or was done with the thing, since. */
export async function putBack(kind: PutOffKind, id: string, { was, now }: { was: string; now: string }): Promise<string | null> {
  const { supabase } = await requireSession();
  const { data, error } = await (kind === "reminder"
    ? supabase.from("reminders").update({ due_at: String(was) }).eq("id", String(id)).eq("due_at", String(now)).is("done_at", null).select("id")
    : supabase.from("chores").update({ next_due_on: String(was) }).eq("id", String(id)).eq("next_due_on", String(now)).select("id"));
  refresh();
  if (error) return NOT_UNDONE;
  return data.length > 0 ? null : CHANGED_SINCE;
}

/** The page is read again whatever the answer: one that is refused was of a page of before. */
function answered(answer: PutOffAnswer) {
  refresh();
  return answer;
}
