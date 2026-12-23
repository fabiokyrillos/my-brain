"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/session";
import { embedEntry, setEntryPeople } from "@/lib/data";
import { finishFile, removeEntry, removeFile, startFile } from "@/lib/entry-files";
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

/** Deletes a record with its files, and goes back to the list as it was: `list` is its query. */
export async function deleteEntry(list: string, _: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  if (!(await removeEntry(supabase, String(formData.get("id") ?? "")))) return "Não consegui excluir o registro. Tente de novo.";
  // Or the browser's "back" would show Hoje as it was, with the record in it.
  refresh();
  redirect(`/registros${list ? `?${new URLSearchParams(String(list))}` : ""}`);
}

// The files of a record. The browser sends each one straight to Storage, between these two.

/** Where to send a file of the record, or why it is not kept. */
export async function startAttachment(entryId: string, file: { name: string; type: string; size: number }) {
  const { supabase } = await requireSession();
  return startFile(supabase, String(entryId), { name: String(file.name), type: String(file.type), size: Number(file.size) });
}

/** The file was sent: it goes on the record. A line for the person when it could not. */
export async function finishAttachment(entryId: string, path: string, name: string): Promise<string | null> {
  const { supabase } = await requireSession();
  return finishFile(supabase, String(entryId), String(path), String(name));
}

export async function removeAttachment(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const removed = await removeFile(supabase, String(formData.get("id") ?? ""));
  refresh();
  return removed ? null : "Não consegui excluir o anexo. Tente de novo.";
}
