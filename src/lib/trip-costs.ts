import type { SupabaseClient } from "@supabase/supabase-js";
import { type Plan, type TotalRow, difference, formatMoney, noneLast, plans } from "./finance.ts";
import { rows } from "./house.ts";
import { NONE, type Subcategory } from "./subcategories.ts";
import { counted } from "./text.ts";
import { addDays, shortDay } from "./time.ts";
import { WHOLE, writePart } from "./trip-parts.ts";

/**
 * What a trip cost, shared by the trip's "Custos" and the agent's tools. A purchase counts whole, all its instalments
 * included. Every amount comes from `trip_purchases` and `trip_spend` (migration 20261223114910), by subcategory
 * from `trip_breakdown`, and that of one
 * instalment from `installment_overview`; the one figure made here is what is still to come due (`toCome`), in cents,
 * tested in trip-costs.test.ts. A purchase is given to a trip and taken back only by `set_purchase_trip`.
 */

type Db = SupabaseClient;
type Refused = { error: string };

export type Purchase = {
  transaction_id: string;
  plan_id: string | null;
  first_on: string;
  description: string;
  total: number;
  installments: number;
  installments_paid: number;
  /** The trip it is of, by hand or by its date. */
  trip_id: string | null;
  /** Given by hand, or there by its date; of no trip because someone said so ("none"), or because nobody has said (null). */
  how: "linked" | "dates" | "none" | null;
  /** What each instalment is; null for a purchase in one payment. */
  each: number | null;
};
export type Spend = { trip_id: string; total: number; paid: number; purchases: number; by_hand: number };

// Reads.

/**
 * The purchases of a trip, newest first; or, with `addable`, those that can be given to it: the ones of "Viagens" that
 * are of no trip, also when someone said so, and the ones that another trip has only by its dates. `asked`: the purchases
 * in instalments, for who reads both.
 */
export async function readPurchases(db: Db, trip: string, addable = false, asked: Promise<Plan[]> = plans(db, null, false)): Promise<Purchase[]> {
  const all = db.rpc("trip_purchases").select("transaction_id, plan_id, first_on, description, total, installments, installments_paid, trip_id, how");
  const [found, known] = await Promise.all([
    rows<Omit<Purchase, "each">>(
      (addable ? all.or(`trip_id.is.null,and(how.eq.dates,trip_id.neq.${trip})`) : all.eq("trip_id", trip)).order("first_on", { ascending: false }).order("description").order("transaction_id"),
      "trip_purchases",
    ),
    asked,
  ]);
  const each = new Map(known.map((p) => [p.plan_id, p.installment_amount]));
  return found.map((p) => ({ ...p, total: Number(p.total), each: p.plan_id && p.installments > 1 ? (each.get(p.plan_id) ?? null) : null }));
}

/** What each trip with a purchase cost, by the trip's id. */
export const readSpend = async (db: Db) =>
  new Map((await rows<Spend>(db.rpc("trip_spend"), "trip_spend")).map((s) => [s.trip_id, { ...s, total: Number(s.total), paid: Number(s.paid) }]));

/** "Com o quê": the purchases of a trip by subcategory, those with none last; nothing when none has one. */
export async function readBreakdown(db: Db, trip: string): Promise<TotalRow[]> {
  const found = await rows<TotalRow>(db.rpc("trip_breakdown", { p_trip: trip }), "trip_breakdown");
  return found.some((r) => r.label) ? noneLast(found.map((r) => ({ ...r, total: Number(r.total), items: Number(r.items) }))) : [];
}

type Bought = Pick<Purchase, "transaction_id" | "plan_id">;
type Named = { id: string; installment_plan_id: string | null; subcategories: Subcategory };
/** The subcategory of each purchase that has one, by its `transaction_id`. */
export type Subcategories = Map<string, Subcategory>;

/** The same, out of the transactions that have one, by day: of a purchase in instalments, the first that an instalment has, as in `trip_breakdown`. */
export function subcategoriesOf(purchases: Bought[], found: Named[]): Subcategories {
  const first = new Map<string, Subcategory>();
  for (const t of found) {
    const purchase = t.installment_plan_id ?? t.id;
    if (!first.has(purchase)) first.set(purchase, t.subcategories);
  }
  return new Map(purchases.flatMap((p) => {
    const its = first.get(p.plan_id ?? p.transaction_id);
    return its ? [[p.transaction_id, its] as const] : [];
  }));
}

export async function readSubcategories(db: Db, purchases: Bought[]) {
  const of = (column: "id" | "installment_plan_id", ids: string[]) =>
    inBatches(ids, 50, (some) =>
      rows<Named>(
        db.from("transactions").select("id, installment_plan_id, subcategories!inner(id, name)").in(column, some).order("occurred_on").order("created_at"),
        "transactions",
      ),
    );
  const [single, parts] = await Promise.all([
    of("id", purchases.flatMap((p) => (p.plan_id ? [] : p.transaction_id))),
    of("installment_plan_id", purchases.flatMap((p) => p.plan_id ?? [])),
  ]);
  return subcategoriesOf(purchases, [...single, ...parts]);
}

// One row of "Com o quê", chosen: a row is a name, as `trip_breakdown` gives it, and "" is what has none.

/** What an address calls a row: the id of its subcategory, or that of `NONE`. */
export const idOfRow = (row: Pick<TotalRow, "label">, of: Subcategories) => (row.label ? [...of.values()].find((s) => s.name === row.label)?.id : NONE.id);

/** The row that an address asks for (`asked`); null, for every purchase, when the trip has no such row, or only one. */
export function chosenRow(asked: string, rows: TotalRow[], of: Subcategories): TotalRow | null {
  if (rows.length < 2) return null;
  const its = [NONE, ...of.values()].find((s) => s.id === asked);
  return rows.find((r) => r.label === its?.name) ?? null;
}

/** The purchases of a row, in the order they had; every one with none chosen. */
export const ofRow = <T extends Bought>(purchases: T[], row: TotalRow | null, of: Subcategories) =>
  row ? purchases.filter((p) => (of.get(p.transaction_id)?.name ?? NONE.name) === row.label) : purchases;

/** How many purchases of "Viagens" are of no trip and nobody has said that they are of none. */
export async function countLoose(db: Db) {
  const { count, error } = await db.rpc("trip_purchases", undefined, { head: true, count: "exact" }).is("trip_id", null).is("how", null);
  if (error) throw new Error("trip_purchases failed");
  return count ?? 0;
}

// Words.

/** What is still to come due. */
export const toCome = (s: Pick<Spend, "total" | "paid">) => Math.max(difference(s.total, s.paid), 0);

export const purchaseCount = (n: number) => counted(n, "compra", "compras");
/** Beside the title of the purchases: how many the trip has, and before it how many are of the chosen row, "2 de 5". */
export const ofTotal = (all: number, row: Pick<TotalRow, "items"> | null) => (row ? `${row.items} de ${all}` : purchaseCount(all));

/** "10x de R$ 432,00"; nothing for a purchase in one payment. */
export const eachText = (p: Pick<Purchase, "installments" | "each">) =>
  p.installments > 1 ? (p.each === null ? `${p.installments} parcelas` : `${p.installments}x de ${formatMoney(p.each)}`) : null;
/** "5 pagas". */
export const paidText = (n: number) => (n === 0 ? "nenhuma paga" : counted(n, "paga", "pagas"));

type Days = { trip_id: string; starts_on: string | null; ends_on: string | null };

/** The day of a purchase on the page of its trip: "8 jan", with the year when it is not the trip's. */
export function purchaseDay(day: string, t: Pick<Days, "starts_on" | "ends_on">) {
  const ofTrip = t.starts_on && t.ends_on && day.slice(0, 4) >= t.starts_on.slice(0, 4) && day.slice(0, 4) <= t.ends_on.slice(0, 4);
  // A trip over New Year has two years: outside its own days, the year is said.
  const plain = ofTrip && (t.starts_on!.slice(0, 4) === t.ends_on!.slice(0, 4) || (day >= t.starts_on! && day <= t.ends_on!));
  return plain ? shortDay(day) : datedDay(day);
}
/** "8 jan 2025", always with its year. */
export const datedDay = (day: string) => shortDay(day, "none");

/** The same day a year before; the last of February for a 29th. */
function yearBefore(day: string) {
  const same = `${Number(day.slice(0, 4)) - 1}${day.slice(4)}`;
  return addDays(same, 0) === same ? same : addDays(same, -1);
}

/**
 * "Antes desta viagem": from the day after the trip before this one ended, or twelve months before this one starts when
 * there is none, to its last day. Null for a trip with no dates.
 */
export function daysBefore(t: Days, trips: Days[]) {
  const { starts_on: starts, ends_on: ends } = t;
  if (!starts || !ends) return null;
  const last = trips.flatMap((x) => (x.trip_id !== t.trip_id && x.ends_on && x.ends_on <= starts ? [x.ends_on] : [])).sort().at(-1);
  const from = last ? addDays(last, 1) : yearBefore(starts);
  return { from: from < starts ? from : starts, to: ends };
}

// Writes: each purchase is named by its first transaction, and goes with every instalment of its plan.

const AT_ONCE = 10;
async function inBatches<T, R>(list: T[], size: number, run: (some: T[]) => Promise<R[]>) {
  const all: R[] = [];
  for (let i = 0; i < list.length; i += size) all.push(...(await run(list.slice(i, i + size))));
  return all;
}

/** What a person had said of a purchase inside a trip: one of its cities, or `WHOLE`. The database forgets it when the purchase changes trip. */
type SaidIn = { trip: string; part: string };
/** What is stored of a purchase: the trip it was given to by hand, or that it is of no trip; with neither, its date says. */
type Standing = { trip: string | null; none: boolean; said: SaidIn | null };
/** How "Desfazer" leaves a purchase: given by hand to the trip of the page, of no trip, or as its date says; and what had been said of it. */
export type Back = { id: string; to: "hand" | "none" | "dates"; said?: SaidIn };
const BY_DATE: Standing = { trip: null, none: false, said: null };
const OF_NONE: Standing = { trip: null, none: true, said: null };
const same = (a: Standing, b: Standing) => a.trip === b.trip && a.none === b.none && a.said?.trip === b.said?.trip && a.said?.part === b.said?.part;
/** The way back to where a purchase of no other trip stood. */
const wayBack = (id: string, was: Standing): Back => ({ id, to: was.trip ? "hand" : was.none ? "none" : "dates", ...(was.said ? { said: was.said } : {}) });

/** How each stands; a purchase that is gone is not there. */
async function standings(db: Db, ids: string[]) {
  type Stored = { id: string; trip_id: string | null; trip_none: boolean; trip_city_id: string | null; trip_whole: boolean };
  const found = await inBatches(ids, 50, (some) => rows<Stored>(db.from("transactions").select("id, trip_id, trip_none, trip_city_id, trip_whole").in("id", some), "transactions"));
  // One that is in a trip by its date does not name it: what was said is of that one.
  const unnamed = found.filter((t) => !t.trip_id && (t.trip_city_id || t.trip_whole)).map((t) => t.id);
  const byDate = new Map((await inBatches(unnamed, 50, (some) => rows<{ transaction_id: string; trip_id: string | null }>(db.rpc("trip_purchases").select("transaction_id, trip_id").in("transaction_id", some), "trip_purchases"))).map((p) => [p.transaction_id, p.trip_id]));
  return new Map(
    found.map((t): [string, Standing] => {
      const [trip, part] = [t.trip_id ?? byDate.get(t.id), t.trip_whole ? WHOLE : t.trip_city_id];
      return [t.id, { trip: t.trip_id, none: t.trip_none, said: trip && part ? { trip, part } : null }];
    }),
  );
}

/** Writes one purchase, whole, and then what was said of it; false when it failed, or when nobody knows. */
async function write(db: Db, id: string, { trip, none, said }: Standing) {
  const { error } = none ? await db.rpc("set_purchase_no_trip", { p_transaction_id: id }) : await db.rpc("set_purchase_trip", { p_transaction_id: id, p_trip_id: trip });
  if (error) console.error(none ? "set_purchase_no_trip failed" : "set_purchase_trip failed", error.code);
  if (error || !said) return !error;
  const refused = await writePart(db, said.trip, [id], said.part);
  // The city left the trip in the meantime, or the purchase is no longer of its days: there is nothing to say again.
  return refused === null || refused === "P0002";
}
const writeAll = async (db: Db, list: { id: string; to: Standing }[]) => !(await inBatches(list, AT_ONCE, (some) => Promise.all(some.map((c) => write(db, c.id, c.to))))).includes(false);

const UNKNOWN = "Não consegui concluir. Veja na lista como ficou e tente de novo.";
/** Writes all or none. When one fails every one is put back as it was, that one too: it may have been written and its answer lost. The words for the person, or null. */
async function move(db: Db, list: { id: string; to: Standing; was: Standing }[], failed: string) {
  if (await writeAll(db, list)) return null;
  return (await writeAll(db, list.map(({ id, was }) => ({ id, to: was })))) ? `${failed} Nada mudou; tente de novo.` : UNKNOWN;
}

/**
 * Gives purchases to a trip, all or none; one said to be of no trip too. One already given to it is left as it is, and one
 * that was given to another trip in the meantime is not taken from it: `left` counts these and those that are gone.
 */
export async function addPurchases(db: Db, trip: string, asked: string[]): Promise<{ added: Back[]; already: number; left: number } | Refused> {
  const ids = [...new Set(asked)];
  const now = await standings(db, ids);
  const free = ids.flatMap((id) => {
    const was = now.get(id);
    return was && was.trip === null ? [{ id, was, to: { trip, none: false, said: null } }] : [];
  });
  const already = ids.filter((id) => now.get(id)?.trip === trip).length;
  const error = await move(db, free, "Não consegui adicionar as compras.");
  if (error) return { error };
  return { added: free.map(({ id, was }) => wayBack(id, was)), already, left: ids.length - free.length - already };
}

/** What the person reads after it. */
export function addedWords({ added, already, left }: { added: number; already: number; left: number }) {
  const out = left > 0 ? `${left === 1 ? "1 não entrou" : `${left} não entraram`}: já ${left === 1 ? "é" : "são"} de outra viagem, ou não ${left === 1 ? "existe" : "existem"} mais` : null;
  const done = added > 0 ? counted(added, "compra adicionada", "compras adicionadas") : already > 0 ? "Já estava tudo na viagem" : null;
  return [done, out].filter(Boolean).join(". ");
}

type Found = Pick<Purchase, "trip_id" | "how">;
const FAILED = "Não consegui tirar da viagem.";

/**
 * Takes one purchase out of a trip, whichever way it is there. One that its date puts in it is said to be of no trip; one
 * given by hand is taken back, and is of no trip too when its date would still put it in this one. All of it or none.
 * `back` is null when it had left already.
 */
export async function takeOut(db: Db, trip: string, id: string): Promise<{ text: string; back: Back | null } | Refused> {
  /** Which trip it is of, by the rule of the database. */
  const find = async () => (await rows<Found>(db.rpc("trip_purchases").select("trip_id, how").eq("transaction_id", id), "trip_purchases")).at(0) ?? null;
  // What was said of it is read before: the database forgets it with the trip.
  const [first, stood] = await Promise.all([find(), standings(db, [id])]);
  if (first?.trip_id !== trip) return { text: "Já tinha saído da viagem", back: null };
  const was: Standing = { ...(first.how === "linked" ? { trip, none: false } : BY_DATE), said: stood.get(id)?.said ?? null };
  try {
    let now: Found | null = first;
    if (first.how === "linked") {
      if (!(await write(db, id, BY_DATE))) throw new Error(FAILED);
      now = await find();
    }
    if (now?.trip_id === trip && now.how === "dates") {
      if (!(await write(db, id, OF_NONE))) throw new Error(FAILED);
      now = null;
    }
    return { text: outWords(now), back: wayBack(id, was) };
  } catch {
    return { error: (await write(db, id, was).catch(() => false)) ? `${FAILED} Nada mudou; tente de novo.` : UNKNOWN };
  }
}

/** What the person reads after it. `now`: where the purchase is, when that was left to its date. */
export const outWords = (now: Found | null) => (now?.trip_id && now.how === "dates" ? "Tirada desta viagem. Pelas datas, é de outra" : "Compra tirada da viagem");

/** "Desfazer": each as it was, all or none. One given to another trip since, or that is gone, is left alone. False when that is every one. */
export async function putBack(db: Db, trip: string, asked: Back[]): Promise<boolean | Refused> {
  const now = await standings(db, asked.map((b) => b.id));
  const mine = asked.flatMap(({ id, to, said = null }) => {
    const was = now.get(id);
    return was && (was.trip === null || was.trip === trip) ? [{ id, was, to: { ...(to === "hand" ? { trip, none: false } : to === "none" ? OF_NONE : BY_DATE), said } }] : [];
  });
  const error = await move(db, mine.filter((m) => !same(m.was, m.to)), "Não consegui desfazer.");
  return error ? { error } : mine.length > 0;
}
