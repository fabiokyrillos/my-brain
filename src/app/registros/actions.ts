"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/session";
import { embedEntry, setEntryPeople } from "@/lib/data";
import { zonedInstant } from "@/lib/time";
import { AREA_KEYS, KIND_KEYS, oneOf, visibilityOf } from "@/lib/vocab";

/** Edits what the person may change on an entry; raw_text is never touched. */
export async function updateEntry(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase, userId, timezone } = await requireSession();
  const id = String(formData.get("id") ?? "");
  const { data: entry } = await supabase.from("entries").select("id, summary, raw_text").eq("id", id).maybeSingle();
  if (!entry) return "Esse registro não existe mais.";

  const summary = String(formData.get("summary") ?? "").trim().slice(0, 300) || null;
  const [date, time] = String(formData.get("occurred_at") ?? "").split("T");
  const visibility = visibilityOf(formData.get("visibility"));
  const update: Record<string, unknown> = {
    summary,
    kind: oneOf(KIND_KEYS, formData.get("kind")) ?? "note",
    area: oneOf(AREA_KEYS, formData.get("area")),
    visibility,
  };
  if (/^\d{4}-\d{2}-\d{2}$/.test(date ?? "")) update.occurred_at = zonedInstant(date, time, timezone).toISOString();

  const { error } = await supabase.from("entries").update(update).eq("id", id);
  if (error) return "Não consegui salvar o registro. Tente de novo.";

  const names = String(formData.get("people") ?? "")
    .split(",")
    .map((n) => n.trim())
    .filter(Boolean);
  await setEntryPeople(supabase, userId, id, names, visibility);
  if (summary !== entry.summary) await embedEntry(supabase, id, summary, entry.raw_text);
  refresh();
  return null;
}

export async function deleteEntry(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const { error } = await supabase.from("entries").delete().eq("id", String(formData.get("id") ?? ""));
  if (error) return "Não consegui excluir o registro. Tente de novo.";
  redirect("/registros");
}
