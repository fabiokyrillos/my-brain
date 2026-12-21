"use server";

import { refresh } from "next/cache";
import { requireSession } from "@/lib/session";
import { isDate } from "@/lib/time";
import { parseAmount } from "@/lib/finance";
import { PAYMENT_METHOD_KEYS, oneOf } from "@/lib/vocab";

/** Edits one transaction; for an instalment, that row only. */
export async function updateTransaction(formData: FormData) {
  const { supabase } = await requireSession();
  const id = String(formData.get("id") ?? "");
  const { data: row } = await supabase.from("transactions").select("id, kind").eq("id", id).maybeSingle();
  if (!row) return refresh();

  const occurredOn = String(formData.get("occurred_on") ?? "");
  const description = String(formData.get("description") ?? "").trim().slice(0, 300);
  const amount = parseAmount(String(formData.get("amount") ?? ""));
  const method = oneOf(PAYMENT_METHOD_KEYS, formData.get("payment_method"));
  const { data: category } = await supabase
    .from("categories")
    .select("id")
    .eq("id", String(formData.get("category_id") ?? ""))
    .eq("kind", row.kind)
    .maybeSingle();
  // An expense always has a payment method; an income may have none.
  if (!isDate(occurredOn) || !description || amount === null || !category || (row.kind === "expense" && !method)) {
    return refresh();
  }

  await supabase
    .from("transactions")
    .update({ occurred_on: occurredOn, description, amount, category_id: category.id, payment_method: method })
    .eq("id", id);
  refresh();
}

export async function deleteTransaction(formData: FormData) {
  const { supabase } = await requireSession();
  await supabase.from("transactions").delete().eq("id", String(formData.get("id") ?? ""));
  refresh();
}
