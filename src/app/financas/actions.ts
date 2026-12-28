"use server";

import { refresh } from "next/cache";
import { memberName, requireSession } from "@/lib/session";
import { isDate, todayLocal } from "@/lib/time";
import { warrantiesOf } from "@/lib/expiries";
import { ABOVE_ZERO, type Category, type Details, type Transaction, addMonthly, addTransaction, byIds, details, isDay, monthRange, parseAmount, readCategories, repetition, setSubcategory, withInstallments } from "@/lib/finance";
import { changedLimits } from "@/lib/limits";
import { listHref } from "@/lib/money-views";
import { AMOUNT_KINDS, type AmountKind, describedBy, sameName } from "@/lib/recurring";
import { isId } from "@/lib/text";
import { MONEY_KIND_KEYS, PAYMENT_METHOD_KEYS, oneOf } from "@/lib/vocab";
import type { Blank, Values } from "./novo/new-form";
import { readBlank } from "./novo/read";

/** What was launched: "Lançamentos" on its first month, what that page says, and what "Desfazer" removes there. */
export type Launched = { to: string; text: string; ids: string[]; plan: string | null };

export type NewState = { error: string | null; values: Values; tries: number; launched?: Launched };

/** The form of a launch, to open it over the page: `search` is the query of its address. Null when it could not be read. */
export async function blankTransaction(search: string): Promise<Blank | null> {
  const { supabase, timezone } = await requireSession();
  const asked = new URLSearchParams(String(search).slice(0, 2000));
  return readBlank(supabase, timezone, (name) => (asked.get(name) ?? "").trim()).catch(() => null);
}

/** One transaction, with all that its dialog shows (`editTransaction`). */
export type Opened = { t: Transaction; categories: Category[]; extra: Details | undefined; warranties: { id: string; words: string }[] };

/** Reads a transaction to edit it from outside a list, when that is asked for. "gone": there is none, or not any more. Null when it could not be read. */
export async function openTransaction(id: string): Promise<Opened | "gone" | null> {
  const { supabase: db } = await requireSession();
  if (!isId(id)) return "gone";
  type Row = Omit<Transaction, "category" | "subcategory" | "installment"> & { categories: { name: string } | null; subcategories: { name: string } | null };
  try {
    const [row] = (await byIds([id], (some) =>
      db.from("transactions").select("id, occurred_on, kind, description, amount, payment_method, counterparty, installment_plan_id, installment_number, categories(name), subcategories(name)").in("id", some),
    )) as unknown as Row[];
    if (!row) {
      // Where it was shown, it is no longer.
      refresh();
      return "gone";
    }
    const { categories: category, subcategories: subcategory, ...rest } = row;
    const [[t], categories, extra, warranties] = await Promise.all([
      withInstallments(db, [{ ...rest, category: category?.name ?? "", subcategory: subcategory?.name ?? null }]),
      readCategories(db),
      details(db, [id]),
      row.kind === "expense" ? warrantiesOf(db, [id]) : new Map<string, Opened["warranties"]>(),
    ]);
    return { t, categories, extra: extra.get(id), warranties: warranties.get(id) ?? [] };
  } catch (error) {
    console.error("a transaction could not be opened", error instanceof Error ? error.message : error);
    return null;
  }
}

/** A read that failed, and not one that found nothing: with no category chosen, the id is refused as no id at all. */
const isUnread = (error: { code: string } | null) => error !== null && error.code !== "22P02";

/**
 * "Novo lançamento": one transaction or a card purchase in instalments, through add_transaction, or the same one every
 * month until the month that was chosen, through add_transaction_monthly, all or none.
 */
export async function createTransaction(prev: NewState, formData: FormData): Promise<NewState> {
  const { supabase } = await requireSession();
  const get = (k: string) => String(formData.get(k) ?? "").trim();
  const values: Values = {
    kind: oneOf(MONEY_KIND_KEYS, get("kind")) ?? "expense",
    date: get("date"),
    description: get("description").slice(0, 300),
    amount: get("amount").slice(0, 20),
    categoryId: get("category_id"),
    subcategoryId: get("subcategory_id"),
    method: get("payment_method"),
    bank: get("bank").slice(0, 40),
    installments: get("installments"),
    amountIsTotal: get("amount_is_total") === "1",
    counterparty: get("counterparty").slice(0, 120),
    repeat: get("repeat"),
  };
  const fail = (error: string): NewState => ({ error, values, tries: prev.tries + 1 });

  const amount = parseAmount(values.amount);
  const method = oneOf(PAYMENT_METHOD_KEYS, values.method);
  const card = values.kind === "expense" && method === "credit_card";
  const installments = card && values.installments ? Number(values.installments) : null;
  if (!isDate(values.date)) return fail("Escolha a data.");
  if (!values.description) return fail("Escreva a descrição.");
  if (amount === null || amount <= 0) return fail(ABOVE_ZERO);
  if (values.kind === "expense" && !method) return fail("Escolha a forma de pagamento.");
  if (installments !== null && !(Number.isInteger(installments) && installments >= 2 && installments <= 48)) {
    return fail("Parcelado: de 2 a 48 vezes.");
  }
  const every = values.repeat && installments === null ? repetition(values.date, values.repeat) : null;
  if (values.repeat && installments === null && !every) return fail("Repetir todo mês: escolha um dos doze meses depois da data.");
  const { data: category, error: noCategory } = await supabase
    .from("categories")
    .select("id")
    .eq("id", values.categoryId)
    .eq("kind", values.kind)
    .maybeSingle();
  if (isUnread(noCategory)) return fail("Não consegui salvar. Tente de novo.");
  if (!category) return fail("Escolha a categoria.");

  const given = {
    kind: values.kind,
    date: values.date,
    description: values.description,
    amount,
    categoryId: category.id as string,
    method,
    bank: card ? values.bank || null : null,
    counterparty: values.kind === "income" ? values.counterparty || null : null,
  };
  let ids: string[];
  let plan: string | null = null;
  try {
    if (every) ids = await addMonthly(supabase, given, every);
    else {
      const added = await addTransaction(supabase, { ...given, installments, amountIsTotal: values.amountIsTotal, source: "app" });
      ids = added.map((r) => r.transaction_id);
      plan = added[0]?.plan_id ?? null;
    }
  } catch (error) {
    console.error("createTransaction failed", error instanceof Error ? error.message : error);
    return fail(every ? "Não consegui salvar todos os meses, e nenhum foi lançado. Tente de novo." : "Não consegui salvar. Confira o valor e tente de novo.");
  }
  // It is launched by now: without its subcategory it stays, and the line that says so has the way back.
  const whole = !values.subcategoryId || (await setSubcategory(supabase, ids, values.subcategoryId));
  const launched: Launched = {
    to: listHref(monthRange(values.date.slice(0, 7))),
    text: !whole ? "Lançado, mas sem a subcategoria. Edite para escolher de novo." : every ? `${ids.length} lançamentos de ${values.description}` : `Lançado: ${values.description}`,
    ids,
    plan,
  };
  refresh();
  // The form keeps what was typed until that page is there.
  return { error: null, values, tries: prev.tries + 1, launched };
}

/** "Desfazer" after a launch: removes all that it created, and nothing else. */
export async function removeLaunched(ids: string[], plan: string | null): Promise<string | null> {
  const { supabase } = await requireSession();
  if (!Array.isArray(ids) || !ids.every(isId) || (plan !== null && !isId(plan))) return "Não consegui desfazer. Tente de novo.";
  const { error } = plan ? await supabase.rpc("delete_installment_plan", { p_plan_id: plan }) : await supabase.from("transactions").delete().in("id", ids);
  refresh();
  return error ? "Não consegui desfazer. Tente de novo." : null;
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

/** "Tetos por categoria": writes the limits that were changed in the dialog, and takes away those that were emptied. */
export async function saveLimits(_: string | null, formData: FormData): Promise<string | { done: { text: string } }> {
  const { supabase } = await requireSession();
  const all = (name: string) => formData.getAll(name).map(String);
  const [before, now] = [all("before"), all("limit")];
  const changed = changedLimits(all("category").map((category, i) => ({ category, before: before[i] ?? "", now: now[i] ?? "" })));
  if (!changed) return ABOVE_ZERO;

  const failed = "Não consegui salvar os tetos. Tente de novo.";
  // Row level security would let a deletion pass in silence, having deleted nothing.
  if ((await memberName()) === null || ![...changed.set.map((l) => l.category_id), ...changed.clear].every(isId)) return failed;
  const set = changed.set.length > 0 ? await supabase.from("category_limits").upsert(changed.set) : null;
  const cleared = changed.clear.length > 0 && !set?.error ? await supabase.from("category_limits").delete().in("category_id", changed.clear) : null;
  refresh();
  if (set?.error) return set.error.code === "23514" ? "Uma dessas categorias não existe mais, e nenhum teto foi salvo. Abra de novo." : failed;
  return cleared?.error ? "Só uma parte dos tetos foi salva. Tente de novo." : { done: { text: "Tetos salvos." } };
}

const LOST_COST = "Essa recorrência não existe mais.";

/** "Todo mês": saves a recurring cost, a new one when it has no id, whose id is then in the answer. Its name is what ties it to its transactions, so no two have the same. */
export async function saveRecurring(_: string | null, formData: FormData): Promise<string | null | { done: { text: string }; id?: string }> {
  const { supabase } = await requireSession();
  const get = (k: string) => String(formData.get(k) ?? "").trim();
  const id = get("id");
  const name = get("name").slice(0, 120).trim();
  const day = get("due_day") ? Number(get("due_day")) : null;
  const amountKind = oneOf(Object.keys(AMOUNT_KINDS) as AmountKind[], get("amount_kind"));
  const method = oneOf(PAYMENT_METHOD_KEYS, get("payment_method"));
  if (!name) return "Escreva o nome.";
  if (day !== null && !(Number.isInteger(day) && day >= 1 && day <= 31)) return "O dia do mês vai de 1 a 31. Deixe vazio para o que vem no cartão.";
  if (!amountKind) return "Escolha se o valor é fixo ou variável.";
  if (!method) return "Escolha a forma de pagamento.";

  const failed = "Não consegui salvar a recorrência. Tente de novo.";
  const [category, others, launched] = await Promise.all([
    supabase.from("categories").select("id").eq("id", get("category_id")).eq("kind", "expense").maybeSingle(),
    supabase.from("recurring_costs").select("id, name"),
    supabase.from("transactions").select("id").eq("kind", "expense").filter("description", "imatch", describedBy(name)).limit(1),
  ]);
  if (!category.data) return "Escolha a categoria.";
  if (others.error) return failed;
  if (others.data.some((r) => r.id !== id && sameName(r.name as string, name))) return "Já existe uma recorrência com esse nome.";

  const row = { name, category_id: category.data.id as string, due_day: day, amount_kind: amountKind, payment_method: method };
  const { data, error } = await (id ? supabase.from("recurring_costs").update(row).eq("id", id) : supabase.from("recurring_costs").insert(row)).select("id");
  refresh();
  if (error) return failed;
  if (data.length === 0) return LOST_COST;
  const text = !launched.error && launched.data.length === 0 ? "Salvo. Nenhum lançamento tem essa descrição ainda." : null;
  if (!id) return { done: { text: text ?? "Salvo." }, id: data[0].id as string };
  return text ? { done: { text } } : null;
}

/** "Pausar" and "Reativar". */
export async function setRecurringActive(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const { data, error } = await supabase
    .from("recurring_costs")
    .update({ is_active: formData.get("active") === "1" })
    .eq("id", String(formData.get("id") ?? ""))
    .select("id");
  refresh();
  if (error) return "Não consegui mudar a recorrência. Tente de novo.";
  return data.length === 0 ? LOST_COST : null;
}

/** Deletes a recurring cost, and none of its transactions. */
export async function deleteRecurring(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const { error } = await supabase.from("recurring_costs").delete().eq("id", String(formData.get("id") ?? ""));
  refresh();
  return error ? "Não consegui apagar a recorrência. Tente de novo." : null;
}

/** "Compras parceladas": "Apagar parcelamento" deletes every instalment, past and future, and the plan. */
export async function deletePlan(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const { error } = await supabase.rpc("delete_installment_plan", { p_plan_id: String(formData.get("id") ?? "") });
  refresh();
  return error ? "Não consegui apagar o parcelamento. Tente de novo." : null;
}

const LOST_SUBCATEGORY = "Essa subcategoria não existe mais nesta categoria. Escolha de novo.";

/** Edits one transaction; for an instalment, that row only. */
export async function updateTransaction(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const id = String(formData.get("id") ?? "");
  const { data: row, error: unread } = await supabase.from("transactions").select("id, kind").eq("id", id).maybeSingle();
  if (unread) return "Não consegui salvar o lançamento. Tente de novo.";
  if (!row) return "Esse lançamento não existe mais.";

  const occurredOn = String(formData.get("occurred_on") ?? "");
  const description = String(formData.get("description") ?? "").trim().slice(0, 300);
  const amount = parseAmount(String(formData.get("amount") ?? ""));
  const method = oneOf(PAYMENT_METHOD_KEYS, formData.get("payment_method"));
  // The bank belongs to a card expense only; a known name, or the one a statement brought (kept as it was).
  const bankField = String(formData.get("bank") ?? "").trim().slice(0, 40);
  const bank = row.kind === "expense" && method === "credit_card" && bankField ? bankField : null;
  const { data: category, error: noCategory } = await supabase
    .from("categories")
    .select("id")
    .eq("id", String(formData.get("category_id") ?? ""))
    .eq("kind", row.kind)
    .maybeSingle();
  // An expense always has a payment method; an income may have none.
  if (!description) return "Escreva a descrição.";
  if (!isDate(occurredOn)) return "Escolha a data.";
  if (amount === null) return "O valor precisa ser um número, como 50 ou 1.234,56.";
  if (isUnread(noCategory)) return "Não consegui salvar o lançamento. Tente de novo.";
  if (!category) return "Escolha a categoria.";
  if (row.kind === "expense" && !method) return "Escolha a forma de pagamento.";

  // Of the category in the same form; the database refuses one of another.
  const sub = String(formData.get("subcategory_id") ?? "");
  if (sub && !isId(sub)) return LOST_SUBCATEGORY;
  // Who paid is of an income only; emptied, there is none.
  const payer = row.kind === "income" && formData.has("counterparty") ? { counterparty: String(formData.get("counterparty")).trim().slice(0, 120).trim() || null } : {};

  const { error } = await supabase
    .from("transactions")
    .update({ occurred_on: occurredOn, description, amount, category_id: category.id, subcategory_id: sub || null, payment_method: method, bank, ...payer })
    .eq("id", id);
  refresh();
  if (error?.code === "23503") return LOST_SUBCATEGORY;
  return error ? "Não consegui salvar o lançamento. Tente de novo." : null;
}

export async function deleteTransaction(_: string | null, formData: FormData): Promise<string | null> {
  const { supabase } = await requireSession();
  const { error } = await supabase.from("transactions").delete().eq("id", String(formData.get("id") ?? ""));
  refresh();
  return error ? "Não consegui excluir o lançamento. Tente de novo." : null;
}
