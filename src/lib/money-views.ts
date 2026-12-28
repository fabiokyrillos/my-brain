import {
  type Category,
  type Period,
  type TotalRow,
  listOf,
  methodLabel,
  monthLabel,
  monthName,
  monthOf,
  monthRange,
  monthsOf,
  namedMonth,
  payerParam,
  periodParams,
  periodWords,
  readPayer,
  readPeriod,
  shiftMonth,
  NO_PAYER,
} from "./finance.ts";
import { readYear, yearBefore } from "./year-analysis.ts";
import { NONE, NO_SUBCATEGORY, type Subcategory } from "./subcategories.ts";
import { MONEY_KIND_KEYS, type MoneyKind, LIST_ORDERS, LIST_ORDER_KEYS, type ListOrder, PAYMENT_METHOD_KEYS, type PaymentMethod, oneOf } from "./vocab.ts";

// The tabs of Finanças: what their addresses say, and where an address of before leads. Only "Lançamentos" has filters
// and a list; its three views show the same transactions. No amount is worked out here.

export const TABS = { resumo: "/financas", lancamentos: "/financas/lancamentos", analise: "/financas/analise" } as const;
/** "Compromissos", a page of its own that "Resumo" leads to. */
export const COMMITMENTS = "/financas/compromissos";
export type MoneyTab = keyof typeof TABS;
export const LIST = TABS.lancamentos;
/** "Análise" of a year, beside the one before it. */
export const analysisHref = (year: number) => address(TABS.analise, { ano: String(year), com: String(yearBefore(year)) });
/** The name of its form, which "Limpar filtros" clears from outside. */
export const FILTERS = "filtros";

/** An address with its parameters, without the empty ones. */
export const address = (path: string, params: Record<string, string>) => {
  const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value)).toString();
  return query ? `${path}?${query}` : path;
};

// The views of "Lançamentos" (`visao`), and what "Agrupado" groups by (`por`).
export const VIEWS = { lista: "Lista", meses: "Mês a mês", grupos: "Agrupado" } as const;
export type View = keyof typeof VIEWS;
export const GROUPS = { quem: "De quem", categoria: "Categoria", subcategoria: "Subcategoria", descricao: "Descrição" } as const;
export type Group = keyof typeof GROUPS;

/** What "Lançamentos" is asked for, beside the period: any of the filters. */
export type Asked = {
  kind: MoneyKind | null;
  category: Category | null;
  /** One of that category, or `NONE` for what has none. */
  subcategory: Subcategory | null;
  /** Who paid, "" for the incomes with no payer: only of incomes. */
  payer: string | null;
  /** The whole description, as it is written. */
  description: string | null;
  method: PaymentMethod | null;
  query: string | null;
};

/** What an address asks for. An expense has nobody who paid it; and "nobody" alone would be every expense, so it is asked of the incomes. */
export function readAsked(param: (name: string) => string, categories: Category[]): Asked {
  const word = (name: string) => param(name).trim();
  const tipo = oneOf(MONEY_KIND_KEYS, word("tipo"));
  const payer = tipo === "expense" ? null : readPayer(word("de"));
  const kind = tipo ?? (payer === "" ? "income" : null);
  const category = categories.find((c) => c.id === word("categoria") && (!kind || c.kind === kind)) ?? null;
  return {
    kind,
    category,
    subcategory: (category && [...category.subcategories, NONE].find((s) => s.id === word("subcategoria"))) ?? null,
    payer,
    // Looked for as it is written, its spaces too.
    description: param("descricao") || null,
    method: oneOf(PAYMENT_METHOD_KEYS, word("forma")),
    query: word("q") || null,
  };
}

/** The same, as an address writes it. */
export function askedParams(a: Partial<Asked>): Record<string, string> {
  const all = { tipo: a.kind, categoria: a.category?.id, subcategoria: a.subcategory?.id, de: payerParam(a.payer), descricao: a.description, forma: a.method, q: a.query };
  return Object.fromEntries(Object.entries(all).filter((p): p is [string, string] => Boolean(p[1])));
}

// The order of the list (`ordem`) and its pages. It is no filter: "Limpar filtros" leaves it, and only a phone, whose list has no head to say it, shows it among the chips.

/** The order that an address asks for: the first of them when it says none, or one that does not exist. */
export const readOrder = (param: (name: string) => string): ListOrder => oneOf(LIST_ORDER_KEYS, param("ordem").trim()) ?? "newest";
/** The same, as an address writes it. */
export const orderParams = (order: ListOrder): Record<string, string> => (order === "newest" ? {} : { ordem: order });

export const [UP, DOWN] = ["de A a Z", "de Z a A"];
const WAYS: Record<ListOrder, string> = {
  newest: "do mais recente para o mais antigo",
  oldest: "do mais antigo para o mais recente",
  largest: "do maior para o menor",
  smallest: "do menor para o maior",
  name_up: UP,
  name_down: DOWN,
  category_up: UP,
  category_down: DOWN,
  method_up: UP,
  method_down: DOWN,
};
/** The heads of the table, each of which puts it in an order: the one that a press gives, and the one of the press after it. */
const SORTS = {
  Data: ["newest", "oldest"],
  Descrição: ["name_up", "name_down"],
  Categoria: ["category_up", "category_down"],
  Forma: ["method_up", "method_down"],
  Valor: ["largest", "smallest"],
} as const;
export const HEADS = Object.keys(SORTS) as SortedBy[];
/** The orders that begin with the first letter, or with the least. */
const ASCENDING: ListOrder[] = ["oldest", "smallest", "name_up", "category_up", "method_up"];
export type SortedBy = keyof typeof SORTS;

/**
 * What a head that sorts says, in any table that has them: with the rows in an `order`, what a press on it gives (`next`),
 * which way its values stand now, and the whole of its name for a screen reader. `pair`: the order that a press gives, and
 * that of the press after it; `ways`: each order in words; `ascending`: those that begin with the first letter, or with the least.
 */
export function saysSort<O extends string>(head: string, [first, second]: readonly [O, O], order: O, ways: Record<O, string>, ascending: readonly O[]) {
  const on = order === first || order === second;
  const next = order === first ? second : first;
  return {
    next,
    sort: on ? (ascending.includes(order) ? ("ascending" as const) : ("descending" as const)) : undefined,
    name: `${head}${on ? `, ${ways[order]}` : ""}; ordenar ${ways[next]}`,
  };
}

/** One of those heads, with the list in an order. */
export const headOf = (head: SortedBy, order: ListOrder) => saysSort<ListOrder>(head, SORTS[head], order, WAYS, ASCENDING);

/** How many a page has: from the newest a page is of whole days, in the other orders of this many rows. */
export const PAGE = 40;
/** How many pages these are, one at least. */
export const pagesOf = (count: number) => Math.max(Math.ceil(count / PAGE), 1);
/** The page that an address asks for (`pagina`), of the ones there are: the last one when it is beyond, the first when it is none. */
export const readPage = (asked: string, count: number) => (/^\d+$/.test(asked.trim()) ? Math.min(Math.max(Number(asked), 1), pagesOf(count)) : 1);
export const pageParams = (page: number): Record<string, string> => (page > 1 ? { pagina: `${page}` } : {});

/** What the foot of the list calls the page before and the page after: from the newest, a page is of days. */
export const footWords = (order: ListOrder) => (order === "newest" ? ["Mais recentes", "Mais antigos"] : ["Anteriores", "Próximos"]);

/** "Maior valor, página 2 de 5": what the list shows, said to a screen reader when it changes. */
export const shownWords = (order: ListOrder, page: number, pages: number) => (pages > 1 ? `${LIST_ORDERS[order]}, página ${page} de ${pages}` : LIST_ORDERS[order]);

/** The order of what is there to choose from: when not all of them fit, they are the newest ones, whatever the order. */
export const choosingOrder = (order: ListOrder, count: number, most: number): ListOrder => (count > most ? "newest" : order);

/** The one kind of what is asked for: the one that was chosen, or that of a category or of a payer; null when both are there. */
export const kindOf = (a: Asked) => a.kind ?? a.category?.kind ?? (a.payer !== null ? "income" : null);

/**
 * The way to "Lançamentos": a period, what is asked for, one of its views, what it groups by, and the order of the list, which
 * the other views keep. The period is written as it was chosen, also for "Mês a mês", which makes twelve months of one
 * (`inView`) when it is read: so the way back to the list finds the period that the list had.
 */
export function listHref(p: Period, a: Partial<Asked> = {}, view: View = "lista", { by, order = "newest" }: { by?: Group; order?: ListOrder } = {}) {
  return address(LIST, { ...periodParams(p), ...askedParams(a), visao: view === "lista" ? "" : view, por: by ?? "", ...orderParams(order) });
}

/** What the top bar of a phone says of "Lançamentos" once its head has gone up: "Lançamentos · dezembro", with the year when it is another one. */
export function passedWords(p: Period, today: string) {
  const month = monthOf(p);
  return `Lançamentos · ${month ? namedMonth(month, today) : periodWords(p)}`;
}

/** Where what speaks of a month leads: "Resumo", or "Lançamentos" when it speaks of something in it. `asked`: as an address writes it; what was spent or received is said by "Resumo" too. */
export const monthHref = (month: string, asked: Record<string, string> = {}) =>
  Object.keys(asked).some((name) => name !== "tipo") ? address(LIST, { mes: month, ...asked }) : address(TABS.resumo, { mes: month });

type Read = { month: string | null; asked: Record<string, string> };
/**
 * Where an answer leads, by what was read for it: the one month of all of it, with what was asked for when that is one
 * thing. The order of a list is part of it, and what was only added up has none; two orders of the same are none.
 */
export function chipOf(read: Read[]): { month: string; asked?: Record<string, string> } | null {
  const month = read[0]?.month;
  if (!month || read.some((r) => r.month !== month)) return null;
  const all = read.map(({ asked: { ordem, ...asked } }) => ({ ordem, asked }));
  const [{ asked }] = all;
  if (all.some((r) => JSON.stringify(r.asked) !== JSON.stringify(asked))) return { month };
  const orders = [...new Set(all.flatMap((r) => r.ordem ?? []))];
  return { month, asked: { ...asked, ...(orders.length === 1 ? { ordem: orders[0] } : {}) } };
}

/** The chips after that of the period, one for each filter: its words, and what is asked for without it. The search has its field. */
export function chipsOf(a: Asked): { of: keyof Asked; label: string; without: Asked }[] {
  const chip = (of: keyof Asked, label: string | null, more: Partial<Asked> = {}) => (label ? [{ of, label, without: { ...a, [of]: null, ...more } }] : []);
  return [
    // "Sem pagador" is of the incomes only, and leaves with them.
    ...chip("kind", a.kind && { expense: "Despesas", income: "Receitas" }[a.kind], { payer: a.payer || null }),
    // So does a subcategory with its category.
    ...chip("category", a.category && `Categoria: ${a.category.name}`, { subcategory: null }),
    ...chip("subcategory", a.subcategory && (a.subcategory.name ? `Subcategoria: ${a.subcategory.name}` : NO_SUBCATEGORY)),
    ...chip("payer", a.payer === "" ? NO_PAYER : a.payer && `De: ${a.payer}`),
    ...chip("description", a.description),
    ...chip("method", a.method && methodLabel(a.method)),
  ];
}

/** "Mês a mês": what is inside one month says nothing month by month, so it becomes the twelve that end with it. */
export function inView(view: View, p: Period): Period {
  const [first, last] = [p.from.slice(0, 7), p.to.slice(0, 7)];
  return view === "meses" && first === last ? { from: `${shiftMonth(last, -11)}-01`, to: monthRange(last).to } : p;
}

/** Whether it is one thing that may be expected every month, so that a month without it says something: not a whole kind, nor both. */
export const isolates = (a: Asked) => kindOf(a) !== null && [a.category, a.payer, a.description, a.query].some((v) => v !== null);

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
 * "Meses sem nada: março e agosto. Dezembro ainda sem nada.": the months with nothing, six named at most, and the current
 * one (`now`) by itself, as it is not over. The year is said only when there are more than twelve to tell apart. Null when
 * there is none, or when they are not fewer than the months with something: then what is looked at does not come every
 * month, and nothing is missing.
 */
export function emptyWords({ months, empty }: { months: string[]; empty: string[] }, now: string) {
  if (empty.length === 0 || empty.length * 2 >= months.length) return null;
  const over = empty.filter((m) => m !== now);
  const named = over.slice(0, NAMED);
  const years = [...new Set(named.map((m) => m.slice(0, 4)))].map((y) => `${listOf(named.filter((m) => m.startsWith(y)).map(monthName))} de ${y}`);
  const names = [...(months.length > 12 ? years : named.map(monthName)), ...(over.length > NAMED ? [`mais ${over.length - NAMED}`] : [])];
  const current = monthName(now);
  return [
    over.length > 0 ? `${over.length === 1 ? "Mês" : "Meses"} sem nada: ${listOf(names)}.` : null,
    empty.includes(now) ? `${current[0].toUpperCase()}${current.slice(1)} ainda sem nada.` : null,
  ].filter(Boolean).join(" ");
}

export type OneMonth = { month: string; name: string; total: number; items: number };

/** Every month of a period, with nothing in the ones that `finance_totals` did not give. */
export function everyOne(rows: TotalRow[], p: Period): OneMonth[] {
  const of = new Map(rows.map((r) => [r.label, r]));
  return monthsOf(p).map((month) => ({ month, name: monthLabel(month), total: of.get(month)?.total ?? 0, items: of.get(month)?.items ?? 0 }));
}

/** The one kind that the months have, or null: with something of both there are two to draw, and with nothing none. */
export function onlyKind(months: Record<MoneyKind, number>[]): MoneyKind | null {
  const has = MONEY_KIND_KEYS.filter((kind) => months.some((m) => m[kind] > 0));
  return has.length === 1 ? has[0] : null;
}

/** What a month of the chart is in the list: the month, or the part of it that is in the period. */
export const partOf = (month: string, p: Period): Period => {
  const whole = monthRange(month);
  return { from: whole.from > p.from ? whole.from : p.from, to: whole.to < p.to ? whole.to : p.to };
};

/** What "Agrupado" can still group by, the first one shown: a thing already chosen has only itself, only an income has who paid it, and a category is seen by what it was spent on when it has subcategories. */
export function groupsOf(a: Asked): Group[] {
  const left: [Group, unknown][] = [["categoria", a.category], ["descricao", a.description]];
  const all: typeof left = kindOf(a) === "income" ? [["quem", a.payer], left[1], left[0]] : left;
  const within: Group[] = a.category && a.category.subcategories.length > 0 && !a.subcategory ? ["subcategoria"] : [];
  return [...within, ...all.filter(([, chosen]) => chosen === null).map(([group]) => group)];
}

/** Where a press on a row of "Agrupado" leads: only that row, and its kind, grouped by the next thing; or the list, when nothing is left to group by. */
export function pressed(p: Period, a: Asked, row: { kind: MoneyKind } & Partial<Asked>, order?: ListOrder) {
  const next: Asked = { ...a, ...row };
  return listHref(p, next, groupsOf(next).length > 0 ? "grupos" : "lista", { order });
}

const PERIOD = ["mes", "inicio", "fim"];

/**
 * Where a tab leads: to how it was left (`left`, tab-memory.ts), or, when it was not opened yet, to the same period.
 * "Resumo" takes only a month: that of the address, when what it shows is one; and "Lançamentos" that of "Resumo".
 */
export function tabHref(tab: MoneyTab, here: (name: string) => string, left: Partial<Record<MoneyTab, string>> = {}) {
  const was = left[tab];
  if (was !== undefined) return was ? `${TABS[tab]}?${was}` : TABS[tab];
  const month = tab === "lancamentos" && left.resumo !== undefined ? new URLSearchParams(left.resumo) : null;
  const param = month ? (name: string) => month.get(name) ?? "" : here;
  if (tab !== "resumo") return address(TABS[tab], Object.fromEntries(PERIOD.map((name) => [name, param(name)])));
  const one = param("visao") === "meses" ? null : monthOf(readPeriod(param, "2000-01-01", { from: "", to: "" }));
  return address(TABS.resumo, one ? { mes: one } : {});
}

/** What only a list has: before version 3 the page of the month had one. */
const OF_A_LIST = ["q", "tipo", "categoria", "forma", "de", "descricao", "selecao", "ate"];

/** Where an address of before leads now, with all that it asks for; null for one that is still right. */
export function movedTo(path: string, params: URLSearchParams): string | null {
  const param = (name: string) => params.get(name)?.trim() ?? "";
  // "Em números" was a part of "Retrospectiva" until version 4.9.
  if (path === "/nos") {
    if (param("ver") !== "retrospectiva" || param("parte") !== "numeros") return null;
    const year = readYear(param("ano"));
    return year === null ? TABS.analise : analysisHref(year);
  }
  // "Futuro" was a tab until version 4.2.
  if (path === "/financas/futuro") return address(COMMITMENTS, Object.fromEntries(params));
  const rest = Object.fromEntries([...params].filter(([name]) => name !== "ver"));
  // "Explorar" was of the incomes when its address named no kind.
  if (path === "/financas/explorar") return address(LIST, { ...rest, tipo: param("tipo") === "expense" ? "expense" : "income", visao: "meses" });
  if (path !== TABS.resumo) return null;
  if (["parcelas", "recorrencias"].includes(param("ver"))) return address(COMMITMENTS, rest);
  const month = monthOf(readPeriod(param, "2000-01-01"));
  return !month || OF_A_LIST.some(param) ? address(LIST, rest) : null;
}
