import type { SupabaseClient } from "@supabase/supabase-js";
import { listOf } from "./finance.ts";
import { rows } from "./house.ts";
import { CHANGED_SINCE } from "./put-off.ts";
import { counted } from "./text.ts";
import { shortDay } from "./time.ts";
import { shortRange } from "./trip-days.ts";

/**
 * What each city of a trip cost: of which city a purchase is, by its day or because a person said so, and the words of it.
 * Every amount comes from `trip_city_spend` and `trip_purchase_parts` (migration 20261230152248), and a purchase is said
 * to be of a city, or of the whole trip, only by `set_purchases_part`. No secrets; tested in trip-parts.test.ts.
 */

type Db = SupabaseClient;

/** What a person says of a purchase: the id of a city, that it is of the whole trip, or nothing, and then its day says it. */
export type Said = string;
export const WHOLE = "toda";
export const BY_DAY = "dia";
/** What nobody has said of a purchase made on a day of more than one city. */
export const OPEN = "definir";
export const WHOLE_LABEL = "Viagem toda";
export const OPEN_LABEL = "Para definir";

type Kind = "city" | "open" | "whole";
/** What a part of a trip cost: one of its cities, the whole of it, or what is still to be said. */
export type PartSpend = { part: Kind; city_id: string | null; total: number; purchases: number; by_hand: number };
/** Of what part a purchase is. `chosen`: a person said so; `cities`: those of its day, in the order of the itinerary. */
export type PurchasePart = { transaction_id: string; part: Kind; city_id: string | null; chosen: boolean; cities: string[] };
/** A city of a trip, with the days spent in it. */
export type TripCity = { id: string; name: string; days: string };

/** Whether a trip is told by city: it has two different ones. */
export const isByCity = (t: { cities: string[] }) => t.cities.length > 1;

// Reads.

export const readCitySpend = async (db: Db, trip: string) =>
  (await rows<PartSpend>(db.rpc("trip_city_spend", { p_trip: trip }), "trip_city_spend")).map((r) => ({ ...r, total: Number(r.total) }));
export const readParts = (db: Db, trip: string) =>
  rows<PurchasePart>(db.rpc("trip_purchase_parts", { p_trip: trip }).select("transaction_id, part, city_id, chosen, cities"), "trip_purchase_parts");

type StopOf = { city_id: string; starts_on: string; ends_on: string; cities: { name: string } };
export const readTripCities = async (db: Db, trip: string) =>
  citiesOf(await rows<StopOf>(db.from("trip_stops").select("city_id, starts_on, ends_on, cities(name)").eq("trip_id", trip).order("starts_on").order("ends_on"), "stops"));

/** The cities of some stops, once each, in the order of the first stop: "2 a 4 nov e 7 a 8 nov" for one that has two. */
export function citiesOf(stops: StopOf[]): TripCity[] {
  const of = new Map<string, { name: string; days: string[] }>();
  for (const s of stops) {
    const city = of.get(s.city_id) ?? { name: s.cities.name, days: [] };
    city.days.push(shortRange(s.starts_on, s.ends_on));
    of.set(s.city_id, city);
  }
  return [...of].map(([id, { name, days }]) => ({ id, name, days: listOf(days) }));
}

// The rows of "Por cidade", and one of them chosen.

/** What an address calls a row; that of what is still to be said is never asked for. */
const idOf = (p: { part: Kind; city_id: string | null }) => (p.part === "city" ? p.city_id! : p.part === "whole" ? WHOLE : OPEN);

export type PartRow = { id: string; name: string; under: string; total: number; purchases: number };
/** The cities that have a purchase, in the order of the itinerary, then the whole trip; and what is still to be said. */
export function partRows(spend: PartSpend[], cities: TripCity[]): { rows: PartRow[]; open: PartSpend | null } {
  const by = new Map(spend.map((s) => [idOf(s), s]));
  const row = (id: string, name: string, under: (s: PartSpend) => string): PartRow[] => {
    const s = by.get(id);
    return s ? [{ id, name, under: under(s), total: s.total, purchases: s.purchases }] : [];
  };
  return {
    rows: [...cities.flatMap((c) => row(c.id, c.name, (s) => `${c.days} · ${many(s.purchases)}`)), ...row(WHOLE, WHOLE_LABEL, wholeWords)],
    open: by.get(OPEN) ?? null,
  };
}

/** The row that an address asks for; null, for every purchase, when the trip has none of it. */
export const partAsked = (asked: string, all: PartRow[]) => all.find((r) => r.id === asked) ?? null;
/** The purchases of a row, in the order they had. */
export const ofPart = <T extends { transaction_id: string }>(purchases: T[], id: string, parts: Map<string, PurchasePart>) =>
  purchases.filter((p) => {
    const part = parts.get(p.transaction_id);
    return part !== undefined && idOf(part) === id;
  });

// Words.

const many = (n: number) => counted(n, "compra", "compras");

/** Under "Viagem toda": why they are there, when only their days say so. */
export const wholeWords = (s: Pick<PartSpend, "purchases" | "by_hand">) => (s.by_hand === 0 ? `${many(s.purchases)} fora dos dias da viagem` : many(s.purchases));

/** Of what part a purchase is, as its line and its sheet say it. `now`: a city, `WHOLE` or `OPEN`. */
export function partOf(p: PurchasePart, cities: TripCity[]) {
  const now = idOf(p);
  return { now, label: now === WHOLE ? WHOLE_LABEL : now === OPEN ? OPEN_LABEL : (cities.find((c) => c.id === now)?.name ?? OPEN_LABEL), chosen: p.chosen };
}

/** "3 compras de 2 nov, dia nas duas cidades"; "3 compras de dias em duas cidades" when they are of more than one day. */
export function openWords(open: { on: string; cities: string[] }[], cities: number) {
  const two = open.every((p) => p.cities.length === 2);
  const days = new Set(open.map((p) => p.on));
  if (days.size !== 1) return `${many(open.length)} de dias em ${two ? "duas cidades" : "mais de uma cidade"}`;
  return `${many(open.length)} de ${shortDay(open[0].on)}, dia ${two ? (cities === 2 ? "nas duas cidades" : "em duas cidades") : "em mais de uma cidade"}`;
}

/** Under the stops: what is in no city. Null when there is nothing. `money`: how an amount is written. */
export function restWords(spend: PartSpend[], money: (value: number) => string) {
  const of = (kind: Kind) => spend.find((s) => s.part === kind);
  const [open, whole] = [of("open"), of("whole")];
  const parts = [open && `${money(open.total)} para definir`, whole && `${money(whole.total)} da viagem toda`].filter((x) => typeof x === "string");
  return parts.length > 0 ? `Mais ${listOf(parts)}.` : null;
}

/** By day, in the order they come in. */
export function byDay<T extends { on: string; cities: string[] }>(open: T[]) {
  const days: { on: string; cities: string[]; purchases: T[] }[] = [];
  for (const p of open) {
    if (days.at(-1)?.on === p.on) days.at(-1)!.purchases.push(p);
    else days.push({ on: p.on, cities: p.cities, purchases: [p] });
  }
  return days;
}

/** The cities offered for some purchases: those of their days when all are of days with the same ones, else every city of the trip. */
export function offeredFor(chosen: { cities: string[] }[], cities: TripCity[]) {
  const sets = new Set(chosen.map((p) => p.cities.toSorted().join(" ")));
  return sets.size === 1 ? cities.filter((c) => chosen[0].cities.includes(c.id)) : cities;
}

/** What the person reads after it. `left`: how many are no longer in the trip. */
export function saidWords(n: number, to: Said, cities: { id: string; name: string }[], left = 0) {
  const done = to === BY_DAY ? (n === 1 ? "De volta ao dia da compra" : `${many(n)} de volta ao seu dia`) : to === WHOLE ? `${many(n)} da viagem toda` : `${many(n)} em ${cities.find((c) => c.id === to)?.name ?? "outra cidade"}`;
  return left > 0 ? `${done}. ${left === 1 ? "1 não está" : `${left} não estão`} mais na viagem` : done;
}

// Writes.

const AT_ONCE = 200;
const UNKNOWN = "Não consegui concluir. Veja na lista como ficou e tente de novo.";

/** Says one thing of some purchases of a trip, at most 200 at once; the code of the error, or null. */
export async function writePart(db: Db, trip: string, ids: string[], to: Said): Promise<string | null> {
  const { error } = await db.rpc("set_purchases_part", { p_trip: trip, p_transactions: ids, p_city: to === WHOLE || to === BY_DAY ? null : to, p_whole: to === WHOLE });
  if (error) console.error("set_purchases_part failed", error.code);
  return error ? error.code || "unknown" : null;
}

/** Those that are to say the same go together, 200 at a time. */
export function inParts(list: { id: string; to: Said }[]) {
  const by = new Map<Said, string[]>();
  for (const { id, to } of list) by.set(to, [...(by.get(to) ?? []), id]);
  return [...by].flatMap(([to, ids]) => Array.from({ length: Math.ceil(ids.length / AT_ONCE) }, (_, i) => ({ to, ids: ids.slice(i * AT_ONCE, (i + 1) * AT_ONCE) })));
}

/** What a person had said of each purchase of a trip. */
const saidNow = async (db: Db, trip: string) => new Map((await readParts(db, trip)).map((p) => [p.transaction_id, p.chosen ? idOf(p) : BY_DAY]));

type Change = { id: string; to: Said; was: Said };
/** All or none: when a part of them fails, every one is put back as it was, that part too, as it may have been written and its answer lost. The words for the person, or null. */
async function change(db: Db, trip: string, list: Change[], failed: string) {
  const write = async (some: { id: string; to: Said }[]) => {
    for (const { to, ids } of inParts(some)) if (await writePart(db, trip, ids, to)) return false;
    return true;
  };
  try {
    if (await write(list)) return null;
    // One that left the trip in the meantime would have all of its part refused.
    const now = await saidNow(db, trip);
    return (await write(list.filter((c) => now.has(c.id)).map(({ id, was }) => ({ id, to: was })))) ? `${failed} Nada mudou; tente de novo.` : UNKNOWN;
  } catch {
    return UNKNOWN;
  }
}

/** How "Desfazer" leaves a purchase (`to`), while it still says what was `said`. */
export type BackPart = { id: string; said: Said; to: Said };

/** Says of what city some purchases are, or `WHOLE`, or `BY_DAY`. One that left the trip in the meantime is left alone, and counted (`left`). */
export async function sayPart(db: Db, trip: string, asked: string[], to: Said): Promise<{ done: number; left: number; back: BackPart[] } | { error: string }> {
  const ids = [...new Set(asked)];
  const now = await saidNow(db, trip);
  const here = ids.filter((id) => now.has(id));
  const list = here.flatMap((id): Change[] => (now.get(id) === to ? [] : [{ id, to, was: now.get(id)! }]));
  const error = await change(db, trip, list, "Não consegui salvar.");
  return error ? { error } : { done: here.length, left: ids.length - here.length, back: list.map(({ id, was }) => ({ id, said: to, to: was })) };
}

/** "Desfazer": each as it was, all or none, and only while nobody said something else of any of them since. Null, or why not. */
export async function undoPart(db: Db, trip: string, asked: BackPart[]): Promise<string | null> {
  const now = await saidNow(db, trip);
  const here = asked.filter((b) => now.has(b.id));
  if (here.length === 0 || here.some((b) => ![b.said, b.to].includes(now.get(b.id)!))) return CHANGED_SINCE;
  return change(db, trip, here.flatMap(({ id, to }) => (now.get(id) === to ? [] : [{ id, to, was: now.get(id)! }])), "Não consegui desfazer.");
}
