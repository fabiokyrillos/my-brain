"use server";

import { refresh } from "next/cache";
import { requireSession } from "@/lib/session";
import { isDate, zonedInstant } from "@/lib/time";
import { RECURRENCE_KEYS, isCardInstalment, oneOf, visibilityOf } from "@/lib/vocab";

export async function updateReminder(formData: FormData) {
  const { supabase, timezone } = await requireSession();
  const title = String(formData.get("title") ?? "").trim().slice(0, 200);
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 1000) || null;
  const date = String(formData.get("date") ?? "");
  if (!title || !isDate(date) || isCardInstalment(`${title} ${notes ?? ""}`)) return refresh();

  await supabase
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
}

export async function deleteReminder(formData: FormData) {
  const { supabase } = await requireSession();
  await supabase.from("reminders").delete().eq("id", String(formData.get("id") ?? ""));
  refresh();
}

/** Reopens a completed one-off reminder. */
export async function reopenReminder(formData: FormData) {
  const { supabase } = await requireSession();
  await supabase.from("reminders").update({ done_at: null }).eq("id", String(formData.get("id") ?? ""));
  refresh();
}
