"use server";

import { refresh } from "next/cache";
import { requireSession } from "@/lib/session";
import { isDate, zonedInstant } from "@/lib/time";
import { RECURRENCE_KEYS, isCardInstalment, oneOf, visibilityOf } from "@/lib/vocab";

const NOT_SAVED = "Não consegui salvar o lembrete. Tente de novo.";

/** Each action answers with a line for the person when it did not save, or null. */
export async function updateReminder(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase, timezone } = await requireSession();
  const title = String(formData.get("title") ?? "").trim().slice(0, 200);
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 1000) || null;
  const date = String(formData.get("date") ?? "");
  if (!title) return "Escreva o título do lembrete.";
  if (!isDate(date)) return "Escolha a data do lembrete.";
  if (isCardInstalment(`${title} ${notes ?? ""}`)) return "Parcela ou fatura de cartão não vira lembrete.";

  const { error } = await supabase
    .from("reminders")
    .update({
      title,
      notes,
      due_at: zonedInstant(date, String(formData.get("time") ?? "") || "09:00", timezone).toISOString(),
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
