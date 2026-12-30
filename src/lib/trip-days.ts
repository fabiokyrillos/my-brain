import { counted, fold } from "./text.ts";
import { addDays, daysBetween, longDay, relativeDay, shortDay } from "./time.ts";
import { tripWords } from "./today.ts";
import type { BookingKind } from "./vocab.ts";

/**
 * What the pages of the trips say of a day: which trip comes first, which years "Já fizemos" shows, and, inside a trip,
 * its line of time and what there is today. Days are local `YYYY-MM-DD`; the hour of a booking is that of its place, as it
 * was written, never converted. The dates, the status and every count of a trip come from `trips_overview`. No secrets;
 * tested in trip-days.test.ts.
 */

type Status = "ongoing" | "upcoming" | "past" | "undated";
type Days = { status: Status; starts_on: string | null; ends_on: string | null; days_until: number | null };
type Trip = Days & { checklist_total: number; checklist_done: number };
export type StopDays = { id: string; city_id: string; starts_on: string; ends_on: string };
export type BookingDays = { id: string; kind: BookingKind; starts_at: string | null; ends_at: string | null };

// The trips.

/** The large card: the trip under way, or else the next one; then the others ahead, and those without a date at the end. */
export function aheadOf<T extends Days>(trips: T[]): { next: T | null; later: T[] } {
  const next = trips.find((t) => t.status === "ongoing") ?? trips.find((t) => t.status === "upcoming") ?? null;
  const later = trips.filter((t) => t !== next && t.status !== "past");
  return { next, later: [...later.filter((t) => t.status !== "undated"), ...later.filter((t) => t.status === "undated")] };
}

/** How far it is, in words: "faltam 38 dias", "é amanhã", "hoje é o 2º dia"; the year of one that is over. */
export function farWords(t: Trip, today: string) {
  if (t.status === "past") return t.starts_on?.slice(0, 4) ?? "";
  if (t.status === "undated") return "sem datas";
  const { days, when } = tripWords(t, today);
  return when ?? `faltam ${days} dias`;
}

export const yearOfTrip = (t: Pick<Days, "starts_on">) => (t.starts_on ?? "").slice(0, 4);
/** How many of "Já fizemos" stand before the fold: `at least`, but never less than the whole of the latest year, up to ten. `past`: by date, whichever end comes first. */
export function shownOf(past: Pick<Days, "starts_on">[], least: number) {
  const latest = past.filter((t) => yearOfTrip(t) === yearOfTrip(past[0])).length;
  return Math.min(past.length, Math.max(least, Math.min(latest, 10)));
}
/** The trips of each year, in the order they come in. */
export function byYear<T extends Pick<Days, "starts_on">>(trips: T[]) {
  const years: { year: string; trips: T[] }[] = [];
  for (const t of trips) {
    const year = yearOfTrip(t);
    if (years.at(-1)?.year === year) years.at(-1)!.trips.push(t);
    else years.push({ year, trips: [t] });
  }
  return years;
}

/** "21 a 25 nov", "31 out a 4 nov", under the heading of its year. */
export const shortRange = (from: string, to: string) => (from === to ? shortDay(from) : `${from.slice(0, 7) === to.slice(0, 7) ? Number(from.slice(8)) : shortDay(from)} a ${shortDay(to)}`);
/** The same where no year stands over it: "31 out a 4 nov 2026", "28 dez 2025 a 3 jan 2026". */
export const rangeOfYear = (from: string, to: string) =>
  from.slice(0, 4) === to.slice(0, 4) ? `${shortRange(from, to)} ${to.slice(0, 4)}` : `${shortDay(from, "-")} a ${shortDay(to, "-")}`;
/** "21 a 25 de novembro", beside the year that says when, which only a trip across the turn of one says again. */
export function plainRange(from: string, to: string) {
  if (from === to) return longDay(from);
  if (from.slice(0, 4) !== to.slice(0, 4)) return `${longDay(from, "-")} a ${longDay(to, "-")}`;
  return `${from.slice(0, 7) === to.slice(0, 7) ? Number(from.slice(8)) : longDay(from)} a ${longDay(to)}`;
}

// The line of time.

/** "1 noite", "5 noites"; nothing for a stop of one day. */
export const nightsText = (s: Pick<StopDays, "starts_on" | "ends_on">) => {
  const nights = daysBetween(s.starts_on, s.ends_on);
  return nights > 0 ? counted(nights, "noite", "noites") : null;
};

const beginning = (b: BookingDays) => b.starts_at ?? b.ends_at ?? "";
const dayOf = (at: string) => at.slice(0, 10);
const hourOf = (at: string) => at.slice(11, 16);

export type Moment<S, B> = { stop: S; bookings: B[] } | { stop: null; bookings: B[] };
/**
 * The stops in their order, each with its bookings, and between them, in the place of its day, a booking that is in none.
 * On the day of a change of city a booking belongs to the stop that begins: how one gets there, and where one sleeps that
 * night. `undated`: those without a day.
 */
export function timeline<S extends StopDays, B extends BookingDays>(stops: S[], bookings: B[]): { line: Moment<S, B>[]; undated: B[] } {
  const sorted = bookings.toSorted((x, y) => beginning(x).localeCompare(beginning(y)));
  const line: Moment<S, B>[] = [];
  const own = new Map<string, B[]>(stops.map((s) => [s.id, []]));
  const loose: B[] = [];
  for (const b of sorted) {
    const day = dayOf(beginning(b));
    if (!day) continue;
    const stop = stops.findLast((s) => s.starts_on <= day && day <= s.ends_on);
    (stop ? own.get(stop.id)! : loose).push(b);
  }
  let next = 0;
  const before = (day: string | null) => {
    const from = next;
    while (next < loose.length && (day === null || dayOf(beginning(loose[next])) < day)) next++;
    if (next > from) line.push({ stop: null, bookings: loose.slice(from, next) });
  };
  for (const stop of stops) {
    before(stop.starts_on);
    line.push({ stop, bookings: own.get(stop.id)! });
  }
  before(null);
  return { line, undated: sorted.filter((b) => !beginning(b)) };
}

/** The code of a booking is in sight on its day and on the day before. */
export function codeInSight(b: BookingDays, today: string) {
  const day = dayOf(beginning(b));
  return day !== "" && (today === day || today === addDays(day, -1));
}

/** What its line says of when it is: at a stop, the hour alone on the day that the stop begins, else its day too; "entrada" for where one sleeps. */
export function bookingWhen(b: BookingDays, from?: string) {
  const at = beginning(b);
  if (!at) return null;
  const [day, hour, last] = [dayOf(at), hourOf(at), b.starts_at && b.ends_at ? dayOf(b.ends_at) : null];
  if (b.kind === "lodging" && b.starts_at) return day === from ? `entrada ${hour}` : last && last !== day ? shortRange(day, last) : `${shortDay(day)}, entrada ${hour}`;
  if (last && last !== day && b.kind !== "flight") return shortRange(day, last);
  return day === from ? hour : `${shortDay(day)}, ${hour}`;
}

// Today.

export type TodayBooking<B> = { booking: B; when: string; hour: string };
/**
 * What of the bookings is on a day, by hour: those that begin, those that end, and those that go on all of it, which have
 * no hour and come last.
 */
export function bookingsOn<B extends BookingDays>(bookings: B[], day: string): TodayBooking<B>[] {
  const lines = bookings.flatMap((booking): TodayBooking<B>[] => {
    const { starts_at, ends_at, kind } = booking;
    const at = beginning(booking);
    if (!at) return [];
    const [first, last] = [dayOf(at), dayOf(ends_at ?? at)];
    if (first === day && starts_at) return [{ booking, hour: hourOf(starts_at), when: kind === "lodging" ? `entrada ${hourOf(starts_at)}` : last === day && ends_at ? `${hourOf(starts_at)} a ${hourOf(ends_at)}` : hourOf(starts_at) }];
    if (last === day && ends_at) return [{ booking, hour: hourOf(ends_at), when: `${{ lodging: "saída", flight: "chegada", car: "devolução", ticket: "até", other: "até" }[kind]} ${hourOf(ends_at)}` }];
    return first < day && day < last ? [{ booking, hour: "~", when: `até ${shortDay(last)}` }] : [];
  });
  return lines.sort((a, b) => a.hour.localeCompare(b.hour));
}

/** The next bookings after today, or, with `from` today, those of today too; two at most. */
export const nextBookings = <B extends BookingDays>(bookings: B[], from: string, most = 2) =>
  bookings
    .filter((b) => b.starts_at && dayOf(b.starts_at) >= from)
    .toSorted((x, y) => x.starts_at!.localeCompare(y.starts_at!))
    .slice(0, most);
/** How far a booking to come is: "amanhã, 14:30", "em 3 dias, 14:30". */
export const nextWhen = (b: BookingDays, today: string) => `${relativeDay(dayOf(b.starts_at!), today)}, ${hourOf(b.starts_at!)}`;

/** The stops that a day is in, the one that began last first. */
export const stopsOn = <S extends StopDays>(stops: S[], day: string) => stops.filter((s) => s.starts_on <= day && day <= s.ends_on).reverse();

/** The first stop in each city, in the order of the trip: a city with two stops is told of once. */
export const onePerCity = <S extends { city_id: string }>(stops: S[]) => stops.filter((s, i) => stops.findIndex((x) => x.city_id === s.city_id) === i);

/** The must-see first, then as they come. */
export const mustSeeFirst = <T extends { must_see: boolean }>(tips: T[]) => tips.toSorted((a, b) => Number(b.must_see) - Number(a.must_see));

/** The day that a moment guarded from the page of a trip begins with: today during it, its last day after it; none before. */
export const momentDay = (t: Days, today: string) => (t.status === "ongoing" ? today : t.status === "past" ? t.ends_on : null);

/** The group that the field of the checklist begins with: the one that is open ("" for what has none), else the first with a name. */
export const firstGroup = (open: string | null, names: string[]) => (open === "" ? "" : (names.find((n) => open !== null && fold(n) === fold(open)) ?? names[0] ?? ""));

// What stands for a photo.

/** One of the six quiet grounds, always the same one for the same place. */
export function groundOf(place: string) {
  let sum = 0;
  for (const letter of place) sum = (sum * 31 + letter.charCodeAt(0)) >>> 0;
  return (sum % 6) + 1;
}
