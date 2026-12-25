import { type Category, type Transaction, formatMoney, methodLabel, signedMoney, sum } from "./finance.ts";
import { NO_SUBCATEGORY, type Subcategory } from "./subcategories.ts";
import { counted } from "./text.ts";
import { longDay } from "./time.ts";
import type { MoneyKind, PaymentMethod } from "./vocab.ts";

// Several transactions changed at once: what the two steps of the sheet say, made from the rows that `finance_list` gave.

/** The most that is chosen, and changed, at once: the limit of `transactions_bulk_set`. */
export const MANY = 500;
/** What was seen is no longer so: another change came first. */
export const SELECTION_CHANGED = "A seleção mudou enquanto você conferia. Nada foi alterado.";

export type Chosen = Omit<Transaction, "installment">;

/** "1.240". */
export const thousands = (n: number) => new Intl.NumberFormat("pt-BR").format(n);
export const launched = (n: number) => `${thousands(n)} ${n === 1 ? "lançamento" : "lançamentos"}`;

const ofKind = (rows: Pick<Chosen, "kind" | "amount">[], kind: MoneyKind) => rows.filter((r) => r.kind === kind);

/** The amounts of what is chosen, each kind by itself, added up in cents; a kind that has none has no amount. */
export function amountsOf(rows: Pick<Chosen, "kind" | "amount">[]) {
  const [expenses, incomes] = [ofKind(rows, "expense"), ofKind(rows, "income")];
  return {
    spent: expenses.length > 0 ? formatMoney(sum(expenses.map((r) => r.amount))) : null,
    received: incomes.length > 0 ? signedMoney(sum(incomes.map((r) => r.amount))) : null,
  };
}

/** "de 3 de janeiro a 28 de novembro de 2026"; the first year too, when it is another one. */
function daysOf(rows: Pick<Chosen, "occurred_on">[]) {
  const days = rows.map((r) => r.occurred_on).sort();
  const [first, last] = [days[0], days[days.length - 1]];
  const end = `${longDay(last)} de ${last.slice(0, 4)}`;
  return first === last ? end : `de ${longDay(first, last.slice(0, 4))} a ${end}`;
}

/** An instalment of a purchase, whether or not its plan is known. */
export const isInstalment = (r: Pick<Chosen, "installment_plan_id" | "installment_number">) => Boolean(r.installment_plan_id || r.installment_number);

export type Summary = { count: number; kinds: string; days: string; spent: string | null; received: string | null; only: MoneyKind | null; /** The one category of all of them. */ category: string | null; instalments: number };

/** What is chosen: how many of each kind, their dates and their amounts. `only`: the kind of all of them, when it is one. */
export function summary(rows: Chosen[]): Summary {
  const [expenses, incomes] = [ofKind(rows, "expense").length, ofKind(rows, "income").length];
  return {
    count: rows.length,
    kinds: [expenses > 0 && counted(expenses, "despesa", "despesas"), incomes > 0 && counted(incomes, "receita", "receitas")].filter(Boolean).join(" e "),
    days: daysOf(rows),
    ...amountsOf(rows),
    only: expenses === 0 ? "income" : incomes === 0 ? "expense" : null,
    category: rows.every((r) => r.category === rows[0].category && r.kind === rows[0].kind) ? rows[0].category : null,
    instalments: rows.filter(isInstalment).length,
  };
}

/** The category whose subcategories the sheet offers: the new one when "Categoria" is ticked, once it is chosen, or else the one that all have. */
export const offeredOf = <T extends Pick<Category, "id" | "name" | "kind">>(all: T[], s: Pick<Summary, "only" | "category">, ticked: boolean, picked: string) =>
  all.find((c) => c.kind === s.only && (ticked ? c.id === picked : c.name === s.category)) ?? null;

/** What is to change, only the things ticked; an empty text takes the payer, the subcategory or the method of an income away. */
export type Changes = { category?: { id: string; name: string }; subcategory?: Subcategory; description?: string; method?: PaymentMethod | ""; payer?: string };

const VALUES = 6;
const NO_METHOD = "Sem forma de pagamento";
const NO_PAYER = "Sem pagador";
const methodName = (method: string | null | undefined) => (method ? methodLabel(method) : NO_METHOD);

export type Card = { name: string; now: string; more: string | null; to: string; already: string | null; note: string | null };

/** One thing that changes: its values of today, from the most common, and the new one. */
function card(name: string, values: string[], to: string, note: string | null = null) {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  const ordered = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt-BR"));
  const same = counts.get(to) ?? 0;
  return {
    same,
    card: {
      name,
      now: ordered.slice(0, VALUES).map(([v, n]) => `${v} (${n})`).join(" · "),
      more: ordered.length > VALUES ? `e mais ${ordered.length - VALUES}` : null,
      to,
      already: same > 0 ? (same === 1 ? "1 já está assim." : `${same} já estão assim.`) : null,
      note,
    },
  };
}

/** What the checking step shows. `nothing`: every one of them is already as it would be. */
export function review(rows: Chosen[], changes: Changes): { cards: Card[]; instalments: string | null; nothing: boolean } {
  const found: ReturnType<typeof card>[] = [];
  if (changes.category) {
    // A subcategory is of its category, and leaves with it.
    const { name } = changes.category;
    const leaving = changes.subcategory ? 0 : rows.filter((r) => r.subcategory && r.category !== name).length;
    const note = leaving === 0 ? null : rows.length === 1 ? "A subcategoria sai junto." : `A subcategoria de ${thousands(leaving)} deles sai junto.`;
    found.push(card("Categoria", rows.map((r) => r.category), name, note));
  }
  if (changes.subcategory) found.push(card("Subcategoria", rows.map((r) => r.subcategory ?? NO_SUBCATEGORY), changes.subcategory.name || NO_SUBCATEGORY));
  if (changes.description !== undefined) found.push(card("Descrição", rows.map((r) => r.description), changes.description));
  if (changes.method !== undefined) {
    // The bank is of the card only, and leaves with it.
    const leaving = changes.method === "credit_card" ? 0 : rows.filter((r) => r.payment_method === "credit_card").length;
    const note = leaving > 0 ? (leaving === 1 ? "1 hoje é no cartão: deixa de ter o banco do cartão." : `${leaving} hoje são no cartão: deixam de ter o banco do cartão.`) : null;
    found.push(card("Forma de pagamento", rows.map((r) => methodName(r.payment_method)), methodName(changes.method), note));
  }
  if (changes.payer !== undefined) found.push(card("De quem", rows.map((r) => r.counterparty?.trim() || NO_PAYER), changes.payer || NO_PAYER));
  const parts = rows.filter(isInstalment).length;
  return {
    cards: found.map((f) => f.card),
    instalments:
      parts === 0
        ? null
        : parts === 1
          ? "1 é parcela de uma compra parcelada: muda só essa parcela, não a compra inteira."
          : `${parts} são parcelas de compras parceladas: mudam só essas parcelas, não a compra inteira.`,
    nothing: found.every((f) => f.same === rows.length),
  };
}
