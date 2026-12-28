"use server";

import { refresh } from "next/cache";
import { reminderRow } from "@/lib/reminders";
import { requireMember, requireSession } from "@/lib/session";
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

/** Each action answers with a line for the person when it did not save, or null. A new one follows the rules of `reminderRow`, and answers with its id, to undo it. */
export async function createReminder(_: string | null, formData: FormData): Promise<string | { id: string }> {
  const { supabase, userId, timezone } = await requireMember();
  const { wrong, ...asked } = read(formData);
  if (wrong) return wrong;
  const made = reminderRow({ userId, timezone }, { ...asked, visibility: formData.get("visibility"), recurrence: formData.get("recurrence") });
  if ("error" in made) return NOT_SAVED;
  const { data } = await supabase.from("reminders").insert(made.row).select("id").maybeSingle();
  refresh();
  return data ? { id: data.id as string } : NOT_SAVED;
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

export async function deleteReminder(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const { error } = await supabase.from("reminders").delete().eq("id", String(formData.get("id") ?? ""));
  refresh();
  return error ? "Não consegui excluir o lembrete. Tente de novo." : null;
}

/** Reopens a completed one-off reminder. */
export async function reopenReminder(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const { error } = await supabase.from("reminders").update({ done_at: null }).eq("id", String(formData.get("id") ?? ""));
  refresh();
  return error ? "Não consegui reabrir o lembrete. Tente de novo." : null;
}
