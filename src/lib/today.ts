import { lateTone, lateWords, type Tone } from "./late.ts";
import { counted } from "./text.ts";
import { daysBetween } from "./time.ts";

/** What "Hoje" shows, and in which order: for the person who looks, what is theirs; what is the other's, by itself. No secrets. */

/** `late`: how many days; `time`: the hour of a reminder. */
export type Thing = { kind: "reminder" | "chore" | "date"; key: string; title: string; late: number; time?: string };
const KINDS = ["reminder", "chore", "date"];

/** What is late first, the longest first; then what has an hour, by the hour; then the chores; then the dates. */
export const inOrder = <T extends Thing>(things: T[]): T[] =>
  [...things].sort((a, b) => b.late - a.late || KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || (a.time ?? "").localeCompare(b.time ?? "") || a.title.localeCompare(b.title, "pt-BR"));

/** Whose a chore is, by its turn: null, of the person who looks, as is one with no turn known; or the other member's. */
export const turnOf = (turn: { member_id: string; display_name: string } | undefined, userId: string) => (turn && turn.member_id !== userId ? { id: turn.member_id, name: turn.display_name } : null);

/** What a line says of its day, after what it is ("Lembrete", "Casa"): how late, else the hour of a reminder, else that it is of today. `passed`: its hour is gone, which the tone says and a screen reader is told. */
export function whenOf({ late, time }: Pick<Thing, "late" | "time">, tone: Tone = lateTone(late)) {
  return { words: late > 0 || !time ? lateWords(late) : time, tone, passed: late === 0 && tone !== "quiet" };
}

type Trip = { trip_id: string; title: string; starts_on: string | null; ends_on: string | null; status: string; days_until: number | null; checklist_total: number; checklist_done: number };
/** How many days before it begins a trip is here. */
const NEAR = 30;

/** The trip of the page: the one under way, or else the next to begin, in 30 days or less. */
export function nearestTrip<T extends Trip>(trips: T[]): T | null {
  const far = (t: Trip) => (t.status === "ongoing" ? 0 : t.status === "upcoming" && t.days_until !== null && t.days_until <= NEAR ? t.days_until : Infinity);
  return trips.reduce<T | null>((best, t) => (far(t) < (best ? far(best) : Infinity) ? t : best), null);
}

/** How far it is: a number and its unit, "18" "dias", or words, "é amanhã", "hoje é o 3º dia"; and what is left of its list, "faltam 6 itens". */
export function tripWords(t: Pick<Trip, "status" | "starts_on" | "days_until" | "checklist_total" | "checklist_done">, today: string): { days?: number; when?: string; left: string | null } {
  const items = t.checklist_total - t.checklist_done;
  const left = items > 0 ? `${items === 1 ? "falta" : "faltam"} ${counted(items, "item", "itens")}` : null;
  if (t.status === "ongoing") return { when: `hoje é o ${daysBetween(t.starts_on ?? today, today) + 1}º dia`, left };
  return t.days_until === 1 ? { when: "é amanhã", left } : { days: t.days_until ?? 0, left };
}
