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
