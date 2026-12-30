/**
 * The order of a list, said by its heads: what a head that sorts says, in a table and over a list, and the three heads of
 * the lists of the trips, "Data", "Nome" and "Valor". Values are compared and never added up. No imports, no secrets;
 * tested in list-order.test.ts.
 */

export const [UP, DOWN] = ["de A a Z", "de Z a A"];

/**
 * What a head that sorts says: with the rows in an `order`, what a press on it gives (`next`), which way its values stand
 * now, and the whole of its name for a screen reader. `pair`: the order that a press gives, and that of the press after
 * it; `ways`: each order in words; `ascending`: those that begin with the first letter, or with the least.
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

const WAYS = {
  recente: "da mais recente para a mais antiga",
  antiga: "da mais antiga para a mais recente",
  "a-z": UP,
  "z-a": DOWN,
  maior: "do maior para o menor",
  menor: "do menor para o maior",
};
export type Order = keyof typeof WAYS;
/** Each head with the order that the first press gives, and that of the press after it. */
const PAIRS = { Data: ["recente", "antiga"], Nome: ["a-z", "z-a"], Valor: ["maior", "menor"] } as const satisfies Record<string, readonly [Order, Order]>;
export type OrderHead = keyof typeof PAIRS;
export const ORDER_HEADS = Object.keys(PAIRS) as OrderHead[];
export const orderHead = (head: OrderHead, order: Order) => saysSort<Order>(head, PAIRS[head], order, WAYS, ["antiga", "a-z", "menor"]);
/** Whether a list in this order may be parted by its days or its years. */
export const isByDate = (order: Order) => order === "recente" || order === "antiga";

/** What a line is put in order by: its day, its name, and the amount that it shows; null for what it has not. */
export type Ordered = { on: string | null; name: string; value: number | null };

/** As a person reads: accents and capitals aside, and "Dia 2" before "Dia 10". */
const names = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true });
/** What a line has not stands last, whichever way the others go. */
const lacking = <V>(a: V | null, b: V | null, compare: (a: V, b: V) => number) => (a === null || b === null ? Number(a === null) - Number(b === null) : compare(a, b));

/** The lines in an order; what is the same in it goes by day, the latest first, and then by name. */
export function putInOrder<T>(list: T[], order: Order, of: (line: T) => Ordered): T[] {
  const latest = (a: Ordered, b: Ordered) => lacking(a.on, b.on, (x, y) => (x < y ? 1 : x > y ? -1 : 0));
  const byName = (a: Ordered, b: Ordered) => lacking(a.name || null, b.name || null, names.compare);
  const by: Record<Order, (a: Ordered, b: Ordered) => number> = {
    recente: latest,
    antiga: (a, b) => lacking(a.on, b.on, (x, y) => (x < y ? -1 : x > y ? 1 : 0)),
    "a-z": byName,
    "z-a": (a, b) => lacking(a.name || null, b.name || null, (x, y) => names.compare(y, x)),
    maior: (a, b) => lacking(a.value, b.value, (x, y) => y - x),
    menor: (a, b) => lacking(a.value, b.value, (x, y) => x - y),
  };
  return list
    .map((line) => ({ line, is: { ...of(line), name: of(line).name.trim() } }))
    .sort((a, b) => by[order](a.is, b.is) || latest(a.is, b.is) || byName(a.is, b.is))
    .map(({ line }) => line);
}
