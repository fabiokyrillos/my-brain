"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireSession } from "@/lib/session";
import { handleMessage } from "@/lib/ai/agent";
import { confirmSuggestion, dismissSuggestion } from "@/lib/data";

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

/** "Desfazer" on a transaction the assistant saved. */
export async function undoTransaction(formData: FormData) {
  const { supabase } = await requireSession();
  await supabase.from("transactions").delete().eq("id", idOf(formData));
  refresh();
}

/** "Desfazer" on a purchase in instalments the assistant saved: every instalment and the plan. */
export async function undoPlan(formData: FormData) {
  const { supabase } = await requireSession();
  await supabase.rpc("delete_installment_plan", { p_plan_id: idOf(formData) });
  refresh();
}

/** "Criar" on a suggested reminder. */
export async function confirmProposal(formData: FormData) {
  const { supabase, userId } = await requireSession();
  await confirmSuggestion(supabase, userId, idOf(formData));
  refresh();
}

/** "Dispensar" on a suggested reminder. */
export async function dismissProposal(formData: FormData) {
  const { supabase } = await requireSession();
  await dismissSuggestion(supabase, idOf(formData));
  refresh();
}

export async function completeReminder(formData: FormData) {
  const { supabase } = await requireSession();
  await supabase.rpc("complete_reminder", { p_id: idOf(formData) });
  refresh();
}
