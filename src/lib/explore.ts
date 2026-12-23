import {
  type Category,
  type Period,
  type TotalRow,
  listOf,
  methodLabel,
  monthLabel,
  monthName,
  monthRange,
  monthsOf,
  payerParam,
  periodParams,
  readPayer,
  shiftMonth,
  NO_PAYER,
} from "./finance.ts";
import { counted } from "./text.ts";
import { MONEY_KIND_KEYS, type MoneyKind, PAYMENT_METHOD_KEYS, type PaymentMethod, oneOf } from "./vocab.ts";

// "Explorar": one payer, description, category or search, month by month. No amount is worked out here: every one comes
// from `finance_totals`; the code only says which months have nothing.

export const EXPLORE = "/financas/explorar";
/** Where its list has a month, for the link under the chart. */
export const monthId = (month: string) => `mes-${month}`;

/** What the page is about: one kind, and any of the filters. */
export type Explored = {
  kind: MoneyKind;
  /** Who paid, "" for the incomes with no payer: only of incomes. */
  payer: string | null;
  /** The whole description, as it is written. */
  description: string | null;
  category: Category | null;
  method: PaymentMethod | null;
  query: string | null;
};

/** What an address of "Explorar" says; incomes when it names no kind. */
export function readExplored(param: (name: string) => string, categories: Category[]): Explored {
  const kind = oneOf(MONEY_KIND_KEYS, param("tipo")) ?? "income";
  return {
    kind,
    payer: kind === "income" ? readPayer(param("de")) : null,
    description: param("descricao") || null,
    category: categories.find((c) => c.kind === kind && c.id === param("categoria")) ?? null,
    method: oneOf(PAYMENT_METHOD_KEYS, param("forma")),
    query: param("q") || null,
  };
}

/** The same, as an address writes it, without the period. */
export function exploredParams(e: Partial<Explored> & { kind: MoneyKind }): Record<string, string> {
  const all = { tipo: e.kind, de: payerParam(e.payer), descricao: e.description, categoria: e.category?.id, forma: e.method, q: e.query };
  return Object.fromEntries(Object.entries(all).filter((p): p is [string, string] => Boolean(p[1])));
}

/** From a page of Finanças that shows a period to "Explorar": what is asked there, in the period that comes along. */
export const exploreHref = (e: (Partial<Explored> & { kind: MoneyKind }) | null, p: Period) => `${EXPLORE}?${new URLSearchParams({ ...(e ? exploredParams(e) : {}), ...periodParams(exploredPeriod(p)) })}`;

/** The chips under the title, one for each filter in use: its words, and the address that is left without it. */
export function chipsOf(e: Explored): { label: string; without: Record<string, string> }[] {
  const chip = (key: keyof Explored, label: string | null) => (label ? [{ label, without: exploredParams({ ...e, [key]: null }) }] : []);
  return [
    ...chip("payer", e.payer === "" ? NO_PAYER : e.payer && `De: ${e.payer}`),
    ...chip("description", e.description),
    ...chip("category", e.category && `Categoria: ${e.category.name}`),
    ...chip("method", e.method && methodLabel(e.method)),
    ...chip("query", e.query && `Busca: ${e.query}`),
  ];
}

/** The period that comes along from Finanças: what is inside one month says nothing month by month, so it becomes the twelve that end with it. */
export function exploredPeriod(p: Period): Period {
  const [first, last] = [p.from.slice(0, 7), p.to.slice(0, 7)];
  return first === last ? { from: `${shiftMonth(last, -11)}-01`, to: monthRange(last).to } : p;
}

/**
 * Of the months that `finance_totals` gave, the oldest first: the ones that are counted, from the first that has something
 * to that of the day `until`, and those of them that have nothing.
 */
export function countedMonths(rows: Pick<TotalRow, "label">[], until: string) {
  const months = rows.length > 0 ? monthsOf({ from: `${rows[0].label}-01`, to: until }) : [];
  const has = new Set(rows.map((r) => r.label));
  return { months, empty: months.filter((m) => !has.has(m)) };
}

const NAMED = 6;

/**
 * "Nada em março e agosto de 2031.": the months with nothing, six named at most, and the current one (`now`) by itself, as
 * it is not over. Null when there is none, or when they are not fewer than the months with something: then what is
 * looked at does not come every month, and nothing is missing.
 */
export function emptyWords({ months, empty }: { months: string[]; empty: string[] }, now: string) {
  if (empty.length === 0 || empty.length * 2 >= months.length) return null;
  const over = empty.filter((m) => m !== now);
  const named = over.slice(0, NAMED);
  const years = [...new Set(named.map((m) => m.slice(0, 4)))].map((y) => `em ${listOf(named.filter((m) => m.startsWith(y)).map(monthName))} de ${y}`);
  const more = over.length > NAMED ? [`em mais ${counted(over.length - NAMED, "mês", "meses")}`] : [];
  return [over.length > 0 ? `Nada ${listOf([...years, ...more])}.` : null, empty.includes(now) ? `Nada ainda em ${monthName(now)}.` : null].filter(Boolean).join(" ");
}

export type ExploredMonth = { month: string; name: string; total: number; items: number };

/** Every month of a period, with nothing in the ones that `finance_totals` did not give. */
export function everyExplored(rows: TotalRow[], p: Period): ExploredMonth[] {
  const of = new Map(rows.map((r) => [r.label, r]));
  return monthsOf(p).map((month) => ({ month, name: monthLabel(month), total: of.get(month)?.total ?? 0, items: of.get(month)?.items ?? 0 }));
}
