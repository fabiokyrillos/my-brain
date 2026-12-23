"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/session";
import { isDate, todayLocal } from "@/lib/time";
import { addTransaction, isDay, monthRange, parseAmount } from "@/lib/finance";
import { BANKS, MONEY_KIND_KEYS, PAYMENT_METHOD_KEYS, oneOf } from "@/lib/vocab";
import type { Values } from "./novo/new-form";

export type NewState = { error: string | null; values: Values; tries: number };

/** "Novo lançamento": one transaction, or a card purchase in instalments, through add_transaction. */
export async function createTransaction(prev: NewState, formData: FormData): Promise<NewState> {
  const { supabase } = await requireSession();
  const get = (k: string) => String(formData.get(k) ?? "").trim();
  const values: Values = {
    kind: oneOf(MONEY_KIND_KEYS, get("kind")) ?? "expense",
    date: get("date"),
    description: get("description").slice(0, 300),
    amount: get("amount").slice(0, 20),
    categoryId: get("category_id"),
    method: get("payment_method"),
    bank: get("bank"),
    installments: get("installments"),
    amountIsTotal: get("amount_is_total") === "1",
    counterparty: get("counterparty").slice(0, 120),
  };
  const fail = (error: string): NewState => ({ error, values, tries: prev.tries + 1 });

  const amount = parseAmount(values.amount);
  const method = oneOf(PAYMENT_METHOD_KEYS, values.method);
  const card = values.kind === "expense" && method === "credit_card";
  const installments = card && values.installments ? Number(values.installments) : null;
  if (!isDate(values.date)) return fail("Escolha a data.");
  if (!values.description) return fail("Escreva a descrição.");
  if (amount === null || amount <= 0) return fail("O valor precisa ser um número maior que zero, como 50 ou 1.234,56.");
  if (values.kind === "expense" && !method) return fail("Escolha a forma de pagamento.");
  if (installments !== null && !(Number.isInteger(installments) && installments >= 2 && installments <= 48)) {
    return fail("Parcelado: de 2 a 48 vezes.");
  }
  const { data: category } = await supabase
    .from("categories")
    .select("id")
    .eq("id", values.categoryId)
    .eq("kind", values.kind)
    .maybeSingle();
  if (!category) return fail("Escolha a categoria.");

  try {
    await addTransaction(supabase, {
      kind: values.kind,
      date: values.date,
      description: values.description,
      amount,
      categoryId: category.id,
      method,
      installments,
      amountIsTotal: values.amountIsTotal,
      source: "app",
      bank: card ? oneOf(BANKS, values.bank) : null,
      counterparty: values.kind === "income" ? values.counterparty || null : null,
    });
  } catch (error) {
    console.error("createTransaction failed", error instanceof Error ? error.message : error);
    return fail("Não consegui salvar. Confira o valor e tente de novo.");
  }
  redirect(`/financas?mes=${values.date.slice(0, 7)}`);
}

/**
 * "Registros completos": moves the last complete month (`YYYY-MM`), and answers which one it was. `from`: only while that
 * one still stands, as this member left it, so that "Desfazer" never takes back what was chosen after it.
 */
export async function moveCompleteUntil(month: string, from?: string): Promise<{ before: string } | { error: string }> {
  const { supabase, userId, timezone } = await requireSession();
  const known = (m: string) => /^\d{4}-\d{2}$/.test(m) && isDay(`${m}-01`);
  if (!known(month) || (from !== undefined && !known(from)) || month >= todayLocal(timezone).slice(0, 7)) return { error: "Escolha um mês que já acabou." };

  const failed = { error: "Não consegui mudar até que mês os registros estão completos. Tente de novo." };
  const { data: now } = await supabase.from("finance_settings").select("records_complete_until").maybeSingle();
  if (!now) return failed;
  const change = supabase
    .from("finance_settings")
    .update({ records_complete_until: monthRange(month).to, updated_by: userId })
    .eq("only_row", true);
  const { data, error } = await (from ? change.eq("records_complete_until", monthRange(from).to).eq("updated_by", userId) : change).select("only_row");
  refresh();
  if (error) return failed;
  if (data.length === 0) return from ? { error: "O mês já foi mudado de novo, e ficou como está." } : failed;
  return { before: String(now.records_complete_until).slice(0, 7) };
}

/** Recorrências: the switch between active and inactive. */
export async function setRecurringActive(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const { error } = await supabase
    .from("recurring_costs")
    .update({ is_active: formData.get("active") === "1" })
    .eq("id", String(formData.get("id") ?? ""));
  refresh();
  return error ? "Não consegui mudar a recorrência. Tente de novo." : null;
}

/** Parcelamentos: "Apagar parcelamento" deletes every instalment, past and future, and the plan. */
export async function deletePlan(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const { error } = await supabase.rpc("delete_installment_plan", { p_plan_id: String(formData.get("id") ?? "") });
  refresh();
  return error ? "Não consegui apagar o parcelamento. Tente de novo." : null;
}

/** Edits one transaction; for an instalment, that row only. */
export async function updateTransaction(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const id = String(formData.get("id") ?? "");
  const { data: row } = await supabase.from("transactions").select("id, kind").eq("id", id).maybeSingle();
  if (!row) return "Esse lançamento não existe mais.";

  const occurredOn = String(formData.get("occurred_on") ?? "");
  const description = String(formData.get("description") ?? "").trim().slice(0, 300);
  const amount = parseAmount(String(formData.get("amount") ?? ""));
  const method = oneOf(PAYMENT_METHOD_KEYS, formData.get("payment_method"));
  // The bank belongs to a card expense only; a known name, or the one a statement brought (kept as it was).
  const bankField = String(formData.get("bank") ?? "").trim().slice(0, 40);
  const bank = row.kind === "expense" && method === "credit_card" && bankField ? bankField : null;
  const { data: category } = await supabase
    .from("categories")
    .select("id")
    .eq("id", String(formData.get("category_id") ?? ""))
    .eq("kind", row.kind)
    .maybeSingle();
  // An expense always has a payment method; an income may have none.
  if (!description) return "Escreva a descrição.";
  if (!isDate(occurredOn)) return "Escolha a data.";
  if (amount === null) return "O valor precisa ser um número, como 50 ou 1.234,56.";
  if (!category) return "Escolha a categoria.";
  if (row.kind === "expense" && !method) return "Escolha a forma de pagamento.";

  const { error } = await supabase
    .from("transactions")
    .update({ occurred_on: occurredOn, description, amount, category_id: category.id, payment_method: method, bank })
    .eq("id", id);
  refresh();
  return error ? "Não consegui salvar o lançamento. Tente de novo." : null;
}

export async function deleteTransaction(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const { error } = await supabase.from("transactions").delete().eq("id", String(formData.get("id") ?? ""));
  refresh();
  return error ? "Não consegui excluir o lançamento. Tente de novo." : null;
}
