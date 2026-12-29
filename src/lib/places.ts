import { fold } from "./text.ts";
import { addDays } from "./time.ts";

/** After how many days without a visit a good place is worth remembering. */
const LONG = 90;

/**
 * "Faz tempo que não vamos": among the places not visited for more than 90 days, the one with the highest average, and
 * on a tie the one whose last visit is the oldest. A place without a rating is not one the two said was good. The
 * averages and the last visits come from `places_overview`; here they are only compared.
 */
export function longAway<T extends { last_visited_on: string | null; average_rating: number | null }>(places: T[], today: string): T | null {
  const since = addDays(today, -LONG);
  type Rated = T & { last_visited_on: string; average_rating: number };
  const away = places.filter((p): p is Rated => p.last_visited_on !== null && p.average_rating !== null && p.last_visited_on < since);
  return away.sort((a, b) => b.average_rating - a.average_rating || a.last_visited_on.localeCompare(b.last_visited_on))[0] ?? null;
}

type Known = { place_id: string; name: string; neighborhood: string | null; wants_to_go: boolean; visits: number; last_visited_on: string | null; average_rating: number | null };

/** "Quero ir" and "Já fomos". A place that was visited and is wanted again is in both; one that is neither closes the second, so that none is hidden. */
export const partsOfPlaces = <T extends Known>(places: T[]) => ({ wanted: places.filter((p) => p.wants_to_go), been: places.filter((p) => p.visits > 0 || !p.wants_to_go) });

/** The orders of "Já fomos", the first of them the one it opens in. */
export const PLACE_ORDERS = { recentes: "Mais recentes", avaliados: "Mais bem avaliados", nome: "Nome" };
export type PlaceOrder = keyof typeof PLACE_ORDERS;

const byName = (a: Known, b: Known) => a.name.localeCompare(b.name, "pt-BR");
/** What is not known comes after all that is. */
const last = <V>(a: V | null, b: V | null, known: (a: V, b: V) => number) => (a === null || b === null ? Number(a === null) - Number(b === null) : known(a, b));

/** The places in one of those orders: a place never visited after those that were, one with no average after those that have it. */
export const orderPlaces = <T extends Known>(places: T[], order: PlaceOrder) =>
  [...places].sort(
    (a, b) =>
      (order === "recentes" ? last(a.last_visited_on, b.last_visited_on, (x, y) => y.localeCompare(x)) : order === "avaliados" ? last(a.average_rating, b.average_rating, (x, y) => y - x) : 0) || byName(a, b),
  );

/** What the form of a visit offers of a place. */
export type Offered = { id: string; name: string; neighborhood: string | null; wanted: boolean };
/** How many it shows at once. */
const OFFERED = 6;

/** The places to search in "Onde vocês foram?", and the last three visited. */
export const offeredPlaces = (places: Known[]) => {
  const offer = (p: Known): Offered => ({ id: p.place_id, name: p.name, neighborhood: p.neighborhood, wanted: p.wants_to_go });
  return { all: [...places].sort(byName).map(offer), last: orderPlaces(places.filter((p) => p.last_visited_on), "recentes").slice(0, 3).map(offer) };
};

/**
 * What "Onde vocês foram?" finds, by name or neighbourhood: those wanted first, then those whose name begins with the
 * text. `fresh`: the name to create, when no place has exactly it. Nothing for an empty field.
 */
export function findPlaces(places: Offered[], text: string) {
  const name = text.trim().replace(/\s+/g, " ").slice(0, 120);
  const asked = fold(name);
  if (!asked) return { found: [], fresh: null };
  const rank = (p: Offered) => Number(!p.wanted) * 2 + Number(!fold(p.name).startsWith(asked));
  const found = places.filter((p) => fold(p.name).includes(asked) || fold(p.neighborhood ?? "").includes(asked)).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "pt-BR"));
  return { found: found.slice(0, OFFERED), fresh: places.some((p) => fold(p.name) === asked) ? null : name };
}
