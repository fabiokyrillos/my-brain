import type { SupabaseClient } from "@supabase/supabase-js";
import { fold } from "@/lib/text";
import { addDays } from "@/lib/time";
import { PAYMENT_METHODS, type MoneyKind, type PaymentMethod } from "@/lib/vocab";

/**
 * Reads of the household's money, shared by the Finanças page and the agent's tools.
 * Every figure comes from the SQL functions of migration 20261221021939; code only formats and,
 * for a balance, subtracts two of them. No secret here: every read goes through the caller's client, and the
 * import page's preview imports formatMoney in the browser.
 */

/**
 * The imported records are complete up to this date; later months hold only what was entered since.
 * Removed, with everything that reads it, once the owner says the records are caught up.
 */
export const RECORDS_COMPLETE_UNTIL = "2026-06-30";

/** True when a period ends after the last complete day of the records. */
export const isPartial = (to: string) => to > RECORDS_COMPLETE_UNTIL;

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** Brazilian reais, the one place money is written: "R$ 1.234,56". */
export function formatMoney(value: number) {
  return BRL.format(value).replace(/\u00a0/g, " ");
}

/** Cents, so amounts are added and subtracted without floating-point drift. */
export const cents = (value: number) => Math.round(value * 100);

/** received − spent, from two totals the database returned. */
export function difference(received: number, spent: number) {
  return (cents(received) - cents(spent)) / 100;
}

/** "2026-06" → "junho de 2026". */
export function monthLabel(month: string) {
  return new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${month}-15T12:00:00Z`),
  );
}

/** "2026-06-05" → "5 de jun." */
export function shortDate(date: string) {
  return new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${date}T12:00:00Z`),
  );
}

/** First and last day of a `YYYY-MM` month. */
export function monthRange(month: string) {
  return { from: `${month}-01`, to: addDays(`${shiftMonth(month, 1)}-01`, -1) };
}

/** The `YYYY-MM` month `n` months after `month`. */
export function shiftMonth(month: string, n: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

export const methodLabel = (method: string | null) =>
  method ? (PAYMENT_METHODS[method as PaymentMethod] ?? method) : "—";

/** Case and accents ignored: "alimentacao" matches "Alimentação". */
export { fold };

export const escapeLike = (value: string) => value.replace(/[\\%_]/g, (c) => `\\${c}`);

export type Category = { id: string; kind: MoneyKind; name: string; is_active: boolean };

export async function readCategories(db: SupabaseClient): Promise<Category[]> {
  const { data } = await db.from("categories").select("id, kind, name, is_active").order("name");
  return (data ?? []) as Category[];
}

/** The category whose name matches what the person said, or null; never a guess. */
export function matchCategory(categories: Category[], name: string, kind?: MoneyKind | null) {
  const wanted = fold(name);
  return categories.find((c) => fold(c.name) === wanted && (!kind || c.kind === kind)) ?? null;
}

export type Filters = {
  from: string | null;
  to: string | null;
  kind: MoneyKind | null;
  category: string | null;
  method: PaymentMethod | null;
  query: string | null;
  includeFuture?: boolean;
};

const args = (f: Filters) => ({
  p_from: f.from,
  p_to: f.to,
  p_kind: f.kind,
  p_category: f.category,
  p_method: f.method,
  p_query: f.query ? escapeLike(f.query) : null,
  p_include_future: f.includeFuture ?? false,
});

export type TotalRow = { label: string; total: number; items: number };

/** `finance_totals`: one kind (expense unless given), grouped one way. */
export async function totals(db: SupabaseClient, f: Filters, group: "category" | "month" | "method" | "description" | "total") {
  const { data, error } = await db.rpc("finance_totals", { ...args(f), p_kind: f.kind ?? "expense", p_group: group });
  if (error) throw new Error(`finance_totals failed: ${error.message}`);
  return ((data ?? []) as TotalRow[]).map((r) => ({ ...r, total: Number(r.total), items: Number(r.items) }));
}

/** A period's single total for one kind; zero when it has no rows. */
export async function total(db: SupabaseClient, f: Filters) {
  const [row] = await totals(db, f, "total");
  return row ?? { label: "total", total: 0, items: 0 };
}

export type Transaction = {
  id: string;
  occurred_on: string;
  kind: MoneyKind;
  description: string;
  amount: number;
  category: string;
  payment_method: PaymentMethod | null;
  counterparty: string | null;
  installment_plan_id: string | null;
  installment_number: number | null;
  /** "3 de 10", or "parcela 3" when the plan's total is not known. */
  installment: string | null;
};

type ListRow = Omit<Transaction, "installment">;

/** `finance_list`, newest first. */
export async function listRows(db: SupabaseClient, f: Filters, limit: number): Promise<ListRow[]> {
  const { data, error } = await db.rpc("finance_list", { ...args(f), p_limit: limit });
  if (error) throw new Error(`finance_list failed: ${error.message}`);
  return (data ?? []) as ListRow[];
}

/** The same rows, with each instalment's place in its plan. */
export async function withInstallments(db: SupabaseClient, rows: ListRow[]): Promise<Transaction[]> {
  const planIds = [...new Set(rows.map((r) => r.installment_plan_id).filter((id): id is string => Boolean(id)))];
  const { data: plans } = planIds.length
    ? await db.from("installment_plans").select("id, installments").in("id", planIds)
    : { data: [] };
  const sizeOf = new Map((plans ?? []).map((p) => [p.id as string, p.installments as number | null]));

  return rows.map((r) => {
    const size = r.installment_plan_id ? sizeOf.get(r.installment_plan_id) : null;
    const installment = r.installment_number
      ? size
        ? `${r.installment_number} de ${size}`
        : `parcela ${r.installment_number}`
      : null;
    return { ...r, amount: Number(r.amount), installment };
  });
}

export const list = async (db: SupabaseClient, f: Filters, limit: number) => withInstallments(db, await listRows(db, f, limit));

export type Plan = {
  plan_id: string;
  description: string;
  installment_amount: number;
  installments: number;
  total_is_known: boolean;
  paid: number;
  remaining: number;
  remaining_amount: number;
  first_on: string;
  next_on: string | null;
  last_on: string;
};

/** `installment_overview`: open plans, or every plan with `onlyOpen` false. */
export async function plans(db: SupabaseClient, query: string | null, onlyOpen: boolean): Promise<Plan[]> {
  const { data, error } = await db.rpc("installment_overview", {
    p_query: query ? escapeLike(query) : null,
    p_only_open: onlyOpen,
  });
  if (error) throw new Error(`installment_overview failed: ${error.message}`);
  return ((data ?? []) as Plan[]).map((p) => ({
    ...p,
    installment_amount: Number(p.installment_amount),
    remaining_amount: Number(p.remaining_amount),
  }));
}

/** "4 de 10 pagas", or "4 pagas de pelo menos 6" when the first instalments predate the records. */
export function paidOf(p: Plan) {
  return p.total_is_known ? `${p.paid} de ${p.installments} pagas` : `${p.paid} pagas de pelo menos ${p.installments}`;
}

/** An amount typed by a person, "1.234,56" or "1234.56", to two decimals; null when it is not a non-zero number. */
export function parseAmount(text: string) {
  let s = text.replace(/R\$|\s/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  if (!/^-?\d+(\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  return n !== 0 && Math.abs(n) < 1e10 ? n : null;
}

/** The rows `add_transaction` created. */
export type Added = { transaction_id: string; plan_id: string | null; number: number | null; on_date: string; row_amount: number };

export type NewTransaction = {
  kind: MoneyKind;
  date: string;
  description: string;
  amount: number;
  categoryId: string;
  method: PaymentMethod | null;
  installments: number | null;
  amountIsTotal: boolean;
  source: "app" | "whatsapp";
  bank: string | null;
  counterparty: string | null;
};

/** Every money write of the form and the conversation goes through `add_transaction`; it raises on bad input. */
export async function addTransaction(db: SupabaseClient, t: NewTransaction): Promise<Added[]> {
  const card = t.kind === "expense" && t.method === "credit_card";
  const { data, error } = await db.rpc("add_transaction", {
    p_kind: t.kind,
    p_occurred_on: t.date,
    p_description: t.description,
    p_amount: t.amount,
    p_category_id: t.categoryId,
    p_payment_method: t.method,
    p_installments: card && t.installments && t.installments > 1 ? t.installments : null,
    p_amount_is_total: t.amountIsTotal,
    p_source: t.source,
    p_bank: card ? t.bank : null,
    p_counterparty: t.kind === "income" ? t.counterparty : null,
  });
  if (error) throw new Error(`add_transaction failed: ${error.message}`);
  return ((data ?? []) as Added[])
    .map((r) => ({ ...r, row_amount: Number(r.row_amount) }))
    .sort((a, b) => (a.number ?? 1) - (b.number ?? 1));
}

/** The sum of some amounts, in cents. */
export const sum = (values: number[]) => values.reduce((s, v) => s + cents(v), 0) / 100;

/** `finance_totals` by month, from tomorrow to twelve months ahead: what the instalments already commit. */
export async function committed(db: SupabaseClient, today: string) {
  const from = addDays(today, 1);
  const to = `${Number(today.slice(0, 4)) + 1}${today.slice(4).replace("-02-29", "-02-28")}`;
  return totals(db, { from, to, kind: "expense", category: null, method: null, query: null, includeFuture: true }, "month");
}

export type Details = {
  id: string;
  bank: string | null;
  statement_text: string | null;
  statement_imports: { bank: string; invoice_due_on: string; file_name: string | null } | null;
};

/** What `finance_list` does not return: the card's bank, the statement's own text and the import a row came from. */
export async function details(db: SupabaseClient, ids: string[]) {
  if (ids.length === 0) return new Map<string, Details>();
  const { data } = await db
    .from("transactions")
    .select("id, bank, statement_text, statement_imports(bank, invoice_due_on, file_name)")
    .in("id", ids);
  return new Map(((data ?? []) as unknown as Details[]).map((d) => [d.id, d]));
}
