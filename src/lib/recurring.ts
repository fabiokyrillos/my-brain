import type { SupabaseClient } from "@supabase/supabase-js";
import { formatMoney, lastTwelve, methodLabel, monthName, uncut } from "./finance.ts";
import { COMMITMENTS, address, listHref } from "./money-views.ts";
import { counted, isId } from "./text.ts";

// "Todo mês": what comes back every month. A recurring cost keeps no amount: its transactions are the expenses whose
// description is its name, and every figure is one that `recurring_overview` and `recurring_totals` give. Here they are
// only put in words; the one thing worked out is how many of the counted months are missing.

export type Recurring = {
  id: string;
  name: string;
  category: string;
  category_id: string;
  /** Null for what comes on the card. */
  due_day: number | null;
  amount_kind: string;
  payment_method: string;
  is_active: boolean;
  /** The complete months before the current one, from its first; and those of them that have it. */
  months_counted: number;
  months_paid: number;
  average: number | null;
  last_amount: number | null;
  last_on: string | null;
  this_month: number | null;
  this_month_items: number;
};

/** Where "Todo mês" is in "Compromissos", in an address. */
export const MONTHLY = "todo-mes";
/** What says in that address which of its two lists a phone shows: that one, or else the purchases in instalments. */
export const PART = "parte";
export const MONTHLY_HREF = `${address(COMMITMENTS, { [PART]: MONTHLY })}#${MONTHLY}`;

const orNull = (value: unknown) => (value === null || value === undefined ? null : Number(value));

/** `recurring_overview`: the active ones first, by day. */
export async function recurringCosts(db: SupabaseClient): Promise<Recurring[]> {
  const { data, error } = await db.rpc("recurring_overview");
  if (error) throw new Error(`recurring_overview failed: ${error.message}`);
  return ((data ?? []) as Recurring[]).map((r) => ({ ...r, average: orNull(r.average), last_amount: orNull(r.last_amount), this_month: orNull(r.this_month) }));
}

/** What the form of a launch takes from a cost (`custo`): never an amount. Null when there is no such cost. */
export async function readForLaunch(db: SupabaseClient, id: string) {
  if (!isId(id)) return null;
  const { data, error } = await db.from("recurring_costs").select("name, category_id, payment_method").eq("id", id).maybeSingle();
  if (error) throw new Error(`recurring cost to launch failed: ${error.message}`);
  return data && { description: data.name.trim(), categoryId: data.category_id, method: data.payment_method };
}

/** `recurring_totals`: the active ones together. */
export type RecurringTotals = { active: number; monthly_average: number; paid_this_month: number; this_month: number };
export async function recurringTotals(db: SupabaseClient): Promise<RecurringTotals> {
  const { data, error } = await db.rpc("recurring_totals").single();
  if (error) throw new Error(`recurring_totals failed: ${error.message}`);
  const t = data as RecurringTotals;
  return { ...t, monthly_average: Number(t.monthly_average), this_month: Number(t.this_month) };
}

/** One whose steady price changed in the current month or the two before it. `difference`: the new price less the old, as the function gives it. */
export type PriceChange = { id: string; name: string; changed_on: string; before_amount: number; amount: number; difference: number; went: "up" | "down" };

/** `recurring_changes`: the active ones only, the latest change first. */
export async function recurringChanges(db: SupabaseClient): Promise<PriceChange[]> {
  const { data, error } = await db.rpc("recurring_changes");
  if (error) throw new Error(`recurring_changes failed: ${error.message}`);
  return ((data ?? []) as PriceChange[]).map((c) => ({ ...c, before_amount: Number(c.before_amount), amount: Number(c.amount), difference: Number(c.difference) }));
}

/** The line of the head, for one or more. */
export const changedCount = (n: number) => `${n} ${n === 1 ? "mudou" : "mudaram"} de preço nos últimos meses`;

/** "subiu de R$ … para R$ … em novembro", and by how much a month. */
export const priceWords = (c: Pick<PriceChange, "changed_on" | "before_amount" | "amount" | "went">) =>
  `${c.went === "up" ? "subiu" : "baixou"} de ${uncut(c.before_amount)} para ${uncut(c.amount)} em ${monthName(c.changed_on)}`;
export const differenceWords = (c: Pick<PriceChange, "difference" | "went">) => `${uncut(Math.abs(c.difference))} a ${c.went === "up" ? "mais" : "menos"} por mês`;

/** The rows of "Todo mês": those that changed first, in the order of the changes, and the others as they were. */
export function changedFirst<T extends { id: string }>(rows: T[], changes: Pick<PriceChange, "id">[]): T[] {
  const first = changes.flatMap((c) => rows.find((r) => r.id === c.id) ?? []);
  return [...first, ...rows.filter((r) => !first.includes(r))];
}

export const AMOUNT_KINDS = { fixed: "Fixo", variable: "Variável" } as const;
export type AmountKind = keyof typeof AMOUNT_KINDS;

/** How many of the active ones are paid in the current month, and what that adds up to: null when none is. `short`: what a phone says. */
export const paidNow = (t: RecurringTotals, today: string) => ({
  short: `${t.paid_this_month} de ${t.active} ${t.active === 1 ? "paga" : "pagas"} em ${monthName(today)}`,
  said: `${t.paid_this_month} de ${t.active} já ${t.active === 1 ? "paga" : "pagas"} em ${monthName(today)}`,
  amount: t.paid_this_month > 0 ? formatMoney(t.this_month) : null,
});

/** The category, the day or "no cartão", and the way to pay. With no day and another way to pay, the way alone: it is not on the card. */
export function whatOf(r: Pick<Recurring, "category" | "due_day" | "payment_method">) {
  const card = r.payment_method === "credit_card";
  return [r.category, r.due_day ? `dia ${r.due_day}` : card ? "no cartão" : null, card ? null : methodLabel(r.payment_method)].filter(Boolean).join(" · ");
}

const missing = (r: Pick<Recurring, "months_counted" | "months_paid">) => r.months_counted - r.months_paid;

/** The current month of a row, and how many of the counted months are without it. */
export function monthOfRow(r: Recurring, today: string): { state: "paid" | "waiting" | "never"; text: string; missed: string | null } {
  if (r.last_on === null) return { state: "never", text: "sem lançamentos ainda", missed: null };
  const paid = r.this_month_items > 0;
  return {
    state: paid ? "paid" : "waiting",
    text: `${paid ? "pago" : "ainda não"} em ${monthName(today)}`,
    missed: missing(r) > 0 ? `faltou em ${missing(r)} de ${counted(r.months_counted, "mês", "meses")}` : null,
  };
}

/** The amount that stands for a cost: the last one when it is fixed, and else the average. */
export const costOf = (r: Pick<Recurring, "amount_kind" | "average" | "last_amount">) => (r.amount_kind === "fixed" ? r.last_amount : r.average);

/** What a row says that it costs: the last amount of a fixed one, the average of a variable one; null while there is none. */
export function amountOf(r: Pick<Recurring, "amount_kind" | "average" | "last_amount">): { value: string; note: string } | null {
  const value = costOf(r);
  return value === null ? null : { value: formatMoney(value), note: r.amount_kind === "fixed" ? "valor fixo" : "em média" };
}

/** The sentence of its dialog, and the one that says what is missing. */
export function paidWords(r: Pick<Recurring, "months_counted" | "months_paid">): { said: string; missed: string | null } {
  const { months_counted: all, months_paid: paid } = r;
  if (all === 0) return { said: "Ainda sem um mês inteiro para contar.", missed: null };
  if (paid === all) return { said: all === 1 ? "Paga no único mês contado." : `Paga nos ${all} meses contados.`, missed: null };
  return { said: all === 1 ? "Não foi paga no último mês." : `Paga em ${paid} dos últimos ${all} meses.`, missed: all === 1 ? null : `Faltou em ${missing(r)}.` };
}

/** "Ver mês a mês": the expenses with its name in the search, in the twelve months that end with the current one. */
export const monthsHref = (r: Pick<Recurring, "name">, today: string) => listHref(lastTwelve(today), { kind: "expense", query: r.name.trim() }, "meses");

/** "Lançar agora": the form of a new transaction, with the last amount of a fixed one. A refund is no amount to launch. */
export const launchHref = (r: Pick<Recurring, "name" | "category_id" | "payment_method" | "amount_kind" | "last_amount">) =>
  address("/financas/novo", {
    descricao: r.name.trim(),
    categoria: r.category_id,
    forma: r.payment_method,
    valor: r.amount_kind === "fixed" && r.last_amount !== null && r.last_amount > 0 ? r.last_amount.toFixed(2).replace(".", ",") : "",
  });

/** Two names of one recurring cost, as the database compares them with a description. */
export const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** A pattern (`~*`) that a description matches when it is this name, whatever the capitals and the spaces around it. */
export const describedBy = (name: string) => `^ *${name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} *$`;
