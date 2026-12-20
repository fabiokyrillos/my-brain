"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireSession } from "@/lib/session";
import { handleMessage } from "@/lib/ai/agent";

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export type SendState = { error: string | null; sent: number };

export async function sendMessage(prev: SendState, formData: FormData): Promise<SendState> {
  const text = String(formData.get("text") ?? "").trim();
  if (!text) return { error: null, sent: prev.sent };
  if (text.length > 4000) return { error: "Mensagem longa demais (até 4.000 caracteres).", sent: prev.sent };

  const session = await requireSession();
  try {
    await handleMessage(session, text);
  } catch (error) {
    console.error("sendMessage failed", error);
    return { error: "Não consegui guardar a mensagem. Verifique a conexão e tente de novo.", sent: prev.sent };
  }
  refresh();
  return { error: null, sent: prev.sent + 1 };
}

const idOf = (formData: FormData) => String(formData.get("id") ?? "");

/** "Desfazer" on an entry saved by the assistant: deletes it. */
export async function undoEntry(formData: FormData) {
  const { supabase } = await requireSession();
  await supabase.from("entries").delete().eq("id", idOf(formData));
  refresh();
}

/** "Desfazer" on a reminder created by the assistant: deletes it (and marks its card undone, if any). */
export async function undoReminder(formData: FormData) {
  const { supabase } = await requireSession();
  const id = idOf(formData);
  await supabase.from("reminders").delete().eq("id", id);
  await supabase
    .from("pending_actions")
    .update({ status: "undone", resolved_at: new Date().toISOString() })
    .eq("status", "confirmed")
    .eq("result->>reminder_id", id);
  refresh();
}

/** "Criar" on a suggested reminder. */
export async function confirmProposal(formData: FormData) {
  const { supabase, userId } = await requireSession();
  const { data: action } = await supabase
    .from("pending_actions")
    .select("id, kind, payload, status")
    .eq("id", idOf(formData))
    .maybeSingle();
  if (!action || action.status !== "proposed" || action.kind !== "reminder") return refresh();

  const p = action.payload as Record<string, unknown>;
  const { data: reminder } = await supabase
    .from("reminders")
    .insert({
      owner_id: userId,
      visibility: p.visibility === "household" ? "household" : "private",
      title: String(p.title),
      notes: typeof p.notes === "string" ? p.notes : null,
      due_at: String(p.due_at),
      recurrence: typeof p.recurrence === "string" ? p.recurrence : "none",
      entry_id: typeof p.entry_id === "string" ? p.entry_id : null,
    })
    .select("id")
    .single();
  if (reminder) {
    await supabase
      .from("pending_actions")
      .update({ status: "confirmed", result: { reminder_id: reminder.id }, resolved_at: new Date().toISOString() })
      .eq("id", action.id);
  }
  refresh();
}

/** "Dispensar" on a suggested reminder. */
export async function dismissProposal(formData: FormData) {
  const { supabase } = await requireSession();
  await supabase
    .from("pending_actions")
    .update({ status: "cancelled", resolved_at: new Date().toISOString() })
    .eq("id", idOf(formData))
    .eq("status", "proposed");
  refresh();
}

export async function completeReminder(formData: FormData) {
  const { supabase } = await requireSession();
  await supabase.rpc("complete_reminder", { p_id: idOf(formData) });
  refresh();
}
