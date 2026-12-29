import { counted, fold } from "./text.ts";
import { inMonth } from "./time.ts";
import { BRAZIL_STATES } from "./vocab.ts";

/**
 * What "Cidades" shows and says, and the order in which the round of the photos goes. Every number of a city comes from
 * `cities_overview`. No secrets; tested in cities.test.ts.
 */

type Figures = { tips: number; tips_want: number; tips_done: number; last_visit_on: string | null; next_visit_on: string | null };
type Where = { name: string; country: string; flag: string | null; state_code: string | null };
type City = { city_id: string } & Figures & Where;

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "pt-BR");

/** From how many cities on there is a search. */
export const SEARCHED_FROM = 9;
/** How many of "Outras cidades" are seen before the rest is asked for. */
export const OTHERS_SHOWN = 6;

/** The state when it is in Brazil, else the flag and the country. */
export const regionOf = (c: Where) => (c.state_code && BRAZIL_STATES[c.state_code]) || [c.flag, c.country].filter(Boolean).join(" ");
/** Whether every word of the search is in its name, its state or its country. */
export function cityHas(c: Where, query: string) {
  const text = fold([c.name, c.country, c.state_code && BRAZIL_STATES[c.state_code]].filter(Boolean).join(" "));
  return fold(query).split(/\s+/).every((word) => text.includes(word));
}

/** Of all but the one of the next trip: those with tips or a visit ahead, what is left to do first; and the others, by name. */
export function partsOfCities<T extends City>(cities: T[], next: string | null) {
  const rest = cities.filter((c) => c.city_id !== next).sort(byName);
  const some = (c: T) => c.tips > 0 || c.next_visit_on !== null;
  return { first: cities.find((c) => c.city_id === next) ?? null, some: rest.filter(some).sort((a, b) => b.tips_want - a.tips_want || byName(a, b)), others: rest.filter((c) => !some(c)) };
}

const toDo = (n: number) => counted(n, "dica a fazer", "dicas a fazer");
/** What there is to do in it, or was done, or when it is visited; null when there is nothing of these to say. */
export function cityState(c: Figures, today: string): string | null {
  const tips = c.tips_want > 0 ? toDo(c.tips_want) : c.tips_done > 0 ? counted(c.tips_done, "dica feita", "dicas feitas") : null;
  return [c.next_visit_on && inMonth(c.next_visit_on, today), tips].filter(Boolean).join(" · ") || null;
}
/** The line of a city in a list: where it is, and the first there is of what is to come, to do, or was. */
export const cityLine = (c: Figures & Where, today: string) => [regionOf(c), cityState(c, today) ?? (c.last_visit_on && `visitada em ${c.last_visit_on.slice(0, 4)}`)].filter(Boolean).join(" · ");

/** Kept on the device, and read by the server: how many cities had no photo when "Agora não" was pressed. */
export const PHOTOS_OFF = "cidades-sem-foto";
export const withoutPhoto = (n: number) => counted(n, "cidade sem foto", "cidades sem foto");

/**
 * The order of the round of the photos: the cities of the next trip, in the order of its stops (`ahead`); those where trips
 * begin, the most first (`begins`, by the city's id); those with tips; the others. Within each, by name.
 */
export function roundOrder<T extends { city_id: string; name: string; tips: number }>(cities: T[], ahead: string[], begins: Map<string, number>): T[] {
  const place = (c: T) => (ahead.includes(c.city_id) ? 0 : begins.has(c.city_id) ? 1 : c.tips > 0 ? 2 : 3);
  return [...cities].sort((a, b) => place(a) - place(b) || (place(a) === 0 ? ahead.indexOf(a.city_id) - ahead.indexOf(b.city_id) : (begins.get(b.city_id) ?? 0) - (begins.get(a.city_id) ?? 0)) || byName(a, b));
}
export const beginsHere = (n: number) => (n === 0 ? null : n === 1 ? "1 viagem começa aqui" : `${n} viagens começam aqui`);

/** The end of the round. */
export const readyWords = (n: number) => (n === 0 ? "Nenhuma foto escolhida desta vez." : n === 1 ? "Pronta: 1 cidade com foto." : `Prontas: ${n} cidades com foto.`);
