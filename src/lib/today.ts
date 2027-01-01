import { lateTone, type Tone } from "./late.ts";
import { counted } from "./text.ts";
import { addDays, daysBetween, longDay, relativeDay, weekdayName } from "./time.ts";

/** What "Hoje" shows, on which of its days and in which order, and how high its sun is. No secrets. */

/** `late`: how many days; `time`: the hour of a reminder. */
export type Thing = { kind: "reminder" | "chore" | "demand" | "date" | "expiry"; key: string; title: string; late: number; time?: string };
const KINDS = ["reminder", "chore", "demand", "date", "expiry"];
/** What has expired stays until it is renewed, which may be never: it is not what the day begins with. */
const lateness = (t: Thing) => (t.kind === "expiry" ? 0 : t.late);

/** What is late first, the longest first; then what has an hour, by the hour; then the chores, the demands, the dates and what expires. */
export const inOrder = <T extends Thing>(things: T[]): T[] =>
  [...things].sort((a, b) => lateness(b) - lateness(a) || KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || (a.time ?? "").localeCompare(b.time ?? "") || a.title.localeCompare(b.title, "pt-BR"));

/** Whose a chore is, by its turn: null, of the person who looks, as is one with no turn known; or the other member's. */
export const turnOf = (turn: { member_id: string; display_name: string } | undefined, userId: string) => (turn && turn.member_id !== userId ? { id: turn.member_id, name: turn.display_name } : null);

/** What a line says at its right: how late, "ontem", "há 9 dias", else the hour of a reminder, else nothing. `passed`: its hour is gone, which the tone says and a screen reader is told. */
export function whenOf({ late, time }: Pick<Thing, "late" | "time">, tone: Tone = lateTone(late)) {
  return { words: late > 0 ? relativeDay(addDays(ANY, -late), ANY) : (time ?? null), tone, passed: late === 0 && tone !== "quiet" };
}
const ANY = "2000-02-01";

/** How many days the strip has, today among them. */
const DAYS = 7;
/** A thing with its day; how late it is comes from that. */
export type Dated = Omit<Thing, "late"> & { on: string };
export type Day<T> = { date: string; things: (T & { late: number })[] };

/** Each thing on its day, of the seven from `today`: what is late is of today, and what is further is of none. */
export function inDays<T extends Dated>(things: T[], today: string): Day<T>[] {
  const placed = things.map((t) => ({ ...t, late: Math.max(daysBetween(t.on, today), 0) }));
  return Array.from({ length: DAYS }, (_, i) => {
    const date = addDays(today, i);
    return { date, things: inOrder(placed.filter((t) => (i === 0 ? t.on <= today : t.on === date))) };
  });
}

/** What the strip says of a day: "hoje" or "sex", its number and, for a screen reader, all of it: "sexta-feira, 1 de janeiro, 2 coisas". `named`: what they are called, one and many. */
export function dayNamed(date: string, today: string, things: number, named: [string, string] = ["coisa", "coisas"]) {
  const name = date === today ? "hoje" : weekdayName(date);
  const long = `${name}, ${longDay(date)}`;
  return { short: name.slice(0, date === today ? 4 : 3), number: Number(date.slice(8)), long, said: `${long}, ${things === 0 ? "nada marcado" : counted(things, ...named)}` };
}

/** The day over the name: "quinta, 31 de dezembro". */
export const headDay = (today: string) => `${weekdayName(today).replace("-feira", "")}, ${longDay(today)}`;

/** How high the sun is: the share of what is of the day that is done. With nothing for it, it is up; `whole`: there was something, and all of it is done. */
export function sunOf(done: number, open: number) {
  const all = done + open;
  return { share: all === 0 ? 1 : done / all, whole: all > 0 && open === 0, said: all === 0 ? "Nada para hoje" : `${done} de ${all} ${all === 1 ? "feita" : "feitas"}` };
}

type Trip = { trip_id: string; title: string; starts_on: string | null; ends_on: string | null; status: string; days_until: number | null };
/** How many days before it begins a trip is here. */
const NEAR = 30;

/** The trip of the page: the one under way, or else the next to begin, in 30 days or less. */
export function nearestTrip<T extends Trip>(trips: T[]): T | null {
  const far = (t: Trip) => (t.status === "ongoing" ? 0 : t.status === "upcoming" && t.days_until !== null && t.days_until <= NEAR ? t.days_until : Infinity);
  return trips.reduce<T | null>((best, t) => (far(t) < (best ? far(best) : Infinity) ? t : best), null);
}

/** How far it is: a number of days, or words, "é amanhã", "hoje é o 3º dia". */
export function tripWords(t: Pick<Trip, "status" | "starts_on" | "days_until">, today: string): { days?: number; when?: string } {
  if (t.status === "ongoing") return { when: `hoje é o ${dayOfTrip(t, today)}º dia` };
  return t.days_until === 1 ? { when: "é amanhã" } : { days: t.days_until ?? 0 };
}
const dayOfTrip = (t: Pick<Trip, "starts_on">, today: string) => daysBetween(t.starts_on ?? today, today) + 1;

/** The same in the tile of Hoje: a large word and its unit, "18" "dias", "3º" "dia", or "amanhã", and how a screen reader says it. */
export function tripTile(t: Trip, today: string): { figure: string; unit?: string; said: string } {
  const { days } = tripWords(t, today);
  if (days !== undefined) return { figure: String(days), unit: "dias", said: `Faltam ${days} dias` };
  return t.status === "ongoing" ? { figure: `${dayOfTrip(t, today)}º`, unit: "dia", said: `Hoje é o ${dayOfTrip(t, today)}º dia` } : { figure: "amanhã", said: "É amanhã" };
}
