import { type Plan, type PlanOrder, PLAN_ORDERS, bareMoney, cents, monthLabel, monthName, monthShort, orderPlans, paidOf, shiftMonth, sum } from "./finance.ts";
import { DOWN, UP, saysSort } from "./list-order.ts";
import { counted } from "./text.ts";
import { type PriceChange, type Recurring, changedFirst, costOf, monthOfRow } from "./recurring.ts";

// "Compromissos". On a computer, two tables that are whole on the page, each put in another order by its heads: the order of
// each is in the address by a name of its own, so that one keeps its order when the other changes. On a phone, two lists.
// The one figure that is made here is what is still to pay of all the purchases, in cents, from what each has left.

/** The names of what the address says: the order of the purchases, that of "Todo mês", and which chart is shown. */
export const PLANS_BY = "ordem";
export const COSTS_BY = "ordem-mes";
export const CHART = "grafico";

const by = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const named = (a: string, b: string) => a.localeCompare(b, "pt-BR");
const pick = <O extends string>(all: Record<O, unknown>, asked: string | null, first: O): O => (asked && Object.hasOwn(all, asked) ? (asked as O) : first);

/** The orders of "Compras parceladas": the three that a phone has, by the names that they have there, and the others. */
const PLAN_WAYS = {
  termina: "da que termina antes para a que termina depois",
  "termina-depois": "da que termina depois para a que termina antes",
  parcela: "da maior para a menor",
  "parcela-menor": "da menor para a maior",
  pagar: "do que mais falta para o que menos falta",
  "pagar-menos": "do que menos falta para o que mais falta",
  pagas: "de mais pagas para menos pagas",
  "pagas-menos": "de menos pagas para mais pagas",
  compra: UP,
  "compra-za": DOWN,
};
export type PlanSort = keyof typeof PLAN_WAYS;
const PLAN_UP: PlanSort[] = ["termina", "parcela-menor", "pagar-menos", "pagas-menos", "compra"];
const PLAN_PAIRS = {
  Compra: ["compra", "compra-za"],
  Pagas: ["pagas", "pagas-menos"],
  Última: ["termina", "termina-depois"],
  Falta: ["pagar", "pagar-menos"],
  Parcela: ["parcela", "parcela-menor"],
} as const satisfies Record<string, readonly [PlanSort, PlanSort]>;
export type PlanHead = keyof typeof PLAN_PAIRS;

export const readPlanSort = (asked: string | null) => pick<PlanSort>(PLAN_WAYS, asked, "termina");
export const planHead = (head: PlanHead, order: PlanSort) => saysSort<PlanSort>(head, PLAN_PAIRS[head], order, PLAN_WAYS, PLAN_UP);

/** The purchases in one of those orders. One that is over goes after the open ones, but where they are read by the instalment or by the name; equal ones stand as in the order that the table opens with. */
export function sortPlans(rows: Plan[], order: PlanSort): Plan[] {
  if (order === "termina" || order === "parcela" || order === "pagar") return orderPlans(rows, order satisfies PlanOrder);
  const over = (p: Plan) => Number(p.remaining === 0);
  const apart = (a: Plan, b: Plan) => over(a) - over(b);
  const first: Record<Exclude<PlanSort, PlanOrder>, (a: Plan, b: Plan) => number> = {
    "termina-depois": (a, b) => apart(a, b) || (over(a) ? by(a.last_on, b.last_on) : by(b.last_on, a.last_on)),
    "parcela-menor": (a, b) => cents(a.installment_amount) - cents(b.installment_amount),
    "pagar-menos": (a, b) => apart(a, b) || cents(a.remaining_amount) - cents(b.remaining_amount),
    pagas: (a, b) => apart(a, b) || b.paid - a.paid,
    "pagas-menos": (a, b) => apart(a, b) || a.paid - b.paid,
    compra: (a, b) => named(a.description, b.description),
    "compra-za": (a, b) => named(b.description, a.description),
  };
  // A sort keeps equal ones as they came.
  return orderPlans(rows, "termina").sort(first[order]);
}

/** "3 de 4", under a head that says "Pagas"; the whole of `paidOf` when the first instalments predate the records. */
export const paidShort = (p: Plan) => (p.total_is_known ? `${p.paid} de ${p.installments}` : paidOf(p));

/** The three orders that a phone offers; one that only a head gives is there the first of them. */
export const readPlanOrder = (asked: string | null): PlanOrder => pick<PlanOrder>(PLAN_ORDERS, asked, "termina");

/** The head of the purchases of a phone: what is left of all of them, how many they are, and the last month that has an instalment; null when none is open. */
export function stillOwed(plans: Plan[]) {
  const open = plans.filter((p) => p.remaining > 0);
  if (open.length === 0) return null;
  const last = open.map((p) => p.last_on).reduce((a, b) => (b > a ? b : a));
  return { left: sum(open.map((p) => p.remaining_amount)), words: `${counted(open.length, "compra", "compras")}, até ${monthLabel(last.slice(0, 7))}` };
}

/** "3/4", in the ring of a purchase; with a "+" when it had instalments before the records. */
export const ringWords = (p: Plan) => `${p.paid}/${p.installments}${p.total_is_known ? "" : "+"}`;

/** "até jan", under what it costs a month; with the year when that is not the next January to come: "até jan 28". */
export function untilWords(last: string, today: string) {
  const [month, now] = [last.slice(0, 7), today.slice(0, 7)];
  return `até ${monthShort(month)}${month >= now && month < shiftMonth(now, 12) ? "" : ` ${month.slice(2, 4)}`}`;
}

/** The orders of "Todo mês". The last has no head: it is that of the line that says how many changed. */
const COST_WAYS = {
  dia: "do primeiro ao último dia do mês",
  "dia-fim": "do último ao primeiro dia do mês",
  nome: UP,
  "nome-za": DOWN,
  categoria: UP,
  "categoria-za": DOWN,
  mes: "das que ainda não para as já pagas",
  "mes-pagas": "das já pagas para as que ainda não",
  valor: "do maior para o menor",
  "valor-menor": "do menor para o maior",
  mudou: "das que mudaram de preço para as outras",
};
export type CostSort = keyof typeof COST_WAYS;
const COST_UP: CostSort[] = ["dia", "nome", "categoria", "mes", "valor-menor"];
const COST_PAIRS = {
  Nome: ["nome", "nome-za"],
  Categoria: ["categoria", "categoria-za"],
  Dia: ["dia", "dia-fim"],
  Mês: ["mes", "mes-pagas"],
  Valor: ["valor", "valor-menor"],
} as const satisfies Record<string, readonly [CostSort, CostSort]>;
export type CostHead = keyof typeof COST_PAIRS;

export const readCostSort = (asked: string | null) => pick<CostSort>(COST_WAYS, asked, "dia");
/** `label`: the word that the head shows, when it is the name of a month. */
export const costHead = (head: CostHead, order: CostSort, label: string = head) => saysSort<CostSort>(label, COST_PAIRS[head], order, COST_WAYS, COST_UP);

/** What a row is put in order by; null for what it does not have, which stands at the end both ways. */
const rank = (r: Recurring) => (r.last_on === null ? 1 : r.this_month_items > 0 ? 2 : 0);
const WORTH: Record<Exclude<CostSort, "mudou" | "nome" | "nome-za" | "categoria" | "categoria-za">, [(r: Recurring) => number | null, 1 | -1]> = {
  dia: [(r) => r.due_day, 1],
  "dia-fim": [(r) => r.due_day, -1],
  mes: [rank, 1],
  "mes-pagas": [rank, -1],
  valor: [(r) => inCents(costOf(r)), -1],
  "valor-menor": [(r) => inCents(costOf(r)), 1],
};
const inCents = (value: number | null) => (value === null ? null : cents(value));

/** The rows of "Todo mês" in one of those orders. `given`: as the server had them; `changes`: the latest first. Equal ones stand by day, and then by name. */
export function sortCosts<T extends Recurring>(given: T[], order: CostSort, changes: Pick<PriceChange, "id">[]): T[] {
  if (order === "mudou") return changedFirst(given, changes);
  const worth = (order: keyof typeof WORTH) => (a: Recurring, b: Recurring) => {
    const [of, way] = WORTH[order];
    const [x, y] = [of(a), of(b)];
    return x === null || y === null ? Number(x === null) - Number(y === null) : way * (x - y);
  };
  const day = worth("dia");
  const first: (a: Recurring, b: Recurring) => number =
    order === "nome"
      ? (a, b) => named(a.name, b.name)
      : order === "nome-za"
        ? (a, b) => named(b.name, a.name)
        : order === "categoria"
          ? (a, b) => named(a.category, b.category)
          : order === "categoria-za"
            ? (a, b) => named(b.category, a.category)
            : worth(order);
  return [...given].sort((a, b) => first(a, b) || day(a, b) || named(a.name, b.name) || by(a.id, b.id));
}

/** The current month of a row, under a head that says which it is: what `monthOfRow` says, without the name of the month (`rest`, for a screen reader). */
export function monthShortly(r: Recurring, today: string) {
  const month = monthOfRow(r, today);
  const rest = month.state === "never" ? "" : ` em ${monthName(today)}`;
  return { ...month, text: rest ? month.text.slice(0, -rest.length) : month.text, rest };
}

/** One that should have been launched by now: the day it is usually paid has passed in this month, and it is not on the card, whose statement brings it. The same rule as that of "Pede atenção". */
export const lacksLaunch = (r: Recurring, today: string) =>
  r.is_active && r.payment_method !== "credit_card" && r.average !== null && r.this_month_items === 0 && (r.due_day ?? Number(r.last_on?.slice(8, 10))) < Number(today.slice(8, 10));

/** The rows of a phone: those that ask for something first, and then the others, by day. */
export function asksFirst<T extends Recurring>(given: T[], changes: Pick<PriceChange, "id">[], today: string): T[] {
  const asks = (r: Recurring) => Number(lacksLaunch(r, today) || changes.some((c) => c.id === r.id));
  return sortCosts(given, "dia", changes).sort((a, b) => asks(b) - asks(a));
}

/** "era 39,90", after the name of one whose price changed. */
export const wasWords = (c: Pick<PriceChange, "before_amount">) => `era ${bareMoney(c.before_amount)}`;
