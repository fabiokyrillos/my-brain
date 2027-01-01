import type { Chore, ChoreTurn } from "./house.ts";
import { addDays, daysBetween, isStale, shortDay, weekdayName } from "./time.ts";
import { type Dated, inDays, turnOf } from "./today.ts";

/**
 * "Tarefas" as the person who looks reads it: whose turn is what, in which order, and what was done, by day and by person.
 * Every day and every turn comes from the SQL functions of the house. No secrets. Tested in chores.test.ts.
 */

type Turns = Map<string, ChoreTurn>;
export type DayChore = Dated & { chore: Chore };

/**
 * The chores of each of the seven days from today, what is late being of today, by the rule of Hoje (`inDays`). Today has
 * first those of the person who looks, with what has no turn known, and then those of the other member. What stands still
 * for too long is only counted, as there.
 */
export function choreDays(chores: Chore[], turns: Turns, userId: string, today: string) {
  const active = chores.filter((c) => c.is_active);
  const days = inDays(active.filter((c) => !isStale(c.days_until)).map((c): DayChore => ({ kind: "chore", key: c.chore_id, title: c.title, on: addDays(today, c.days_until), chore: c })), today);
  const others = (c: DayChore) => Number(turnOf(turns.get(c.key), userId) !== null);
  return { days: days.map((d, i) => (i === 0 ? { ...d, things: d.things.toSorted((a, b) => others(a) - others(b)) } : d)), still: active.filter((c) => isStale(c.days_until)).length };
}

/** All of them in one list: by their next day, those that are not active at the end. */
export const allChores = (chores: Chore[]) => chores.toSorted((a, b) => Number(b.is_active) - Number(a.is_active) || a.next_due_on.localeCompare(b.next_due_on) || a.title.localeCompare(b.title, "pt-BR"));

/** Whose turn it is, to the person who looks: "sua vez", "vez de Otávio", "com você", "costuma ser Otávio"; null when nobody knows. */
export function turnFor(turn: Pick<ChoreTurn, "basis" | "display_name" | "member_id"> | undefined, userId: string) {
  if (!turn) return null;
  const you = turn.member_id === userId;
  if (turn.basis === "turn") return you ? "sua vez" : `vez de ${turn.display_name}`;
  return `${turn.basis === "assigned" ? "com" : "costuma ser"} ${you ? "você" : turn.display_name}`;
}

/** What stands still, in words: only how many. */
export const stillWords = (n: number) => `${n} ${n === 1 ? "parada" : "paradas"} há mais de 15 dias`;

// What was done ------------------------------------------------------------------------------------------------------

export type Completion = { id: string; chore_id: string; done_on: string; created_at: string; chores: { title: string }; members: { id: string; display_name: string } | null };
export type DoneThing = { id: string; title: string; undoable: boolean };
/** What one person did in a day; `name` null: with no author. */
export type DoneBy = { key: string; day: string; label: string; name: string | null; things: DoneThing[] };

/** "Hoje", "Ontem", "Sábado"; a week ago or more, "19 dez", with the year when it is not this one. */
export function dayName(day: string, today: string) {
  const ago = daysBetween(day, today);
  if (ago === 0) return "Hoje";
  if (ago === 1) return "Ontem";
  if (ago < 0 || ago > 6) return shortDay(day, today.slice(0, 4));
  const name = weekdayName(day).replace("-feira", "");
  return name[0].toUpperCase() + name.slice(1);
}

/**
 * The days that have something done, the latest first, each with one line for each person. `recorded`: what was recorded
 * today, of whatever day, of which the latest of each chore can still be undone.
 */
export function doneDays(recent: Completion[], recorded: Completion[], today: string): DoneBy[][] {
  const newest = (a: Completion, b: Completion) => Date.parse(b.created_at) - Date.parse(a.created_at);
  const latest = [...Map.groupBy([...recorded].sort(newest), (r) => r.chore_id).values()].map(([first]) => first);
  const undoable = new Set(latest.map((r) => r.id));
  const seen = new Set(recent.map((r) => r.id));
  const all = [...recent, ...latest.filter((r) => !seen.has(r.id))].sort((a, b) => b.done_on.localeCompare(a.done_on) || newest(a, b));
  return [...Map.groupBy(all, (r) => r.done_on)].map(([day, done]) =>
    [...Map.groupBy(done, (r) => r.members?.id ?? "")].map(([member, of]) => ({
      key: `${day} ${member}`,
      day,
      label: dayName(day, today),
      name: of[0].members?.display_name ?? null,
      things: of.map((r) => ({ id: r.id, title: r.chores.title, undoable: undoable.has(r.id) })),
    })),
  );
}

/** The last day that has something done, and how many things: "Feitas · sábado, 2"; null when none has. */
export function lastDone([latest]: DoneBy[][]) {
  if (!latest) return null;
  const { label } = latest[0];
  return `Feitas · ${label[0].toLowerCase()}${label.slice(1)}, ${latest.reduce((n, by) => n + by.things.length, 0)}`;
}
